import {
  canVehicleCarry,
  type BaseHqLevel,
  type CargoCategory,
  type FleetVehicleSpec,
} from '../types/logistics.ts';
import type { SkillBonusesSnapshot } from '../types/skills.ts';
import {
  CARGO_META,
  getUnlockLevelForLocation,
  getWarehouseCapacity,
  getXpRequiredForLevel,
} from './ContractConfig.ts';
import type { DeliveryLocation } from './DeliverySystem.ts';

export { getUnlockLevelForLocation, getWarehouseCapacity, getXpRequiredForLevel };

export interface SpecialMissionInfo {
  characterName: string;
  characterRole: string;
  characterAvatar: string;
  eventTitle: string;
  quote: string;
}

export interface ContractOffer {
  id: string;
  locationId: string;
  locationName: string;
  locationKind: DeliveryLocation['kind'];
  cargoId: string;
  cargoLabel: string;
  cargoIcon: string;
  cargoCategory: CargoCategory;
  animationKind: 'parcel' | 'letter';
  /** Total number of cargo loads (lotes) required to finish this contract */
  totalLoads: number;
  weightPerLoadKg: number;
  weightKg: number;
  /** Market price fluctuation (-20% to +35%) shown as ▲/▼ badge on the contract */
  priceDeltaPct: number;
  rewardPerLoadEur: number;
  rewardEur: number;
  baseXp: number;
  bonusXpPct: number; // +5% XP when delivered within the time window
  /** Shorter timer (seconds) before an unaccepted offer expires */
  acceptTimeLeftSec: number;
  acceptDurationSec: number;
  /** Generous timer (seconds) granted once accepted into the Base HQ warehouse */
  deliveryDurationSec: number;
  /** Optional local character special event mission */
  specialMission?: SpecialMissionInfo;
}

export interface AcceptedContract extends ContractOffer {
  deliveryTimeLeftSec: number;
  status: 'in_warehouse' | 'in_transit';
  deliveredLoads: number;
  remainingLoads: number;
  inTransitLoads: number;
  tripsCompleted: number;
}

export interface ContractCompletionResult {
  contractCompleted: boolean;
  tripCompleted: boolean;
  deliveredLoads: number;
  remainingLoads: number;
  totalLoads: number;
  locationName: string;
  xpGained: number;
  bonusApplied: boolean;
  leveledUp: boolean;
  newLevel: number;
  newlyUnlockedNames: string[];
  rewardBonusEur: number;
}

export class ContractSystem {
  private readonly locations: DeliveryLocation[];
  private offers: ContractOffer[] = [];
  private accepted: AcceptedContract[] = [];
  private activeContractId: string | null = null;

  private companyLevel = 1;
  private xp = 0;
  private baseLevel: BaseHqLevel = 1;
  private nextContractSeq = 1;
  private spawnAccumSec = 0;
  private readonly onSiteLastCheckedAt = new Map<string, number>();
  private skillBonuses: SkillBonusesSnapshot | null = null;

  constructor(locations: DeliveryLocation[]) {
    this.locations = locations.filter((l) => l.kind !== 'base');
    // Seed 3 initial contracts immediately so Level 1 always has work ready
    this.seedInitialOffers();
  }

  public restoreState(
    companyLevel: number,
    xp: number,
    baseLevel: BaseHqLevel,
    savedAcceptedContracts: AcceptedContract[] = [],
  ): void {
    this.companyLevel = Math.max(1, Math.floor(companyLevel));
    this.xp = Math.max(0, Math.floor(xp));
    this.baseLevel = baseLevel;
    this.accepted = savedAcceptedContracts.map((c) => ({
      ...c,
      status: 'in_warehouse',
      inTransitLoads: 0,
    }));
    this.activeContractId = null;
    this.offers = [];
    this.seedInitialOffers();
  }

  public setBaseLevel(level: BaseHqLevel): void {
    this.baseLevel = level;
  }

  public setSkillBonuses(bonuses: SkillBonusesSnapshot): void {
    this.skillBonuses = bonuses;
  }

  public getCompanyLevel(): number {
    return this.companyLevel;
  }

  public getXp(): number {
    return this.xp;
  }

  public getXpToNextLevel(): number {
    return getXpRequiredForLevel(this.companyLevel);
  }

  public getUnlockedCount(): { unlocked: number; total: number } {
    let unlocked = 0;
    for (const loc of this.locations) {
      if (getUnlockLevelForLocation(loc) <= this.companyLevel) unlocked += 1;
    }
    return { unlocked, total: this.locations.length };
  }

  public getWarehouseStats(): { used: number; capacity: number } {
    return {
      used: this.accepted.length,
      capacity: getWarehouseCapacity(this.baseLevel, this.companyLevel),
    };
  }

  public getOffers(): ContractOffer[] {
    return this.offers;
  }

  public getAcceptedContracts(): AcceptedContract[] {
    return this.accepted;
  }

  public getActiveContract(): AcceptedContract | null {
    if (!this.activeContractId) return null;
    return this.accepted.find((c) => c.id === this.activeContractId) ?? null;
  }

  private getMaxConcurrentOffers(): number {
    return 3;
  }

  private seedInitialOffers(): void {
    const target = this.getMaxConcurrentOffers();
    let guard = 0;
    while (this.offers.length < target && guard < 20) {
      guard += 1;
      this.tryGenerateOffer(true);
    }
  }

  /**
   * Expires unaccepted offers (shorter timer), ticks accepted warehouse contracts
   * (generous timer), and spawns new orders gradually.
   */
  public update(realDt: number, activeVehicle: FleetVehicleSpec): boolean {
    // Keep timers fair & readable even when DEV speed is cranked up
    const dt = Math.min(realDt, 0.25);
    let changed = false;

    // 1. Tick shorter acceptance timers on unaccepted offers
    for (let i = this.offers.length - 1; i >= 0; i--) {
      this.offers[i].acceptTimeLeftSec -= dt;
      if (this.offers[i].acceptTimeLeftSec <= 0) {
        this.offers.splice(i, 1);
        changed = true;
      }
    }

    // 3. Tick generous completion timers on accepted contracts (never fail mid-transit prematurely!)
    for (let i = this.accepted.length - 1; i >= 0; i--) {
      const c = this.accepted[i];
      c.deliveryTimeLeftSec = Math.max(0, c.deliveryTimeLeftSec - dt);
      // Only remove expired contracts if still sitting unstarted in warehouse for a long time past 0
      if (c.status === 'in_warehouse' && c.deliveryTimeLeftSec <= 0) {
        this.accepted.splice(i, 1);
        changed = true;
      }
    }

    // 3. Gradually generate up to 3 rotating company contract offers
    this.spawnAccumSec += dt;
    const spawnInterval = Math.max(7, 15 - this.companyLevel * 0.45);
    if (this.spawnAccumSec >= spawnInterval || this.offers.length < 2) {
      this.spawnAccumSec = 0;
      if (this.offers.length < this.getMaxConcurrentOffers()) {
        if (this.tryGenerateOffer(false, activeVehicle)) {
          changed = true;
        }
      }
    }

    return changed;
  }

  private tryGenerateOffer(preferStarterCompatible: boolean, activeVehicle?: FleetVehicleSpec): boolean {
    const unlockedCargos = this.skillBonuses?.unlockedCargoIds ?? null;
    const unlockedLocs = this.locations.filter((loc) => {
      if (getUnlockLevelForLocation(loc) > this.companyLevel) return false;
      if (!unlockedCargos) return true;
      return loc.acceptedCargoIds.some((cid) => unlockedCargos.has(cid));
    });
    if (unlockedLocs.length === 0) return false;

    const chosenLoc = unlockedLocs[Math.floor(Math.random() * unlockedLocs.length)];

    const validCargos = chosenLoc.acceptedCargoIds.filter((cid) => {
      const meta = CARGO_META[cid];
      if (!meta) return false;
      if (unlockedCargos && !unlockedCargos.has(cid)) return false;
      if (preferStarterCompatible && meta.category !== 'carga_seca') return false;
      return true;
    });
    const cargoPool =
      validCargos.length > 0
        ? validCargos
        : chosenLoc.acceptedCargoIds.filter(
            (c) => CARGO_META[c] && (!unlockedCargos || unlockedCargos.has(c)),
          );
    if (cargoPool.length === 0) return false;

    const cargoId = cargoPool[Math.floor(Math.random() * cargoPool.length)];
    const meta = CARGO_META[cargoId];

    // Contract load volume (lotes) scales with company level so early contracts fit 1–2 van trips
    // and higher-level contracts grow large enough to require multi-trip runs or bigger trucks!
    let minLoads = 2;
    let maxLoads = 4;
    if (this.companyLevel === 1) {
      minLoads = chosenLoc.kind === 'house' ? 2 : 4;
      maxLoads = chosenLoc.kind === 'house' ? 4 : 6;
    } else if (this.companyLevel <= 3) {
      minLoads = chosenLoc.kind === 'house' ? 3 : 4;
      maxLoads = chosenLoc.kind === 'house' ? 6 : 8;
    } else if (this.companyLevel <= 6) {
      minLoads = 4;
      maxLoads = 12;
    } else if (this.companyLevel <= 10) {
      minLoads = 6;
      maxLoads = 16;
    } else {
      minLoads = 10;
      maxLoads = Math.min(28, 16 + Math.floor((this.companyLevel - 10) * 1.2));
    }
    const totalLoads = minLoads + Math.floor(Math.random() * (maxLoads - minLoads + 1));

    // Dynamic market price fluctuation (-20% to +35%)
    const rawDelta = Math.round(-20 + Math.random() * 55);
    const priceDeltaPct = Math.max(-20, Math.min(35, rawDelta));
    const payMult = 1 + (this.companyLevel - 1) * 0.02;

    // Shorter acceptance window (50s..85s) so unaccepted offers rotate dynamically
    const acceptDurationSec = Math.round(50 + Math.random() * 35);
    // Generous delivery window scaled by total loads so multi-trip contracts never expire mid-route
    const deliveryDurationSec = Math.round(240 + totalLoads * 45 + Math.random() * 60);

    const weightPerLoadKg =
      meta.category === 'container'
        ? 950
        : meta.category === 'granel' || meta.category === 'perigosos'
          ? 420
          : 180;
    const weightKg = totalLoads * weightPerLoadKg;
    // Higher, more rewarding per-load payouts with live market price fluctuation + player money skill applied
    const playerMoneyMult = this.skillBonuses?.playerMoneyMult ?? 1;
    const rewardPerLoadEur = Math.max(
      22,
      Math.round(meta.basePay * 0.42 * payMult * (1 + priceDeltaPct / 100) * playerMoneyMult),
    );
    const rewardEur = rewardPerLoadEur * totalLoads;
    const baseXp = Math.round(
      meta.baseXp * (0.65 + totalLoads * 0.14) * (1 + (this.companyLevel - 1) * 0.01),
    );

    void activeVehicle;

    const offer: ContractOffer = {
      id: `ctr-${this.nextContractSeq++}`,
      locationId: chosenLoc.id,
      locationName: chosenLoc.name,
      locationKind: chosenLoc.kind,
      cargoId,
      cargoLabel: meta.label,
      cargoIcon: meta.icon,
      cargoCategory: meta.category,
      animationKind: meta.anim,
      totalLoads,
      weightPerLoadKg,
      weightKg,
      priceDeltaPct,
      rewardPerLoadEur,
      rewardEur,
      baseXp,
      bonusXpPct: 5,
      acceptTimeLeftSec: acceptDurationSec,
      acceptDurationSec,
      deliveryDurationSec,
    };

    this.offers.push(offer);
    return true;
  }

  public acceptOffer(offerId: string): { ok: boolean; error?: string } {
    const { used, capacity } = this.getWarehouseStats();
    if (used >= capacity) {
      return {
        ok: false,
        error: `Armazém da Sede lotado (${used}/${capacity})! Entregue contratos ou evolua a Sede.`,
      };
    }

    const idx = this.offers.findIndex((o) => o.id === offerId);
    if (idx === -1) return { ok: false, error: 'Este contrato já expirou.' };

    const [offer] = this.offers.splice(idx, 1);
    const accepted: AcceptedContract = {
      ...offer,
      deliveryTimeLeftSec: offer.deliveryDurationSec,
      status: 'in_warehouse',
      deliveredLoads: 0,
      remainingLoads: offer.totalLoads,
      inTransitLoads: 0,
      tripsCompleted: 0,
    };
    this.accepted.push(accepted);
    return { ok: true };
  }

  /**
   * Silent rare on-site contract check when the player physically drives to an establishment
   * like Supermercado do Legit:
   * - Never triggers a remote alert/notification before visiting
   * - Rarer availability (~55% on visit, with 90s cooldown per location)
   * - Pays more than normal contracts, and slightly less than the 10–15 min Special Event!
   */
  public checkOnSiteRareContract(locationId: string): {
    available: boolean;
    offer?: ContractOffer;
    cooldownRemainingSec?: number;
  } {
    const now = Date.now();
    const last = this.onSiteLastCheckedAt.get(locationId) ?? 0;
    const elapsedSec = (now - last) / 1000;
    if (last > 0 && elapsedSec < 90) {
      return { available: false, cooldownRemainingSec: Math.ceil(90 - elapsedSec) };
    }
    this.onSiteLastCheckedAt.set(locationId, now);

    // First visit in the session has a slightly friendlier chance so the player can experience it;
    // subsequent visits are rarer (~45%)
    const chance = last === 0 ? 0.75 : 0.45;
    if (Math.random() > chance) {
      return { available: false };
    }

    const loc = this.locations.find((l) => l.id === locationId);
    if (!loc) return { available: false };
    const cargoId = loc.acceptedCargoIds[0] ?? 'supermercado';
    const meta = CARGO_META[cargoId] ?? CARGO_META.supermercado;

    const totalLoads = this.companyLevel <= 2 ? 4 : Math.min(14, 4 + this.companyLevel);
    const payMult = 1 + (this.companyLevel - 1) * 0.02;
    // Worth more than normal contracts (+12..+22%), slightly below the 10–15 min special event!
    const priceDeltaPct = Math.round(12 + Math.random() * 10);
    const rewardPerLoadEur = Math.max(
      28,
      Math.round(meta.basePay * 0.44 * payMult * (1 + priceDeltaPct / 100)),
    );
    const rewardEur = rewardPerLoadEur * totalLoads;
    const baseXp = Math.round(
      meta.baseXp * 1.15 * (0.68 + totalLoads * 0.14) * (1 + (this.companyLevel - 1) * 0.01),
    );
    const weightPerLoadKg = 180;
    const deliveryDurationSec = Math.round(280 + totalLoads * 48);

    const offer: ContractOffer = {
      id: `ctr-${this.nextContractSeq++}`,
      locationId: loc.id,
      locationName: loc.name,
      locationKind: loc.kind,
      cargoId,
      cargoLabel: meta.label,
      cargoIcon: meta.icon,
      cargoCategory: meta.category,
      animationKind: meta.anim,
      totalLoads,
      weightPerLoadKg,
      weightKg: totalLoads * weightPerLoadKg,
      priceDeltaPct,
      rewardPerLoadEur,
      rewardEur,
      baseXp,
      bonusXpPct: 5,
      acceptTimeLeftSec: 120,
      acceptDurationSec: 120,
      deliveryDurationSec,
      specialMission: {
        characterName: 'Legit',
        characterRole: 'Dono do Supermercado do Legit',
        characterAvatar: '🛒',
        eventTitle: 'Contrato Raro Presencial • Supermercado do Legit',
        quote: 'Que bom que passou por aqui! Separei um lote especial para quem vem direto na loja.',
      },
    };
    return { available: true, offer };
  }

  public acceptDirectOffer(offer: ContractOffer): { ok: boolean; error?: string } {
    const { used, capacity } = this.getWarehouseStats();
    if (used >= capacity) {
      return {
        ok: false,
        error: `Armazém da Sede lotado (${used}/${capacity})! Entregue contratos ou evolua a Sede.`,
      };
    }
    const accepted: AcceptedContract = {
      ...offer,
      deliveryTimeLeftSec: offer.deliveryDurationSec,
      status: 'in_warehouse',
      deliveredLoads: 0,
      remainingLoads: offer.totalLoads,
      inTransitLoads: 0,
      tripsCompleted: 0,
    };
    this.accepted.push(accepted);
    return { ok: true };
  }

  /**
   * Builds the list of stop location IDs for this trip — 1 load per stop!
   * For residential / postal deliveries, distributes 1 load to each distinct house across La Albuera.
   * For specialized commercial/farm contracts, distributes across unlocked matching companies/farms.
   */
  private buildTripStopIds(contract: AcceptedContract, loadsThisTrip: number): string[] {
    const isResidentialDistribution =
      contract.locationKind === 'house' ||
      contract.cargoId === 'encomendas' ||
      contract.cargoId === 'cartas';

    let pool: DeliveryLocation[];
    if (isResidentialDistribution) {
      pool = this.locations.filter((l) => l.kind === 'house');
    } else {
      pool = this.locations.filter(
        (l) =>
          getUnlockLevelForLocation(l) <= this.companyLevel &&
          l.acceptedCargoIds.includes(contract.cargoId),
      );
    }

    if (pool.length === 0) {
      return Array.from({ length: loadsThisTrip }, () => contract.locationId);
    }

    // Put the originating/requesting location first if it's in the pool, then rotate through other distinct stops
    const startIdx = Math.max(0, pool.findIndex((l) => l.id === contract.locationId));
    const ordered = [...pool.slice(startIdx), ...pool.slice(0, startIdx)];
    // Offset by already-delivered loads so Trip 2 visits DIFFERENT houses than Trip 1!
    const offset = contract.deliveredLoads % ordered.length;
    const rotated = [...ordered.slice(offset), ...ordered.slice(0, offset)];

    const stops: string[] = [];
    for (let i = 0; i < loadsThisTrip; i++) {
      stops.push(rotated[i % rotated.length].id);
    }
    return stops;
  }

  public markContractInTransit(contractId: string, vehicle: FleetVehicleSpec): {
    ok: boolean;
    contract?: AcceptedContract;
    loadsThisTrip?: number;
    tripStopIds?: string[];
    rewardPerLoadEur?: number;
    tripRewardEur?: number;
    remainingAfterTrip?: number;
    error?: string;
  } {
    const contract = this.accepted.find((c) => c.id === contractId);
    if (!contract) return { ok: false, error: 'Contrato não encontrado no armazém.' };
    if (contract.remainingLoads <= 0) {
      return { ok: false, error: 'Este contrato já foi totalmente entregue.' };
    }
    if (!canVehicleCarry(vehicle, contract.cargoCategory)) {
      return {
        ok: false,
        error: `Seu veículo atual (${vehicle.name}) não transporta essa categoria de carga.`,
      };
    }
    const loadsThisTrip = Math.min(contract.remainingLoads, Math.max(1, vehicle.slots));
    const remainingAfterTrip = contract.remainingLoads - loadsThisTrip;
    const tripRewardEur = contract.rewardPerLoadEur * loadsThisTrip;
    const tripStopIds = this.buildTripStopIds(contract, loadsThisTrip);

    contract.status = 'in_transit';
    contract.inTransitLoads = loadsThisTrip;
    this.activeContractId = contract.id;
    return {
      ok: true,
      contract,
      loadsThisTrip,
      tripStopIds,
      rewardPerLoadEur: contract.rewardPerLoadEur,
      tripRewardEur,
      remainingAfterTrip,
    };
  }

  /**
   * Reserves a batch of loads from an accepted warehouse contract for an autonomous hired driver.
   */
  public claimLoadsForDriver(
    contractId: string,
    vehicle: FleetVehicleSpec,
  ): { ok: boolean; loadsClaimed?: number; grossRewardEur?: number } {
    const contract = this.accepted.find((c) => c.id === contractId);
    if (!contract || contract.status !== 'in_warehouse' || contract.remainingLoads <= 0) {
      return { ok: false };
    }
    if (!canVehicleCarry(vehicle, contract.cargoCategory)) {
      return { ok: false };
    }
    const loadsClaimed = Math.min(contract.remainingLoads, Math.max(1, vehicle.slots));
    contract.status = 'in_transit';
    contract.inTransitLoads = loadsClaimed;
    return {
      ok: true,
      loadsClaimed,
      grossRewardEur: contract.rewardPerLoadEur * loadsClaimed,
    };
  }

  /**
   * Completes a hired driver's trip for a claimed contract batch, updating remaining loads,
   * company stock, and granting XP + infinite level-ups.
   */
  public completeDriverLoads(
    contractId: string,
    loadsDelivered: number,
  ): { xpGained: number; leveledUp: boolean; newLevel: number; newlyUnlockedNames: string[] } {
    const idx = this.accepted.findIndex((c) => c.id === contractId);
    let baseXp = 16;
    let bonusApplied = false;

    const driverXpRatio = this.skillBonuses?.driverXpRatio ?? 0.15;
    if (idx !== -1) {
      const contract = this.accepted[idx];
      contract.deliveredLoads = Math.min(contract.totalLoads, contract.deliveredLoads + loadsDelivered);
      contract.remainingLoads = Math.max(0, contract.totalLoads - contract.deliveredLoads);
      contract.inTransitLoads = 0;
      contract.tripsCompleted += 1;

      if (contract.remainingLoads <= 0) {
        baseXp = Math.max(3, Math.round(contract.baseXp * driverXpRatio));
        if (contract.deliveryTimeLeftSec > 0) bonusApplied = true;
        this.accepted.splice(idx, 1);
      } else {
        contract.status = 'in_warehouse';
        baseXp = Math.max(2, Math.round(contract.baseXp * driverXpRatio * 0.5));
      }
    } else {
      baseXp = Math.max(2, Math.round(16 * driverXpRatio));
    }

    const playerXpMult = this.skillBonuses?.playerXpMult ?? 1;
    const rawXp = bonusApplied ? Math.max(baseXp + 1, Math.round(baseXp * 1.05)) : baseXp;
    const xpGained = Math.max(1, Math.round(rawXp * playerXpMult));
    const prevLevel = this.companyLevel;
    this.xp += xpGained;
    while (this.xp >= getXpRequiredForLevel(this.companyLevel)) {
      this.xp -= getXpRequiredForLevel(this.companyLevel);
      this.companyLevel += 1;
    }

    const leveledUp = this.companyLevel > prevLevel;
    const newlyUnlockedNames: string[] = [];
    if (leveledUp) {
      for (const loc of this.locations) {
        const unlockLvl = getUnlockLevelForLocation(loc);
        if (unlockLvl > prevLevel && unlockLvl <= this.companyLevel) {
          newlyUnlockedNames.push(loc.name);
        }
      }
    }

    return { xpGained, leveledUp, newLevel: this.companyLevel, newlyUnlockedNames };
  }

  /**
   * Records a single stop delivery (1 load delivered at 1 house/company).
   * - If more loads remain on the van (`inTransitLoads > 0`), the van continues to the next house/stop.
   * - When the van finishes all stops on this trip (`inTransitLoads === 0`) and loads still remain
   *   in the Base HQ warehouse, the contract returns to `in_warehouse` for the next trip.
   * - When all loads of the contract are delivered (`remainingLoads === 0`), full XP (+5% on-time bonus)
   *   and level-ups are granted!
   */
  public recordDeliveryCompleted(locationId: string): ContractCompletionResult {
    const locMatch = this.locations.find((l) => l.id === locationId);

    let contractCompleted = true;
    let tripCompleted = true;
    let deliveredLoads = 1;
    let remainingLoads = 0;
    let totalLoads = 1;
    let locationName = locMatch?.name ?? locationId;
    let baseXp = 18;
    let bonusApplied = false;
    let rewardBonusEur = 0;

    if (this.activeContractId) {
      const idx = this.accepted.findIndex((c) => c.id === this.activeContractId);
      if (idx !== -1) {
        const contract = this.accepted[idx];
        contract.deliveredLoads = Math.min(contract.totalLoads, contract.deliveredLoads + 1);
        contract.remainingLoads = Math.max(0, contract.totalLoads - contract.deliveredLoads);
        contract.inTransitLoads = Math.max(0, contract.inTransitLoads - 1);

        deliveredLoads = contract.deliveredLoads;
        remainingLoads = contract.remainingLoads;
        totalLoads = contract.totalLoads;
        locationName = contract.locationName;

        if (contract.remainingLoads <= 0) {
          // Final load of the entire contract delivered!
          contractCompleted = true;
          tripCompleted = true;
          contract.tripsCompleted += 1;
          baseXp = contract.baseXp;
          if (contract.deliveryTimeLeftSec > 0) {
            bonusApplied = true;
          }
          this.accepted.splice(idx, 1);
          this.activeContractId = null;
        } else if (contract.inTransitLoads <= 0) {
          // This van trip finished, but more loads remain at Base HQ for the next trip!
          contractCompleted = false;
          tripCompleted = true;
          contract.tripsCompleted += 1;
          contract.status = 'in_warehouse';
          this.activeContractId = null;
          baseXp = Math.max(8, Math.round(contract.baseXp * 0.12));
        } else {
          // Mid-trip: van still has loads onboard and is driving to the next house/stop!
          contractCompleted = false;
          tripCompleted = false;
          baseXp = Math.max(6, Math.round(contract.baseXp * 0.08));
        }
      }
    }

    const playerXpMult = this.skillBonuses?.playerXpMult ?? 1;
    const rawXp = bonusApplied ? Math.max(baseXp + 1, Math.round(baseXp * 1.05)) : baseXp;
    const xpGained = Math.max(1, Math.round(rawXp * playerXpMult));
    const prevLevel = this.companyLevel;
    this.xp += xpGained;

    while (this.xp >= getXpRequiredForLevel(this.companyLevel)) {
      this.xp -= getXpRequiredForLevel(this.companyLevel);
      this.companyLevel += 1;
    }

    const leveledUp = this.companyLevel > prevLevel;
    const newlyUnlockedNames: string[] = [];
    if (leveledUp) {
      for (const loc of this.locations) {
        const unlockLvl = getUnlockLevelForLocation(loc);
        if (unlockLvl > prevLevel && unlockLvl <= this.companyLevel) {
          newlyUnlockedNames.push(loc.name);
        }
      }
      if (this.companyLevel > 15) {
        rewardBonusEur = 150;
      }
    }

    return {
      contractCompleted,
      tripCompleted,
      deliveredLoads,
      remainingLoads,
      totalLoads,
      locationName,
      xpGained,
      bonusApplied,
      leveledUp,
      newLevel: this.companyLevel,
      newlyUnlockedNames,
      rewardBonusEur,
    };
  }
}
