import { canVehicleCarry, getVehicleSpecById } from '../types/logistics';
import { computeSkillBonuses } from '../types/skills';
import type { ContractSystem } from './ContractSystem';
import type { DriverSystem } from './DriverSystem';
import type { CompanyProfile } from './SaveManager';

export interface OfflineProgressReport {
  elapsedSec: number;
  tripsCompleted: number;
  contractsCompleted: number;
  totalNetProfitEur: number;
  totalXpGained: number;
  levelsGained: number;
}

const MIN_OFFLINE_SEC = 30;
const MAX_OFFLINE_SEC = 24 * 60 * 60; // Cap offline simulation at 24h

/**
 * Standalone Offline Progress module (easy to disable or delete in one file).
 * When the player reopens the game after closing it, hired drivers process compatible
 * accepted contracts sitting in the Base HQ warehouse based on elapsed wall-clock time.
 */
export function applyOfflineProgress(
  profile: CompanyProfile,
  contractSystem: ContractSystem,
  driverSystem: DriverSystem,
): OfflineProgressReport | null {
  const savedMs = Date.parse(profile.savedAt);
  if (!Number.isFinite(savedMs)) return null;

  const rawElapsedSec = Math.floor((Date.now() - savedMs) / 1000);
  if (rawElapsedSec < MIN_OFFLINE_SEC) return null;

  const elapsedSec = Math.min(MAX_OFFLINE_SEC, rawElapsedSec);
  const hired = driverSystem.getHiredDrivers();
  if (hired.length === 0 || contractSystem.getAcceptedContracts().length === 0) {
    return null;
  }

  const bonuses = computeSkillBonuses(profile.skillLevels ?? {});
  const startLevel = contractSystem.getCompanyLevel();
  const driverTimeLeft = new Map<string, number>();
  for (const drv of hired) {
    driverTimeLeft.set(drv.id, elapsedSec);
  }

  let tripsCompleted = 0;
  let contractsCompleted = 0;
  let totalNetProfitEur = 0;
  let totalXpGained = 0;

  let madeProgress = true;
  let safetyGuard = 0;
  while (madeProgress && safetyGuard < 200) {
    madeProgress = false;
    safetyGuard += 1;

    for (const drv of hired) {
      const timeBudget = driverTimeLeft.get(drv.id) ?? 0;
      if (timeBudget < 15) continue;

      const specId = profile.ownedVehicleIds[drv.vehicleIndex] ?? drv.vehicleSpecId;
      const vehicle = getVehicleSpecById(specId);

      const ready = contractSystem
        .getAcceptedContracts()
        .find(
          (c) =>
            !c.specialMission &&
            c.status === 'in_warehouse' &&
            c.remainingLoads > 0 &&
            canVehicleCarry(vehicle, c.cargoCategory),
        );
      if (!ready) continue;

      const loads = Math.min(ready.remainingLoads, Math.max(1, vehicle.slots));
      const baseTripSec = 24 + loads * 5;
      const speedBonus = Math.min(
        0.28,
        drv.experienceYears * 0.008 + ((drv.skills?.pontualidade ?? 0) / 100) * 0.12,
      );
      const tripSec = Math.max(12, Math.round(baseTripSec * (1 - speedBonus)));
      if (timeBudget < tripSec) continue;

      const claim = contractSystem.claimLoadsForDriver(ready.id, vehicle);
      if (!claim.ok || !claim.loadsClaimed || !claim.grossRewardEur) continue;

      const salaryCost = drv.salaryEur ?? (12 + drv.level * 5);
      const afterCommission = Math.round(
        claim.grossRewardEur * (1 - drv.commissionPct / 100) * bonuses.driverMoneyMult,
      );
      const netProfitEur = Math.max(1, afterCommission - salaryCost);
      const wasLastBatch = ready.remainingLoads <= claim.loadsClaimed;

      const xpRes = contractSystem.completeDriverLoads(ready.id, claim.loadsClaimed);
      driverTimeLeft.set(drv.id, timeBudget - tripSec);

      drv.completedTrips += 1;
      drv.totalNetProfitEur += netProfitEur;
      drv.xp = (drv.xp ?? 0) + 14 + claim.loadsClaimed * 4;
      const skillKeys: Array<keyof typeof drv.skills> = [
        'economia',
        'pontualidade',
        'seguranca',
        'longaDistancia',
      ];
      while (drv.xp >= drv.level * 55) {
        drv.xp -= drv.level * 55;
        drv.level += 1;
        drv.experienceYears = Math.min(25, drv.experienceYears + 1);
        drv.salaryEur = 12 + drv.level * 5;
        const k = skillKeys[(drv.level - 1) % skillKeys.length];
        drv.skills[k] = Math.min(100, (drv.skills[k] ?? 0) + 10);
      }
      drv.lastEventText = `Trabalhou offline (+€ ${netProfitEur} líquido).`;

      tripsCompleted += 1;
      if (wasLastBatch) contractsCompleted += 1;
      totalNetProfitEur += netProfitEur;
      totalXpGained += xpRes.xpGained;
      madeProgress = true;
    }
  }

  if (tripsCompleted === 0) return null;

  return {
    elapsedSec,
    tripsCompleted,
    contractsCompleted,
    totalNetProfitEur,
    totalXpGained,
    levelsGained: Math.max(0, contractSystem.getCompanyLevel() - startLevel),
  };
}
