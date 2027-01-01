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

export const SPECIAL_UNLOCK_REQUIRED_COUNT = 6;

export interface SpecialBoostItemSpec {
  itemId: string;
  itemLabel: string;
  itemIcon: string;
  imageUrl?: string;
  speedMult: number;
  durationSec: number;
  sourceLocationId: string;
}

export interface SpecialItemReward {
  itemId: string;
  itemLabel: string;
  itemIcon: string;
  quantity: number;
}

export const SPECIAL_ESTABLISHMENT_ITEMS: Record<string, SpecialBoostItemSpec> = {
  'comp-super-1': {
    itemId: 'energetico',
    itemLabel: 'Energético',
    itemIcon: '⚡',
    speedMult: 2,
    durationSec: 45,
    sourceLocationId: 'comp-super-1',
  },
  'comp-padaria-muzeka': {
    itemId: 'pao_modificado',
    itemLabel: 'Pão Modificado',
    itemIcon: '🥖',
    speedMult: 2,
    durationSec: 60,
    sourceLocationId: 'comp-padaria-muzeka',
  },
  'farm-rubens': {
    itemId: 'morango_mutante',
    itemLabel: 'Morango Mutante',
    itemIcon: '🍓',
    speedMult: 5,
    durationSec: 30,
    sourceLocationId: 'farm-rubens',
  },
  'farm-viveiro-sets': {
    itemId: 'estimulante',
    itemLabel: 'Estimulante',
    itemIcon: '🌿',
    imageUrl: '/items/estimulante.jpg',
    speedMult: 5,
    durationSec: 35, // +15% over Morango Mutante's 30s (34.5s -> 35s)
    sourceLocationId: 'farm-viveiro-sets',
  },
};

export const SPECIAL_ITEMS_LIST: SpecialBoostItemSpec[] = Object.values(SPECIAL_ESTABLISHMENT_ITEMS);

export interface SpecialMissionInfo {
  characterName: string;
  characterRole: string;
  characterAvatar: string;
  eventTitle: string;
  quote: string;
  /** 1 = Especial 1 (3 min -> +1 item), 2 = Especial 2 Premium (10 min -> +3 items) */
  specialTier?: 1 | 2;
  /** Preview of bonus item rewarded upon completing this special mission */
  bonusItemReward?: SpecialItemReward;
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
  /** True when a completed contract was a special/on-site contract for Supermercado do Legit */
  completedLegitSpecial?: boolean;
  /** Location ID of any completed special contact mission (Legit / Muzeka / Rubens / SETS) */
  completedSpecialLocationId?: string;
  /** Bonus item rewarded upon completing a special establishment mission */
  bonusItemReward?: SpecialItemReward;
}

export interface ContractBreachPenaltyEvent {
  contractName: string;
  penaltyEur: number;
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
  private readonly onSiteQuickLastAt = new Map<string, number>();
  private readonly onSitePremiumLastAt = new Map<string, number>();
  private readonly pendingExpiredPenalties: ContractBreachPenaltyEvent[] = [];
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

  /**
   * Dynamically partitions total warehouse capacity across the distinct cargo categories
   * unlocked by the player in the Skill Tree (ready for future purchasable warehouses).
   */
  public getWarehouseCategoryStats(): Array<{
    category: CargoCategory;
    used: number;
    capacity: number;
  }> {
    const totalCap = getWarehouseCapacity(this.baseLevel, this.companyLevel);
    const catSet = new Set<CargoCategory>();
    if (this.skillBonuses) {
      for (const cid of this.skillBonuses.unlockedCargoIds) {
        const meta = CARGO_META[cid];
        if (meta) catSet.add(meta.category);
      }
    }
    if (catSet.size === 0) catSet.add('carga_seca');
    // Include any category currently held in warehouse even if skills were reset
    for (const c of this.accepted) catSet.add(c.cargoCategory);

    const cats = Array.from(catSet);
    const baseShare = Math.max(1, Math.floor(totalCap / cats.length));
    const remainder = Math.max(0, totalCap - baseShare * cats.length);

    return cats.map((category, idx) => {
      const cap = baseShare + (idx < remainder ? 1 : 0);
      const used = this.accepted.filter((c) => c.cargoCategory === category).length;
      return { category, used, capacity: cap };
    });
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
        const penaltyEur = this.calculateBreachPenaltyEur(c);
        if (penaltyEur > 0) {
          this.pendingExpiredPenalties.push({
            contractName: `${c.locationName} — ${c.cargoLabel}`,
            penaltyEur,
          });
        }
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

  /**
   * Estimates the average time (in seconds at 1x speed) to deliver `totalLoads` to `loc`
   * in automatic mode (round-trip travel from Base HQ + stop handovers), then sets the
   * contract deadline to exactly 250% (2.5x) of that time so hoarding contracts risks fines.
   */
  private computeDeliveryDurationSec(
    loc: DeliveryLocation,
    totalLoads: number,
    vehicleSlots = 4,
  ): number {
    const base = this.locations.find((l) => l.kind === 'base');
    const bx = base ? base.buildingPos[0] : -220;
    const bz = base ? base.buildingPos[1] : 230;
    const directDist = Math.hypot(loc.buildingPos[0] - bx, loc.buildingPos[1] - bz);
    const avgSpeedMs = directDist > 500 ? 20 : 15;
    // Round-trip road distance (~1.25x straight-line) per trip
    const tripTravelSec = Math.max(22, (directDist * 2 * 1.25) / avgSpeedMs);
    const trips = Math.max(1, Math.ceil(totalLoads / Math.max(1, vehicleSlots)));
    const autoDeliverySec = trips * tripTravelSec + totalLoads * 4.5;
    return Math.max(75, Math.round(autoDeliverySec * 2.5));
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
    // Delivery deadline = 250% of average automatic delivery time from Base HQ
    const deliveryDurationSec = this.computeDeliveryDurationSec(
      chosenLoc,
      totalLoads,
      activeVehicle?.slots ?? 4,
    );

    const weightPerLoadKg =
      meta.category === 'container'
        ? 950
        : meta.category === 'granel' || meta.category === 'perigosos'
          ? 420
          : 180;
    const weightKg = totalLoads * weightPerLoadKg;
    // Higher, more rewarding per-load payouts with live market price fluctuation + player money & sector mastery applied
    const playerMoneyMult = this.skillBonuses?.playerMoneyMult ?? 1;
    const catMasteryMult = this.skillBonuses?.categoryMasteryMult?.[meta.category] ?? 1;
    const rewardPerLoadEur = Math.max(
      22,
      Math.round(meta.basePay * 0.42 * payMult * (1 + priceDeltaPct / 100) * playerMoneyMult * catMasteryMult),
    );
    const rewardEur = rewardPerLoadEur * totalLoads;
    const baseXp = Math.round(
      meta.baseXp * (0.65 + totalLoads * 0.14) * (1 + (this.companyLevel - 1) * 0.01) * catMasteryMult,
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

  /**
   * Emergency dispatch used by the Company Auto-Dispatcher so no vehicle (player or hired driver)
   * ever sits idle in the yard for more than 15 seconds when compatible cargos are unlocked.
   */
  public dispatchUrgentContractForVehicle(
    vehicle: FleetVehicleSpec,
    dispatcherFeeRatio = 0.02,
  ): boolean {
    const alreadyWaiting = this.accepted.some(
      (c) =>
        c.status === 'in_warehouse' &&
        c.remainingLoads > 0 &&
        canVehicleCarry(vehicle, c.cargoCategory),
    );
    if (alreadyWaiting) return false;

    const unlockedCargos = this.skillBonuses?.unlockedCargoIds ?? null;
    const candidatePairs: Array<{ loc: DeliveryLocation; cargoId: string }> = [];
    for (const loc of this.locations) {
      if (getUnlockLevelForLocation(loc) > this.companyLevel) continue;
      for (const cid of loc.acceptedCargoIds) {
        const meta = CARGO_META[cid];
        if (!meta) continue;
        if (unlockedCargos && !unlockedCargos.has(cid)) continue;
        if (!canVehicleCarry(vehicle, meta.category)) continue;
        candidatePairs.push({ loc, cargoId: cid });
      }
    }
    if (candidatePairs.length === 0) return false;

    const picked = candidatePairs[Math.floor(Math.random() * candidatePairs.length)];
    const chosenLoc = picked.loc;
    const cargoId = picked.cargoId;
    const meta = CARGO_META[cargoId];

    const totalLoads = Math.max(2, Math.min(vehicle.slots * 2, vehicle.slots + Math.floor(Math.random() * 3)));
    const rawDelta = Math.round(-10 + Math.random() * 35);
    const priceDeltaPct = Math.max(-10, Math.min(25, rawDelta));
    const payMult = 1 + (this.companyLevel - 1) * 0.02;
    const deliveryDurationSec = this.computeDeliveryDurationSec(chosenLoc, totalLoads, vehicle.slots);
    const weightPerLoadKg =
      meta.category === 'container'
        ? 950
        : meta.category === 'granel' || meta.category === 'perigosos'
          ? 420
          : 180;
    const weightKg = totalLoads * weightPerLoadKg;
    const playerMoneyMult = this.skillBonuses?.playerMoneyMult ?? 1;
    const catMasteryMult = this.skillBonuses?.categoryMasteryMult?.[meta.category] ?? 1;
    const basePerLoad = Math.max(
      22,
      Math.round(meta.basePay * 0.42 * payMult * (1 + priceDeltaPct / 100) * playerMoneyMult * catMasteryMult),
    );
    const feeMult = dispatcherFeeRatio > 0 ? Math.max(0.5, 1 - dispatcherFeeRatio) : 1;
    const rewardPerLoadEur = Math.max(1, Math.round(basePerLoad * feeMult));
    const rewardEur = rewardPerLoadEur * totalLoads;
    const baseXp = Math.round(
      meta.baseXp * (0.65 + totalLoads * 0.14) * (1 + (this.companyLevel - 1) * 0.01) * catMasteryMult,
    );

    const accepted: AcceptedContract = {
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
      acceptTimeLeftSec: 0,
      acceptDurationSec: 60,
      deliveryDurationSec,
      deliveryTimeLeftSec: deliveryDurationSec,
      status: 'in_warehouse',
      deliveredLoads: 0,
      remainingLoads: totalLoads,
      inTransitLoads: 0,
      tripsCompleted: 0,
    };

    this.accepted.push(accepted);
    return true;
  }

  public acceptOffer(offerId: string, dispatcherFeeRatio = 0): { ok: boolean; error?: string } {
    const { used, capacity } = this.getWarehouseStats();
    if (used >= capacity) {
      return {
        ok: false,
        error: `Armazém da Sede lotado (${used}/${capacity})! Entregue contratos ou evolua a Sede.`,
      };
    }

    const idx = this.offers.findIndex((o) => o.id === offerId);
    if (idx === -1) return { ok: false, error: 'Este contrato já expirou.' };

    const offerPreview = this.offers[idx];
    const catStats = this.getWarehouseCategoryStats();
    const catSlot = catStats.find((s) => s.category === offerPreview.cargoCategory);
    if (catSlot && catSlot.used >= catSlot.capacity) {
      return {
        ok: false,
        error: `Setor de ${offerPreview.cargoCategory.replace('_', ' ')} no Armazém lotado (${catSlot.used}/${catSlot.capacity})! Os espaços são divididos entre os tipos de carga desbloqueados.`,
      };
    }

    const [offer] = this.offers.splice(idx, 1);
    // Deduct 2% Auto-Dispatcher commission when accepted automatically by Company Staff
    const feeMult = dispatcherFeeRatio > 0 ? Math.max(0.5, 1 - dispatcherFeeRatio) : 1;
    const adjustedPerLoad = Math.max(1, Math.round(offer.rewardPerLoadEur * feeMult));
    const adjustedTotal = adjustedPerLoad * offer.totalLoads;
    const accepted: AcceptedContract = {
      ...offer,
      rewardPerLoadEur: adjustedPerLoad,
      rewardEur: adjustedTotal,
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
   * Computes the 2x breach fine for cancelling or failing an accepted contract.
   * Supermercado do Legit contracts are exempt from breach fines; Resistência a Multas reduces fine by 5%/lvl.
   */
  public calculateBreachPenaltyEur(c: AcceptedContract): number {
    if (c.locationId === 'comp-super-1' || c.locationName.toLowerCase().includes('legit')) {
      return 0;
    }
    const baseRemainingEur = Math.max(0, c.remainingLoads * c.rewardPerLoadEur);
    const fineMult = this.skillBonuses?.finePenaltyMult ?? 1;
    return Math.round(baseRemainingEur * 2 * fineMult);
  }

  public consumeExpiredPenalties(): ContractBreachPenaltyEvent[] {
    if (this.pendingExpiredPenalties.length === 0) return [];
    return this.pendingExpiredPenalties.splice(0, this.pendingExpiredPenalties.length);
  }

  public cancelAcceptedContract(
    contractId: string,
  ): { ok: boolean; error?: string; penaltyEur?: number; contractName?: string } {
    const idx = this.accepted.findIndex((c) => c.id === contractId);
    if (idx === -1) return { ok: false, error: 'Contrato não encontrado no Armazém.' };
    const c = this.accepted[idx];
    if (c.status === 'in_transit') {
      return { ok: false, error: 'Não é possível cancelar um contrato que está em entrega.' };
    }
    const penaltyEur = this.calculateBreachPenaltyEur(c);
    const contractName = `${c.locationName} — ${c.cargoLabel}`;
    this.accepted.splice(idx, 1);
    return { ok: true, penaltyEur, contractName };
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
    const isMuzeka = locationId === 'comp-padaria-muzeka';
    const isRubens = locationId === 'farm-rubens';
    const isSets = locationId === 'farm-viveiro-sets';
    const now = Date.now();

    // Two special contract tiers for every special business (Legit, Muzeka, Rubens, SETS):
    // 1) Quick Special (every 3 min = 180s): pays +15%..+25% extra
    // 2) Premium Special (every 10 min = 600s): pays +65%..+90% extra & +40% bonus XP!
    const QUICK_COOLDOWN_SEC = 180;
    const PREMIUM_COOLDOWN_SEC = 600;

    const lastPremium = this.onSitePremiumLastAt.get(locationId) ?? 0;
    const lastQuick = this.onSiteQuickLastAt.get(locationId) ?? 0;
    const premiumElapsed = lastPremium === 0 ? PREMIUM_COOLDOWN_SEC : (now - lastPremium) / 1000;
    const quickElapsed = lastQuick === 0 ? QUICK_COOLDOWN_SEC : (now - lastQuick) / 1000;

    const premiumReady = premiumElapsed >= PREMIUM_COOLDOWN_SEC;
    const quickReady = quickElapsed >= QUICK_COOLDOWN_SEC;

    if (!premiumReady && !quickReady) {
      const waitQuick = Math.ceil(QUICK_COOLDOWN_SEC - quickElapsed);
      const waitPrem = Math.ceil(PREMIUM_COOLDOWN_SEC - premiumElapsed);
      return { available: false, cooldownRemainingSec: Math.min(waitQuick, waitPrem) };
    }

    const isFirstVisit = lastPremium === 0 && lastQuick === 0;
    const isPremium = premiumReady;
    if (isPremium) {
      this.onSitePremiumLastAt.set(locationId, now);
    } else {
      this.onSiteQuickLastAt.set(locationId, now);
    }

    const loc = this.locations.find((l) => l.id === locationId);
    if (!loc) return { available: false };
    const cargoId = isMuzeka
      ? 'padaria'
      : isRubens
        ? 'trigo_farinha'
        : isSets
          ? 'mudas_frutiferas'
          : (loc.acceptedCargoIds[0] ?? 'supermercado');
    const meta = CARGO_META[cargoId] ?? CARGO_META.supermercado;

    const totalLoads = this.companyLevel <= 2 ? 4 : Math.min(14, 4 + this.companyLevel);
    const payMult = 1 + (this.companyLevel - 1) * 0.02;
    const farmBonusMult = isRubens || isSets ? 1.18 : 1.0;
    // Premium (10 min) pays MUCH more (+65%..+90%); Quick (3 min) pays a solid bonus (+15%..+25%)
    const priceDeltaPct = isPremium
      ? Math.round(65 + Math.random() * 25)
      : Math.round(15 + Math.random() * 10);
    const rewardPerLoadEur = Math.max(
      32,
      Math.round(meta.basePay * 0.48 * payMult * farmBonusMult * (1 + priceDeltaPct / 100)),
    );
    const rewardEur = rewardPerLoadEur * totalLoads;
    const xpTierMult = isPremium ? 1.45 : 1.15;
    const baseXp = Math.round(
      meta.baseXp * xpTierMult * (0.68 + totalLoads * 0.14) * (1 + (this.companyLevel - 1) * 0.01),
    );
    const weightPerLoadKg = 180;
    const deliveryDurationSec = this.computeDeliveryDurationSec(loc, totalLoads, 4);
    const tierTag = isPremium ? '🌟 ESPECIAL 2 • PREMIUM (10 min)' : '⭐ ESPECIAL 1 (3 min)';
    const specialTier: 1 | 2 = isPremium ? 2 : 1;
    const estItem = SPECIAL_ESTABLISHMENT_ITEMS[loc.id];
    const bonusItemReward: SpecialItemReward | undefined = estItem
      ? {
          ...estItem,
          quantity: specialTier === 2 ? 3 : 1,
        }
      : undefined;

    const specialMission: SpecialMissionInfo = isMuzeka
      ? {
          characterName: 'Muzeka',
          characterRole: 'Dono da Padaria do Muzeka',
          characterAvatar: '🥖',
          eventTitle: `${tierTag} • Padaria do Muzeka`,
          quote: isPremium
            ? 'Fornada gigante de pães e bolos artesanais! Pagamento premium para entregar nas casas agora!'
            : 'Acabaram de sair pães e bolos fresquinhos! Leve essas encomendas para as casas!',
          specialTier,
          bonusItemReward,
        }
      : isRubens
        ? {
            characterName: 'Rubens',
            characterRole: 'Dono da Fazenda do Rubens',
            characterAvatar: '🚜',
            eventTitle: isFirstVisit
              ? '🌟 11ª Missão • Conhecendo a Fazenda do Rubens (Trigo)'
              : `${tierTag} • Fazenda do Rubens (Farinha & Trigo)`,
            quote: isFirstVisit
              ? 'Prazer te receber na Fazenda do Rubens! Leve este carregamento de trigo e farinha para a cidade.'
              : isPremium
                ? 'Colheita recorde de trigo e farinha na fazenda! Frete premium exclusivo para você!'
                : 'Preparamos mais lotes de farinha, trigo e produtos frescos da fazenda para distribuir na cidade!',
            specialTier,
            bonusItemReward,
          }
        : isSets
          ? {
              characterName: 'SETS',
              characterRole: 'Dono do Viveiro Ribeira Verde dos SETS',
              characterAvatar: '🌿',
              eventTitle: isFirstVisit
                ? '🌟 11ª Missão • Paisagismo do Rubens (Mudas Frutíferas)'
                : `${tierTag} • Viveiro Ribeira Verde dos SETS`,
              quote: isFirstVisit
                ? 'O Rubens pediu um projeto de paisagismo! Leve essas plantas e mudas frutíferas das nossas estufas.'
                : isPremium
                  ? 'Lote raro de mudas frutíferas selecionadas nas estufas — pagamento premium exclusivo para você!'
                  : 'Novas mudas frutíferas e plantas ornamentais estão prontas nas estufas para entrega!',
              specialTier,
              bonusItemReward,
            }
          : {
              characterName: 'Legit',
              characterRole: 'Dono do Supermercado do Legit',
              characterAvatar: '🛒',
              eventTitle: `${tierTag} • Supermercado do Legit`,
              quote: isPremium
                ? 'Chegou uma remessa VIP gigantesca aqui no Supermercado do Legit — pagamento premium + 3 Energéticos só para você!'
                : 'Que bom que passou por aqui! Separei um lote especial + 1 Energético para quem vem direto na loja.',
              specialTier,
              bonusItemReward,
            };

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
      specialMission,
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
      contract.cargoId === 'cartas' ||
      contract.cargoId === 'padaria' ||
      contract.cargoId === 'trigo_farinha' ||
      contract.cargoId === 'mudas_frutiferas';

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
    // Special character contracts are EXCLUSIVE to the player — hired drivers can never claim them!
    if (
      !contract ||
      contract.specialMission ||
      contract.status !== 'in_warehouse' ||
      contract.remainingLoads <= 0
    ) {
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
    let completedLegitSpecial = false;
    let completedSpecialLocationId: string | undefined;
    let bonusItemReward: SpecialItemReward | undefined;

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
          if (contract.specialMission) {
            completedSpecialLocationId = contract.locationId;
            if (contract.locationId === 'comp-super-1') {
              completedLegitSpecial = true;
            }
            if (contract.specialMission.bonusItemReward) {
              bonusItemReward = contract.specialMission.bonusItemReward;
            } else {
              const estItem = SPECIAL_ESTABLISHMENT_ITEMS[contract.locationId];
              if (estItem) {
                bonusItemReward = {
                  ...estItem,
                  quantity: contract.specialMission.specialTier === 2 ? 3 : 1,
                };
              }
            }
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
      completedLegitSpecial,
      completedSpecialLocationId,
      bonusItemReward,
    };
  }
}
