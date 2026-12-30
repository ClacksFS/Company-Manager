import {
  canVehicleCarry,
  type BaseHqLevel,
  type CargoCategory,
  type FleetVehicleSpec,
} from '../types/logistics.ts';
import type { DeliveryLocation } from './DeliverySystem.ts';

export interface CompanyStockState {
  locationId: string;
  name: string;
  kind: DeliveryLocation['kind'];
  unlockLevel: number;
  stockPct: number; // 0..100
  drainPerSec: number;
}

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

const CARGO_META: Record<
  string,
  { label: string; icon: string; category: CargoCategory; anim: 'parcel' | 'letter'; basePay: number; baseXp: number }
> = {
  encomendas: { label: 'Encomendas', icon: '📦', category: 'carga_seca', anim: 'parcel', basePay: 68, baseXp: 34 },
  cartas: { label: 'Cartas & Documentos', icon: '✉️', category: 'carga_seca', anim: 'letter', basePay: 58, baseXp: 30 },
  supermercado: { label: 'Supermercado', icon: '🛒', category: 'carga_seca', anim: 'parcel', basePay: 96, baseXp: 46 },
  eletrodomesticos: { label: 'Eletrodomésticos', icon: '📺', category: 'carga_seca', anim: 'parcel', basePay: 92, baseXp: 44 },
  escritorio: { label: 'Material de Escritório', icon: '🗂️', category: 'carga_seca', anim: 'letter', basePay: 88, baseXp: 42 },
  vestuario: { label: 'Roupas & Calçados', icon: '👕', category: 'carga_seca', anim: 'parcel', basePay: 82, baseXp: 38 },
  ferramentas: { label: 'Ferramentas & Peças', icon: '🔧', category: 'carga_seca', anim: 'parcel', basePay: 94, baseXp: 44 },
  laticinios: { label: 'Laticínios', icon: '🧀', category: 'refrigerado', anim: 'parcel', basePay: 135, baseXp: 58 },
  frutas: { label: 'Frutas Frescas', icon: '🍇', category: 'refrigerado', anim: 'parcel', basePay: 140, baseXp: 60 },
  carnes: { label: 'Carnes Resfriadas', icon: '🥩', category: 'refrigerado', anim: 'parcel', basePay: 158, baseXp: 66 },
  farmaceuticos: { label: 'Fármacos Refrigerados', icon: '🧪', category: 'refrigerado', anim: 'letter', basePay: 175, baseXp: 72 },
  bebidas_frias: { label: 'Bebidas Geladas', icon: '🧊', category: 'refrigerado', anim: 'parcel', basePay: 130, baseXp: 55 },
  pescados: { label: 'Pescados Congelados', icon: '🐟', category: 'refrigerado', anim: 'parcel', basePay: 162, baseXp: 68 },
  graos: { label: 'Grãos a Granel', icon: '🌾', category: 'granel', anim: 'parcel', basePay: 165, baseXp: 70 },
  azeitonas: { label: 'Safra de Azeitonas', icon: '🫒', category: 'granel', anim: 'parcel', basePay: 155, baseXp: 66 },
  racao: { label: 'Ração e Insumos', icon: '🚜', category: 'granel', anim: 'parcel', basePay: 172, baseXp: 72 },
  carga_viva_ovinos: { label: 'Carga Viva (Ovinos)', icon: '🐑', category: 'carga_viva', anim: 'letter', basePay: 210, baseXp: 86 },
  madeira: { label: 'Madeira & Cortiça', icon: '🪵', category: 'granel', anim: 'parcel', basePay: 164, baseXp: 68 },
  materiais_obra: { label: 'Materiais de Obra', icon: '🧱', category: 'granel', anim: 'parcel', basePay: 170, baseXp: 70 },
  diesel: { label: 'Diesel Agrícola', icon: '⛽', category: 'perigosos', anim: 'letter', basePay: 205, baseXp: 84 },
  fertilizante: { label: 'Fertilizante Líquido', icon: '🧪', category: 'perigosos', anim: 'letter', basePay: 195, baseXp: 80 },
  solventes: { label: 'Solventes Industriais', icon: '☣️', category: 'perigosos', anim: 'letter', basePay: 215, baseXp: 88 },
  gas_glp: { label: 'Gás GLP', icon: '🔥', category: 'perigosos', anim: 'letter', basePay: 225, baseXp: 92 },
  lubrificantes: { label: 'Lubrificantes', icon: '🛢️', category: 'perigosos', anim: 'letter', basePay: 190, baseXp: 78 },
  quimicos_agua: { label: 'Químicos de Água', icon: '💧', category: 'perigosos', anim: 'letter', basePay: 200, baseXp: 82 },
  container_logistica: { label: 'Container Logístico', icon: '🚢', category: 'container', anim: 'letter', basePay: 290, baseXp: 115 },
  container_industrial: { label: 'Container Industrial', icon: '🏗️', category: 'container', anim: 'letter', basePay: 315, baseXp: 125 },
};

/**
 * Progressive city awareness schedule:
 * Level 1 starts humble with Houses + Correios Central, then every new level introduces more
 * companies & farms in La Albuera while infinite levels above 15 grant permanent payout/XP/warehouse perks!
 */
const SPECIAL_CHARACTER_MISSIONS: Array<{
  locationId: string;
  cargoId: string;
  minLevel: number;
  characterName: string;
  characterRole: string;
  characterAvatar: string;
  eventTitle: string;
  quote: string;
  extraLoads: number;
}> = [
  {
    locationId: 'comp-encomendas-1',
    cargoId: 'cartas',
    minLevel: 1,
    characterName: 'Don Mateo',
    characterRole: 'Chefe dos Correios Central',
    characterAvatar: '👨‍✈️',
    eventTitle: 'Mutirão Postal da Prefeitura',
    quote: 'Preciso entregar estes malotes oficiais pelas casas hoje mesmo — pago bônus especial!',
    extraLoads: 2,
  },
  {
    locationId: 'comp-encomendas-1',
    cargoId: 'encomendas',
    minLevel: 1,
    characterName: 'Lucía Navarro',
    characterRole: 'Coordenadora de Encomendas',
    characterAvatar: '👩‍💼',
    eventTitle: 'Dia de Entregas Expressas',
    quote: 'Os moradores fizeram muitos pedidos hoje! Consegue distribuir essas caixas pelos bairros?',
    extraLoads: 2,
  },
  {
    locationId: 'comp-escritorio-1',
    cargoId: 'escritorio',
    minLevel: 2,
    characterName: 'Sr. Carlos',
    characterRole: 'Gerente da Papelaria Real',
    characterAvatar: '🧑‍🏫',
    eventTitle: 'Volta às Aulas em La Albuera',
    quote: 'Chegou a encomenda gigante de cadernos e papelaria — precisamos entregar rápido!',
    extraLoads: 2,
  },
  {
    locationId: 'comp-super-1',
    cargoId: 'supermercado',
    minLevel: 1,
    characterName: 'Legit',
    characterRole: 'Dono do Supermercado do Legit',
    characterAvatar: '🛒',
    eventTitle: 'Mega Reposição do Supermercado do Legit',
    quote: 'O movimento explodiu hoje! Preciso de reforço especial de mantimentos — pago bem mais!',
    extraLoads: 2,
  },
  {
    locationId: 'comp-ferramentas-1',
    cargoId: 'ferramentas',
    minLevel: 6,
    characterName: 'Mestre Antonio',
    characterRole: 'Ferragens Guadalupe',
    characterAvatar: '👷',
    eventTitle: 'Reforma da Praça Central',
    quote: 'A obra na praça não pode parar! Leve essas ferramentas e garanta bônus extra.',
    extraLoads: 3,
  },
  {
    locationId: 'comp-laticinios-1',
    cargoId: 'laticinios',
    minLevel: 7,
    characterName: 'Chef Sofía',
    characterRole: 'Queijaria Extremadura',
    characterAvatar: '👩‍🍳',
    eventTitle: 'Festival Gastronômico Regional',
    quote: 'Nossos queijos artesanais são a estrela do festival — transporte refrigerado com prêmio extra!',
    extraLoads: 3,
  },
  {
    locationId: 'comp-farmaco-1',
    cargoId: 'farmaceuticos',
    minLevel: 9,
    characterName: 'Dra. Elena',
    characterRole: 'Farmácia San Lucas',
    characterAvatar: '👩‍⚕️',
    eventTitle: 'Campanha de Saúde Local',
    quote: 'Remessa prioritária de medicamentos termolábeis. Entrega pontual vale ouro!',
    extraLoads: 2,
  },
  {
    locationId: 'farm-olivos',
    cargoId: 'azeitonas',
    minLevel: 11,
    characterName: 'Sr. Javier',
    characterRole: 'Fazenda Los Olivos',
    characterAvatar: '👨‍🌾',
    eventTitle: 'Safra Premiada de Azeitonas',
    quote: 'A colheita deste ano bateu recorde! Precisamos escoar os lotes antes do entardecer.',
    extraLoads: 4,
  },
];

export function getUnlockLevelForLocation(loc: DeliveryLocation): number {
  if (loc.kind === 'house' || loc.id === 'comp-encomendas-1') return 1;
  if (loc.id === 'comp-encomendas-2' || loc.id === 'comp-escritorio-1') return 2;
  if (loc.id === 'comp-vestuario-1' || loc.id === 'comp-escritorio-2') return 3;
  if (loc.id === 'comp-eletro-1' || loc.id === 'comp-vestuario-2') return 4;
  if (loc.id === 'comp-super-1' || loc.id === 'comp-eletro-2') return 5;
  if (loc.id === 'comp-super-2' || loc.id === 'comp-ferramentas-1') return 6;
  if (loc.id === 'comp-ferramentas-2' || loc.id === 'comp-laticinios-1' || loc.id === 'comp-frutas-1') return 7;
  if (loc.id === 'comp-laticinios-2' || loc.id === 'comp-frutas-2' || loc.id === 'comp-bebidas-1') return 8;
  if (loc.id === 'comp-carnes-1' || loc.id === 'comp-carnes-2' || loc.id === 'comp-farmaceuticos-1') return 9;
  if (loc.id === 'comp-farmaceuticos-2' || loc.id === 'comp-bebidas-2' || loc.id === 'comp-pescados-1' || loc.id === 'comp-pescados-2') return 10;
  if (loc.id === 'farm-olivos' || loc.id === 'farm-silos') return 11;
  if (loc.kind === 'farm') return 12;
  if (loc.sector === 'solventes' || loc.sector === 'gas_glp') return 13;
  if (loc.sector === 'lubrificantes' || loc.sector === 'quimicos_agua') return 14;
  return 15; // Container terminals
}

export function getXpRequiredForLevel(level: number): number {
  const n = Math.max(1, Math.floor(level));
  return Math.round(100 + (n - 1) * 55 + Math.pow(n - 1, 1.32) * 18);
}

export function getWarehouseCapacity(baseLevel: BaseHqLevel, companyLevel: number): number {
  const fromBase = 3 + baseLevel * 2; // Lv1 = 5, Lv2 = 7, ..., Lv9 = 21
  const fromCompany = Math.floor(Math.max(0, companyLevel - 1) / 3);
  return fromBase + fromCompany;
}

export class ContractSystem {
  private readonly locations: DeliveryLocation[];
  private readonly stocks = new Map<string, CompanyStockState>();
  private offers: ContractOffer[] = [];
  private accepted: AcceptedContract[] = [];
  private activeContractId: string | null = null;

  private companyLevel = 1;
  private xp = 0;
  private baseLevel: BaseHqLevel = 1;
  private nextContractSeq = 1;
  private spawnAccumSec = 0;
  // Special character missions arrive every 10 to 15 minutes (600..900s) of gameplay
  private specialMissionCooldownSec = 600 + Math.random() * 300;
  private readonly onSiteLastCheckedAt = new Map<string, number>();

  constructor(locations: DeliveryLocation[]) {
    this.locations = locations.filter((l) => l.kind !== 'base');
    for (const loc of this.locations) {
      const unlockLevel = getUnlockLevelForLocation(loc);
      this.stocks.set(loc.id, {
        locationId: loc.id,
        name: loc.name,
        kind: loc.kind,
        unlockLevel,
        stockPct: 48 + Math.random() * 42,
        drainPerSec: loc.kind === 'house' ? 0.42 : loc.kind === 'farm' ? 0.28 : 0.34,
      });
    }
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
    for (const st of this.stocks.values()) {
      if (st.unlockLevel <= this.companyLevel) unlocked += 1;
    }
    return { unlocked, total: this.stocks.size };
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

  public getCompanyStocks(): CompanyStockState[] {
    return Array.from(this.stocks.values()).filter((s) => s.unlockLevel <= this.companyLevel);
  }

  public getActiveContract(): AcceptedContract | null {
    if (!this.activeContractId) return null;
    return this.accepted.find((c) => c.id === this.activeContractId) ?? null;
  }

  private getMaxConcurrentOffers(): number {
    return Math.min(8, 3 + Math.floor(this.companyLevel / 2));
  }

  private seedInitialOffers(): void {
    const target = Math.min(3, this.getMaxConcurrentOffers());
    // Seed Supermercado do Legit special mission once at session start so player can preview events immediately,
    // then subsequent special character missions arrive every 10–15 minutes
    this.tryGenerateSpecialMissionOffer('comp-super-1');
    let guard = 0;
    while (this.offers.length < target && guard < 20) {
      guard += 1;
      this.tryGenerateOffer(true);
    }
  }

  /**
   * Advances company mini-inventories, expires unaccepted offers (shorter timer),
   * ticks accepted warehouse contracts (generous timer), and spawns new orders gradually.
   */
  public update(realDt: number, activeVehicle: FleetVehicleSpec): boolean {
    // Keep timers fair & readable even when DEV speed is cranked up
    const dt = Math.min(realDt, 0.25);
    let changed = false;

    // 1. Drain mini-inventories of unlocked companies
    for (const st of this.stocks.values()) {
      if (st.unlockLevel > this.companyLevel) continue;
      st.stockPct = Math.max(8, st.stockPct - st.drainPerSec * dt);
    }

    // 2. Tick shorter acceptance timers on unaccepted offers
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

    // 4. Gradually generate new offers from unlocked companies needing restock
    this.spawnAccumSec += dt;
    this.specialMissionCooldownSec = Math.max(0, this.specialMissionCooldownSec - dt);
    const hasSpecial = this.offers.some((o) => Boolean(o.specialMission));
    // Special character missions arrive every 10–15 minutes and always have their own dedicated slot
    if (!hasSpecial && this.specialMissionCooldownSec <= 0) {
      if (this.tryGenerateSpecialMissionOffer()) {
        this.specialMissionCooldownSec = 600 + Math.random() * 300;
        changed = true;
      }
    }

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

  private tryGenerateSpecialMissionOffer(preferLocationId?: string): boolean {
    const eligible = SPECIAL_CHARACTER_MISSIONS.filter(
      (m) =>
        m.minLevel <= this.companyLevel &&
        !this.offers.some((o) => o.specialMission?.eventTitle === m.eventTitle) &&
        !this.accepted.some((a) => a.specialMission?.eventTitle === m.eventTitle),
    );
    if (eligible.length === 0) return false;

    const preferred = preferLocationId
      ? eligible.find((m) => m.locationId === preferLocationId)
      : undefined;
    const picked = preferred ?? eligible[Math.floor(Math.random() * eligible.length)];
    const loc = this.locations.find((l) => l.id === picked.locationId);
    const meta = CARGO_META[picked.cargoId];
    if (!loc || !meta) return false;

    const baseLoads = this.companyLevel <= 2 ? 4 : Math.min(16, 4 + this.companyLevel);
    const totalLoads = baseLoads + picked.extraLoads;
    const payMult = 1 + (this.companyLevel - 1) * 0.025;
    // Special character events always bring positive market surge (+15% to +35%)!
    const priceDeltaPct = Math.round(15 + Math.random() * 20);
    const rewardPerLoadEur = Math.max(
      32,
      Math.round(meta.basePay * 0.48 * payMult * (1 + priceDeltaPct / 100)),
    );
    const rewardEur = rewardPerLoadEur * totalLoads;
    const baseXp = Math.round(
      meta.baseXp * 1.35 * (0.7 + totalLoads * 0.14) * (1 + (this.companyLevel - 1) * 0.01),
    );
    const weightPerLoadKg =
      meta.category === 'container'
        ? 950
        : meta.category === 'granel' || meta.category === 'perigosos'
          ? 420
          : 180;

    const acceptDurationSec = Math.round(75 + Math.random() * 35);
    const deliveryDurationSec = Math.round(300 + totalLoads * 50);

    this.offers.unshift({
      id: `ctr-${this.nextContractSeq++}`,
      locationId: loc.id,
      locationName: loc.name,
      locationKind: loc.kind,
      cargoId: picked.cargoId,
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
      acceptTimeLeftSec: acceptDurationSec,
      acceptDurationSec,
      deliveryDurationSec,
      specialMission: {
        characterName: picked.characterName,
        characterRole: picked.characterRole,
        characterAvatar: picked.characterAvatar,
        eventTitle: picked.eventTitle,
        quote: picked.quote,
      },
    });
    return true;
  }

  private tryGenerateOffer(preferStarterCompatible: boolean, activeVehicle?: FleetVehicleSpec): boolean {
    const unlockedLocs = this.locations.filter(
      (loc) => getUnlockLevelForLocation(loc) <= this.companyLevel,
    );
    if (unlockedLocs.length === 0) return false;

    // Sort by lowest stock first (companies needing replenishment request orders first!)
    const candidates = [...unlockedLocs].sort((a, b) => {
      const sa = this.stocks.get(a.id)?.stockPct ?? 50;
      const sb = this.stocks.get(b.id)?.stockPct ?? 50;
      return sa - sb;
    });

    // Pick among the top few needy unlocked locations
    const pool = candidates.slice(0, Math.min(candidates.length, 6));
    const chosenLoc = pool[Math.floor(Math.random() * pool.length)];

    const validCargos = chosenLoc.acceptedCargoIds.filter((cid) => {
      const meta = CARGO_META[cid];
      if (!meta) return false;
      if (preferStarterCompatible && meta.category !== 'carga_seca') return false;
      return true;
    });
    const cargoPool = validCargos.length > 0 ? validCargos : chosenLoc.acceptedCargoIds.filter((c) => CARGO_META[c]);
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

    // Dynamic market price fluctuation (-20% to +35%), biased upward when client stock is low!
    const stockPct = this.stocks.get(chosenLoc.id)?.stockPct ?? 50;
    const scarcityBias = stockPct < 30 ? 14 : stockPct < 55 ? 4 : -4;
    const rawDelta = Math.round(-18 + Math.random() * 48 + scarcityBias);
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
    // Higher, more rewarding per-load payouts with live market price fluctuation applied
    const rewardPerLoadEur = Math.max(
      22,
      Math.round(meta.basePay * 0.42 * payMult * (1 + priceDeltaPct / 100)),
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

    if (idx !== -1) {
      const contract = this.accepted[idx];
      const st = this.stocks.get(contract.locationId);
      contract.deliveredLoads = Math.min(contract.totalLoads, contract.deliveredLoads + loadsDelivered);
      contract.remainingLoads = Math.max(0, contract.totalLoads - contract.deliveredLoads);
      contract.inTransitLoads = 0;
      contract.tripsCompleted += 1;

      if (contract.remainingLoads <= 0) {
        baseXp = contract.baseXp;
        if (contract.deliveryTimeLeftSec > 0) bonusApplied = true;
        this.accepted.splice(idx, 1);
        if (st) st.stockPct = 100;
      } else {
        contract.status = 'in_warehouse';
        baseXp = Math.max(10, Math.round(contract.baseXp * 0.25));
        if (st) st.stockPct = Math.min(100, st.stockPct + 40);
      }
    }

    const xpGained = bonusApplied ? Math.max(baseXp + 1, Math.round(baseXp * 1.05)) : baseXp;
    const prevLevel = this.companyLevel;
    this.xp += xpGained;
    while (this.xp >= getXpRequiredForLevel(this.companyLevel)) {
      this.xp -= getXpRequiredForLevel(this.companyLevel);
      this.companyLevel += 1;
    }

    const leveledUp = this.companyLevel > prevLevel;
    const newlyUnlockedNames: string[] = [];
    if (leveledUp) {
      for (const stock of this.stocks.values()) {
        if (stock.unlockLevel > prevLevel && stock.unlockLevel <= this.companyLevel) {
          newlyUnlockedNames.push(stock.name);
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
    const st = this.stocks.get(locationId);

    let contractCompleted = true;
    let tripCompleted = true;
    let deliveredLoads = 1;
    let remainingLoads = 0;
    let totalLoads = 1;
    let locationName = st?.name ?? locationId;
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

        if (st) {
          st.stockPct = Math.min(100, st.stockPct + 45);
        }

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
          if (st) st.stockPct = 100;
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
    } else if (st) {
      st.stockPct = 100;
    }

    const xpGained = bonusApplied ? Math.max(baseXp + 1, Math.round(baseXp * 1.05)) : baseXp;
    const prevLevel = this.companyLevel;
    this.xp += xpGained;

    while (this.xp >= getXpRequiredForLevel(this.companyLevel)) {
      this.xp -= getXpRequiredForLevel(this.companyLevel);
      this.companyLevel += 1;
    }

    const leveledUp = this.companyLevel > prevLevel;
    const newlyUnlockedNames: string[] = [];
    if (leveledUp) {
      for (const stock of this.stocks.values()) {
        if (stock.unlockLevel > prevLevel && stock.unlockLevel <= this.companyLevel) {
          newlyUnlockedNames.push(stock.name);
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
