export type CargoCategory =
  | 'carga_seca'
  | 'refrigerado'
  | 'alto_valor'
  | 'granel'
  | 'perigosos'
  | 'carga_viva'
  | 'container';

export type VehicleCategory = 'furgao' | 'caminhao_medio' | 'carreta';

export type VehicleImplement =
  | 'bau_seco'
  | 'carroceria'
  | 'refrigerado'
  | 'tanque'
  | 'container';

export interface CargoCategoryInfo {
  id: CargoCategory;
  label: string;
  icon: string;
  color: string;
  requiredImplements: VehicleImplement[];
}

export interface VehicleCategoryInfo {
  id: VehicleCategory;
  label: string;
  description: string;
  baseSpeedFactor: number;
  slots: number;
  allowedImplements: VehicleImplement[];
}

export interface ImplementInfo {
  id: VehicleImplement;
  label: string;
  supportedCargos: CargoCategory[];
}

export interface FleetVehicleSpec {
  id: string;
  name: string;
  brand: string;
  category: VehicleCategory;
  implement: VehicleImplement;
  priceEur: number;
  capacityKg: number;
  slots: number;
  /** Path under public/vehicles/ ready for custom vehicle card images */
  imageUrl: string;
  badgeText: string;
}

export const CARGO_CATEGORIES: Record<CargoCategory, CargoCategoryInfo> = {
  carga_seca: {
    id: 'carga_seca',
    label: 'Carga Seca',
    icon: '📦',
    color: '#f59e0b',
    requiredImplements: ['bau_seco', 'carroceria'],
  },
  refrigerado: {
    id: 'refrigerado',
    label: 'Refrigerado',
    icon: '❄️',
    color: '#38bdf8',
    requiredImplements: ['refrigerado'],
  },
  alto_valor: {
    id: 'alto_valor',
    label: 'Alto Valor',
    icon: '💎',
    color: '#a855f7',
    requiredImplements: ['bau_seco'],
  },
  granel: {
    id: 'granel',
    label: 'Granel',
    icon: '🌾',
    color: '#eab308',
    requiredImplements: ['carroceria'],
  },
  perigosos: {
    id: 'perigosos',
    label: 'Perigosos',
    icon: '☣️',
    color: '#ef4444',
    requiredImplements: ['tanque'],
  },
  carga_viva: {
    id: 'carga_viva',
    label: 'Carga Viva',
    icon: '🐄',
    color: '#84cc16',
    requiredImplements: ['carroceria'],
  },
  container: {
    id: 'container',
    label: 'Container',
    icon: '🚢',
    color: '#0ea5e9',
    requiredImplements: ['container'],
  },
};

export const VEHICLE_CATEGORIES: Record<VehicleCategory, VehicleCategoryInfo> = {
  furgao: {
    id: 'furgao',
    label: 'Vans',
    description: 'Ágeis para entregas urbanas e cargas leves.',
    baseSpeedFactor: 1.0,
    slots: 4,
    allowedImplements: ['bau_seco', 'refrigerado'],
  },
  caminhao_medio: {
    id: 'caminhao_medio',
    label: 'Caminhões Médios',
    description: 'Caminhões rígidos (não articulados) com implementos dedicados.',
    baseSpeedFactor: 0.9,
    slots: 6,
    allowedImplements: ['bau_seco', 'carroceria', 'refrigerado', 'tanque'],
  },
  carreta: {
    id: 'carreta',
    label: 'Carretas Pesadas',
    description: 'Cavalo mecânico + semirreboque para containers e grandes volumes.',
    baseSpeedFactor: 0.82,
    slots: 10,
    allowedImplements: ['bau_seco', 'carroceria', 'refrigerado', 'tanque', 'container'],
  },
};

export const VEHICLE_IMPLEMENTS: Record<VehicleImplement, ImplementInfo> = {
  bau_seco: {
    id: 'bau_seco',
    label: 'Baú Carga Seca',
    supportedCargos: ['carga_seca', 'alto_valor'],
  },
  carroceria: {
    id: 'carroceria',
    label: 'Carroceria',
    supportedCargos: ['carga_seca', 'granel', 'carga_viva'],
  },
  refrigerado: {
    id: 'refrigerado',
    label: 'Baú Refrigerado',
    supportedCargos: ['refrigerado'],
  },
  tanque: {
    id: 'tanque',
    label: 'Tanque',
    supportedCargos: ['perigosos'],
  },
  container: {
    id: 'container',
    label: 'Porta-Container',
    supportedCargos: ['container'],
  },
};

export const INITIAL_COMPANY_CAPITAL_EUR = 1500;

/**
 * Starter vehicle affordable with the initial company capital (€ 1.500).
 */
export const STARTER_VEHICLE: FleetVehicleSpec = {
  id: 'starter-furgao-seco',
  name: 'Stribo 210',
  brand: 'Stern Motors',
  category: 'furgao',
  implement: 'bau_seco',
  priceEur: INITIAL_COMPANY_CAPITAL_EUR,
  capacityKg: 800,
  slots: 4,
  imageUrl: '/vehicles/van-urban-120.png',
  badgeText: 'Primeiro Veículo',
};

/**
 * Full Equipment Shop catalog organized into Vans, Caminhões Médios, and Carretas Pesadas.
 * Each model has its own `imageUrl` slot so custom artwork can be dropped into `public/vehicles/`
 * while keeping the lightweight 3D map models optimized.
 */
export const VEHICLE_CATALOG: FleetVehicleSpec[] = [
  // --- VANS ---
  STARTER_VEHICLE,
  {
    id: 'van-cargo-pro',
    name: 'Transo 350 HD',
    brand: 'Forte Motors',
    category: 'furgao',
    implement: 'bau_seco',
    priceEur: 2400,
    capacityKg: 1150,
    slots: 4,
    imageUrl: '/vehicles/van-cargo-180.png',
    badgeText: '+Capacidade',
  },
  {
    id: 'furgao-refrigerado',
    name: 'Diario Frigo 35C',
    brand: 'Iberco',
    category: 'furgao',
    implement: 'refrigerado',
    priceEur: 2900,
    capacityKg: 900,
    slots: 4,
    imageUrl: '/vehicles/van-frigo-150.png',
    badgeText: 'Refrigerado',
  },

  // --- CAMINHÕES MÉDIOS ---
  {
    id: 'medio-bau-seco',
    name: 'Badajoz Rigid 7.5T',
    brand: 'Castilla Trucks',
    category: 'caminhao_medio',
    implement: 'bau_seco',
    priceEur: 4500,
    capacityKg: 3500,
    slots: 6,
    imageUrl: '/vehicles/medio-bau-75t.png',
    badgeText: 'Baú Seco',
  },
  {
    id: 'medio-carroceria',
    name: 'Campo Agro 9T',
    brand: 'Castilla Trucks',
    category: 'caminhao_medio',
    implement: 'carroceria',
    priceEur: 4900,
    capacityKg: 4200,
    slots: 6,
    imageUrl: '/vehicles/medio-carroceria-9t.png',
    badgeText: 'Granel / Viva',
  },
  {
    id: 'medio-refrigerado',
    name: 'PolarLine 8T Frigo',
    brand: 'SolFrío',
    category: 'caminhao_medio',
    implement: 'refrigerado',
    priceEur: 5600,
    capacityKg: 3400,
    slots: 6,
    imageUrl: '/vehicles/medio-frigo-8t.png',
    badgeText: 'Refrigerado',
  },
  {
    id: 'medio-tanque',
    name: 'Cisterna Pro 10T',
    brand: 'PetroTrans',
    category: 'caminhao_medio',
    implement: 'tanque',
    priceEur: 6400,
    capacityKg: 4500,
    slots: 6,
    imageUrl: '/vehicles/medio-tanque-10t.png',
    badgeText: 'Perigosos',
  },

  // --- CARRETAS PESADAS ---
  {
    id: 'carreta-bau-seco',
    name: 'Hispânia Titan 480',
    brand: 'Hispânia Heavy',
    category: 'carreta',
    implement: 'bau_seco',
    priceEur: 11500,
    capacityKg: 12000,
    slots: 8,
    imageUrl: '/vehicles/carreta-titan-480.png',
    badgeText: 'Baú Pesado',
  },
  {
    id: 'carreta-carroceria',
    name: 'Sierra Granel 520',
    brand: 'Hispânia Heavy',
    category: 'carreta',
    implement: 'carroceria',
    priceEur: 12200,
    capacityKg: 13800,
    slots: 8,
    imageUrl: '/vehicles/carreta-sierra-520.png',
    badgeText: 'Granel / Viva',
  },
  {
    id: 'carreta-refrigerado',
    name: 'Ártico Express 500',
    brand: 'SolFrío',
    category: 'carreta',
    implement: 'refrigerado',
    priceEur: 13500,
    capacityKg: 11500,
    slots: 8,
    imageUrl: '/vehicles/carreta-artico-500.png',
    badgeText: 'Refrigerado',
  },
  {
    id: 'carreta-tanque',
    name: 'Valkiria Tank 540',
    brand: 'PetroTrans',
    category: 'carreta',
    implement: 'tanque',
    priceEur: 14800,
    capacityKg: 14500,
    slots: 8,
    imageUrl: '/vehicles/carreta-tanque-540.png',
    badgeText: 'Tanque',
  },
  {
    id: 'carreta-container',
    name: 'Atlântico Intermodal 600',
    brand: 'Hispânia Heavy',
    category: 'carreta',
    implement: 'container',
    priceEur: 16500,
    capacityKg: 18500,
    slots: 8,
    imageUrl: '/vehicles/carreta-container-600.png',
    badgeText: 'Container',
  },
];

export type BaseHqLevel = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;

export interface BaseHqLevelInfo {
  level: BaseHqLevel;
  name: string;
  upgradeCostEur: number;
  vanSlots: number;
  mediumSlots: number;
  heavySlots: number;
  unlockedCategories: VehicleCategory[];
  description: string;
}

export const BASE_HQ_LEVELS: Record<BaseHqLevel, BaseHqLevelInfo> = {
  1: {
    level: 1,
    name: 'Sede Nível 1 — Garagem Inicial',
    upgradeCostEur: 0,
    vanSlots: 1,
    mediumSlots: 0,
    heavySlots: 0,
    unlockedCategories: ['furgao'],
    description: '1 vaga para Van.',
  },
  2: {
    level: 2,
    name: 'Sede Nível 2 — Garagem Dupla',
    upgradeCostEur: 900,
    vanSlots: 2,
    mediumSlots: 0,
    heavySlots: 0,
    unlockedCategories: ['furgao'],
    description: '2 vagas para Vans.',
  },
  3: {
    level: 3,
    name: 'Sede Nível 3 — Pátio de Vans',
    upgradeCostEur: 1800,
    vanSlots: 3,
    mediumSlots: 0,
    heavySlots: 0,
    unlockedCategories: ['furgao'],
    description: '3 vagas para Vans (capacidade máxima de vans).',
  },
  4: {
    level: 4,
    name: 'Sede Nível 4 — Ala de Médios I',
    upgradeCostEur: 3200,
    vanSlots: 3,
    mediumSlots: 1,
    heavySlots: 0,
    unlockedCategories: ['furgao', 'caminhao_medio'],
    description: 'Desbloqueia Caminhões Médios! 3 Vans + 1 Caminhão Médio.',
  },
  5: {
    level: 5,
    name: 'Sede Nível 5 — Ala de Médios II',
    upgradeCostEur: 4800,
    vanSlots: 3,
    mediumSlots: 2,
    heavySlots: 0,
    unlockedCategories: ['furgao', 'caminhao_medio'],
    description: '3 Vans + 2 Caminhões Médios.',
  },
  6: {
    level: 6,
    name: 'Sede Nível 6 — Pátio Regional',
    upgradeCostEur: 6800,
    vanSlots: 3,
    mediumSlots: 3,
    heavySlots: 0,
    unlockedCategories: ['furgao', 'caminhao_medio'],
    description: '3 Vans + 3 Caminhões Médios.',
  },
  7: {
    level: 7,
    name: 'Sede Nível 7 — Terminal Pesado I',
    upgradeCostEur: 9500,
    vanSlots: 3,
    mediumSlots: 3,
    heavySlots: 1,
    unlockedCategories: ['furgao', 'caminhao_medio', 'carreta'],
    description: 'Desbloqueia Carretas Pesadas! 3 Vans + 3 Médios + 1 Carreta.',
  },
  8: {
    level: 8,
    name: 'Sede Nível 8 — Terminal Pesado II',
    upgradeCostEur: 13500,
    vanSlots: 3,
    mediumSlots: 3,
    heavySlots: 2,
    unlockedCategories: ['furgao', 'caminhao_medio', 'carreta'],
    description: '3 Vans + 3 Médios + 2 Carretas Pesadas.',
  },
  9: {
    level: 9,
    name: 'Sede Nível 9 — Centro Logístico Total',
    upgradeCostEur: 18500,
    vanSlots: 3,
    mediumSlots: 3,
    heavySlots: 3,
    unlockedCategories: ['furgao', 'caminhao_medio', 'carreta'],
    description: 'Sede máxima: 3 Vans + 3 Médios + 3 Carretas Pesadas.',
  },
};

export function getRequiredBaseLevelForCategory(category: VehicleCategory): BaseHqLevel {
  if (category === 'carreta') return 7;
  if (category === 'caminhao_medio') return 4;
  return 1;
}

export function getSlotLimitForCategory(level: BaseHqLevel, category: VehicleCategory): number {
  const info = BASE_HQ_LEVELS[level];
  if (category === 'furgao') return info.vanSlots;
  if (category === 'caminhao_medio') return info.mediumSlots;
  return info.heavySlots;
}

export type GarageSizeLevel = 1 | 2 | 3;
export type GarageSlotTier = 1 | 2 | 3;

export interface GarageConfig {
  id: string;
  name: string;
  district: string;
  approxX: number;
  approxZ: number;
  purchasePriceEur: number;
}

export interface GarageState {
  id: string;
  owned: boolean;
  /** 1 = Pequena (até 3 vagas), 2 = Média (até 6 vagas), 3 = Grande (até 9 vagas) */
  sizeLevel: GarageSizeLevel;
  /** Current number of parking slots unlocked in this garage (1 .. sizeLevel * 3) */
  slotsCount: number;
  /** 1 = Vans, 2 = Vans + Caminhões Médios, 3 = Vans + Médios + Carretas */
  slotTier: GarageSlotTier;
}

export const GARAGE_CONFIGS: GarageConfig[] = [
  {
    id: 'garage-norte',
    name: 'Garagem Norte N-432',
    district: 'Saída Norte • Rodovia N-432',
    approxX: -20,
    approxZ: -255,
    purchasePriceEur: 4800,
  },
  {
    id: 'garage-leste',
    name: 'Garagem Leste BA-006',
    district: 'Avenida Leste • Acesso BA-006',
    approxX: 255,
    approxZ: 35,
    purchasePriceEur: 5200,
  },
  {
    id: 'garage-sul',
    name: 'Garagem Sul Extremadura',
    district: 'Bairro Sul • Via Extremadura',
    approxX: 45,
    approxZ: 365,
    purchasePriceEur: 5500,
  },
  {
    id: 'garage-oeste',
    name: 'Garagem Oeste Olivos',
    district: 'Entrada Oeste • Estrada dos Olivais',
    approxX: -320,
    approxZ: 120,
    purchasePriceEur: 5800,
  },
  {
    id: 'garage-industrial',
    name: 'Garagem Parque Industrial',
    district: 'Polo Industrial • Nordeste',
    approxX: 295,
    approxZ: -120,
    purchasePriceEur: 6500,
  },
];

export function createInitialGaragesState(): GarageState[] {
  return GARAGE_CONFIGS.map((g) => ({
    id: g.id,
    owned: false,
    sizeLevel: 1,
    slotsCount: 1,
    slotTier: 1,
  }));
}

export function getGarageMaxSlots(sizeLevel: GarageSizeLevel): number {
  return sizeLevel * 3;
}

export function getGarageSizeLabel(sizeLevel: GarageSizeLevel): string {
  if (sizeLevel === 3) return 'Grande (até 9 vagas)';
  if (sizeLevel === 2) return 'Média (até 6 vagas)';
  return 'Pequena (até 3 vagas)';
}

export function getGarageSizeUpgradeCost(sizeLevel: GarageSizeLevel): number {
  if (sizeLevel === 1) return 6500;
  if (sizeLevel === 2) return 14000;
  return 0;
}

export function getGarageAddSlotCost(currentSlots: number): number {
  return 1800 + currentSlots * 650;
}

export function getGarageSlotTierLabel(slotTier: GarageSlotTier): string {
  if (slotTier === 3) return 'Nível 3 • Carretas, Médios e Vans';
  if (slotTier === 2) return 'Nível 2 • Caminhões Médios e Vans';
  return 'Nível 1 • Vans';
}

export function getGarageSlotTierUpgradeCost(slotTier: GarageSlotTier): number {
  if (slotTier === 1) return 8000;
  if (slotTier === 2) return 18000;
  return 0;
}

export function getTotalFleetSlotLimitForCategory(
  baseLevel: BaseHqLevel,
  garages: GarageState[],
  category: VehicleCategory,
): number {
  let total = getSlotLimitForCategory(baseLevel, category);
  const minTier: GarageSlotTier = category === 'carreta' ? 3 : category === 'caminhao_medio' ? 2 : 1;
  for (const g of garages) {
    if (g.owned && g.slotTier >= minTier) {
      total += g.slotsCount;
    }
  }
  return total;
}

export function getTotalFleetSlotLimitAll(baseLevel: BaseHqLevel, garages: GarageState[]): number {
  const base = BASE_HQ_LEVELS[baseLevel];
  let total = base.vanSlots + base.mediumSlots + base.heavySlots;
  for (const g of garages) {
    if (g.owned) total += g.slotsCount;
  }
  return total;
}

export function canCategoryBeStored(
  baseLevel: BaseHqLevel,
  garages: GarageState[],
  category: VehicleCategory,
): boolean {
  return getTotalFleetSlotLimitForCategory(baseLevel, garages, category) > 0;
}

export function getVehicleSpecById(id: string): FleetVehicleSpec {
  return VEHICLE_CATALOG.find((v) => v.id === id) ?? STARTER_VEHICLE;
}

export function canVehicleCarry(vehicle: Pick<FleetVehicleSpec, 'category' | 'implement'>, cargo: CargoCategory): boolean {
  const catInfo = VEHICLE_CATEGORIES[vehicle.category];
  if (!catInfo.allowedImplements.includes(vehicle.implement)) return false;

  const impInfo = VEHICLE_IMPLEMENTS[vehicle.implement];
  if (!impInfo.supportedCargos.includes(cargo)) return false;

  // Containers are exclusive to articulated Carretas; bulk/live/hazardous require at least Caminhão Médio
  if (cargo === 'container' && vehicle.category !== 'carreta') return false;
  if ((cargo === 'granel' || cargo === 'perigosos' || cargo === 'carga_viva') && vehicle.category === 'furgao') {
    return false;
  }
  return true;
}
