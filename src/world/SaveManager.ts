import {
  createDefaultVehicleUpgrade,
  createInitialGaragesState,
  GARAGE_CONFIGS,
  STARTER_VEHICLE,
  type BaseHqLevel,
  type GarageSizeLevel,
  type GarageSlotTier,
  type GarageState,
  type VehicleUpgradeLevel,
  type VehicleUpgradeState,
} from '../types/logistics';
import type { AcceptedContract } from './ContractSystem';
import type { HiredDriver } from './DriverSystem';

export type SaveSlotId = 1 | 2 | 3;
export const SAVE_SLOT_IDS: SaveSlotId[] = [1, 2, 3];

export interface CompanyProfile {
  name: string;
  /** Name of the player's own driver profile */
  driverName?: string;
  colorHex: string;
  money: number;
  completedDeliveries: number;
  /** Count of completed special/on-site contracts for Supermercado do Legit (unlocks Padaria do Muzeka at 10) */
  legitSpecialCompleted?: number;
  /** Count of completed special/on-site contracts for Padaria do Muzeka (unlocks Fazenda do Rubens at 10) */
  muzekaSpecialCompleted?: number;
  /** Count of completed special/on-site contracts for Fazenda do Rubens (unlocks Viveiro dos SETS at 10) */
  rubensSpecialCompleted?: number;
  /** Collected special items rewarded by establishment missions (e.g. { energetico: 4 }) */
  specialItems?: Record<string, number>;
  /** True once Legit's Level 3 welcome intro dialog has been shown */
  legitIntroShown?: boolean;
  companyLevel: number;
  xp: number;
  baseLevel: BaseHqLevel;
  garages: GarageState[];
  ownedVehicleIds: string[];
  /** Parallel array to ownedVehicleIds: 'base-hq' or a garage ID ('garage-norte', etc.) */
  vehicleHomes: string[];
  /** Parallel array to ownedVehicleIds: per-vehicle 3x3 upgrades */
  vehicleUpgrades: VehicleUpgradeState[];
  hiredDrivers: HiredDriver[];
  acceptedContracts: AcceptedContract[];
  skillLevels: Record<string, number>;
  activeVehicleId: string | null;
  tutorialCompleted: boolean;
  savedAt: string;
}

export interface FleetColorOption {
  id: string;
  label: string;
  hex: string;
}

export const FLEET_COLORS: FleetColorOption[] = [
  { id: 'amber', label: 'Laranja', hex: '#f59e0b' },
  { id: 'blue', label: 'Azul', hex: '#2563eb' },
  { id: 'emerald', label: 'Verde', hex: '#10b981' },
  { id: 'red', label: 'Vermelho', hex: '#ef4444' },
  { id: 'violet', label: 'Roxo', hex: '#8b5cf6' },
];

const LEGACY_STORAGE_KEY = 'la-albuera-company-manager:save-v1';
const SLOT_STORAGE_PREFIX = 'la-albuera-company-manager:save-slot-';

function getSlotKey(slotId: SaveSlotId): string {
  return `${SLOT_STORAGE_PREFIX}${slotId}`;
}

function normalizeProfile(raw: unknown): CompanyProfile | null {
  try {
    const parsed = raw as Partial<CompanyProfile>;
    if (!parsed || typeof parsed.name !== 'string' || typeof parsed.colorHex !== 'string') {
      return null;
    }
    const owned = Array.isArray(parsed.ownedVehicleIds)
      ? parsed.ownedVehicleIds.filter((id): id is string => typeof id === 'string')
      : [STARTER_VEHICLE.id];
    const activeId =
      typeof parsed.activeVehicleId === 'string' && owned.includes(parsed.activeVehicleId)
        ? parsed.activeVehicleId
        : null;

    const rawLevel = parsed.baseLevel;
    const baseLevel: BaseHqLevel =
      typeof rawLevel === 'number' && rawLevel >= 1 && rawLevel <= 9
        ? (Math.floor(rawLevel) as BaseHqLevel)
        : 1;

    const rawGarages = Array.isArray(parsed.garages) ? parsed.garages : [];
    const garages: GarageState[] = GARAGE_CONFIGS.map((cfg) => {
      const found = rawGarages.find((g) => g && g.id === cfg.id);
      if (!found) {
        const rawSpecialItems =
      parsed.specialItems && typeof parsed.specialItems === 'object'
        ? (parsed.specialItems as Record<string, unknown>)
        : {};
    const specialItems: Record<string, number> = {};
    for (const [k, v] of Object.entries(rawSpecialItems)) {
      if (typeof v === 'number' && Number.isFinite(v) && v > 0) {
        specialItems[k] = Math.floor(v);
      }
    }

    return { id: cfg.id, owned: false, sizeLevel: 1, slotsCount: 1, slotTier: 1 };
      }
      const sizeLevel: GarageSizeLevel =
        found.sizeLevel === 3 ? 3 : found.sizeLevel === 2 ? 2 : 1;
      const maxSlots = sizeLevel * 3;
      const slotsCount =
        typeof found.slotsCount === 'number'
          ? Math.max(1, Math.min(maxSlots, Math.floor(found.slotsCount)))
          : 1;
      const slotTier: GarageSlotTier =
        found.slotTier === 3 ? 3 : found.slotTier === 2 ? 2 : 1;
      const rawSpecialItems =
      parsed.specialItems && typeof parsed.specialItems === 'object'
        ? (parsed.specialItems as Record<string, unknown>)
        : {};
    const specialItems: Record<string, number> = {};
    for (const [k, v] of Object.entries(rawSpecialItems)) {
      if (typeof v === 'number' && Number.isFinite(v) && v > 0) {
        specialItems[k] = Math.floor(v);
      }
    }

    return {
        id: cfg.id,
        owned: Boolean(found.owned),
        sizeLevel,
        slotsCount,
        slotTier,
      };
    });

    const rawHomes = Array.isArray(parsed.vehicleHomes) ? parsed.vehicleHomes : [];
    const vehicleHomes = owned.map((_, idx) =>
      typeof rawHomes[idx] === 'string' && rawHomes[idx].length > 0 ? rawHomes[idx] : 'base-hq',
    );

    const clampUpg = (v: unknown): VehicleUpgradeLevel => {
      if (v === 1 || v === 2 || v === 3) return v;
      return 0;
    };
    const rawUpgrades = Array.isArray(parsed.vehicleUpgrades) ? parsed.vehicleUpgrades : [];
    const vehicleUpgrades: VehicleUpgradeState[] = owned.map((_, idx) => {
      const u = rawUpgrades[idx] as Partial<VehicleUpgradeState> | undefined;
      if (!u || typeof u !== 'object') return createDefaultVehicleUpgrade();
      const rawSpecialItems =
      parsed.specialItems && typeof parsed.specialItems === 'object'
        ? (parsed.specialItems as Record<string, unknown>)
        : {};
    const specialItems: Record<string, number> = {};
    for (const [k, v] of Object.entries(rawSpecialItems)) {
      if (typeof v === 'number' && Number.isFinite(v) && v > 0) {
        specialItems[k] = Math.floor(v);
      }
    }

    return {
        speedLevel: clampUpg(u.speedLevel),
        capacityLevel: clampUpg(u.capacityLevel),
        futureLevel: clampUpg(u.futureLevel),
      };
    });

    const rawDrivers = Array.isArray(parsed.hiredDrivers) ? parsed.hiredDrivers : [];
    const hiredDrivers: HiredDriver[] = rawDrivers
      .filter((d): d is HiredDriver => Boolean(d && typeof d.id === 'string' && typeof d.name === 'string'))
      .map((d) => ({
        ...d,
        license: d.license === 'C+E' || d.license === 'C' || d.license === 'B' ? d.license : 'B',
        xp: typeof d.xp === 'number' && Number.isFinite(d.xp) ? Math.max(0, Math.floor(d.xp)) : 0,
        salaryEur:
          typeof d.salaryEur === 'number' && Number.isFinite(d.salaryEur)
            ? Math.max(10, Math.floor(d.salaryEur))
            : 12 + (d.level ?? 1) * 5,
        skills: {
          economia: d.skills?.economia ?? 0,
          pontualidade: d.skills?.pontualidade ?? 0,
          seguranca: d.skills?.seguranca ?? 0,
          longaDistancia: d.skills?.longaDistancia ?? 0,
        },
        // Reset mid-route transient state cleanly on reload so drivers resume smoothly
        status: 'idle',
        activeContractId: null,
        activeDestinationName: null,
        activeCargoLabel: null,
        activeLoads: 0,
        activeGrossRewardEur: 0,
        activeNetRewardEur: 0,
        activeTripTotalSec: 0,
        activeTripLeftSec: 0,
      }));

    const rawContracts = Array.isArray(parsed.acceptedContracts) ? parsed.acceptedContracts : [];
    const acceptedContracts: AcceptedContract[] = rawContracts
      .filter((c): c is AcceptedContract => Boolean(c && typeof c.id === 'string' && typeof c.locationId === 'string'))
      .map((c) => ({
        ...c,
        status: 'in_warehouse',
        inTransitLoads: 0,
      }));

    const rawSkills =
      parsed.skillLevels && typeof parsed.skillLevels === 'object'
        ? (parsed.skillLevels as Record<string, unknown>)
        : {};
    const skillLevels: Record<string, number> = {};
    for (const [k, v] of Object.entries(rawSkills)) {
      if (typeof v === 'number' && Number.isFinite(v) && v > 0) {
        skillLevels[k] = Math.floor(v);
      }
    }

    const rawSpecialItems =
      parsed.specialItems && typeof parsed.specialItems === 'object'
        ? (parsed.specialItems as Record<string, unknown>)
        : {};
    const specialItems: Record<string, number> = {};
    for (const [k, v] of Object.entries(rawSpecialItems)) {
      if (typeof v === 'number' && Number.isFinite(v) && v > 0) {
        specialItems[k] = Math.floor(v);
      }
    }

    return {
      name: parsed.name,
      driverName:
        typeof parsed.driverName === 'string' && parsed.driverName.trim().length > 0
          ? parsed.driverName.trim()
          : 'Motorista',
      colorHex: parsed.colorHex,
      money:
        typeof parsed.money === 'number' && Number.isFinite(parsed.money)
          ? Math.max(0, Math.round(parsed.money))
          : 0,
      completedDeliveries:
        typeof parsed.completedDeliveries === 'number' ? Math.max(0, Math.floor(parsed.completedDeliveries)) : 0,
      legitSpecialCompleted:
        typeof parsed.legitSpecialCompleted === 'number'
          ? Math.max(0, Math.floor(parsed.legitSpecialCompleted))
          : 0,
      muzekaSpecialCompleted:
        typeof parsed.muzekaSpecialCompleted === 'number'
          ? Math.max(0, Math.floor(parsed.muzekaSpecialCompleted))
          : 0,
      rubensSpecialCompleted:
        typeof parsed.rubensSpecialCompleted === 'number'
          ? Math.max(0, Math.floor(parsed.rubensSpecialCompleted))
          : 0,
      specialItems,
      legitIntroShown: parsed.legitIntroShown === true,
      companyLevel:
        typeof parsed.companyLevel === 'number' && parsed.companyLevel >= 1
          ? Math.floor(parsed.companyLevel)
          : 1,
      xp: typeof parsed.xp === 'number' && parsed.xp >= 0 ? Math.floor(parsed.xp) : 0,
      baseLevel,
      garages: garages.length > 0 ? garages : createInitialGaragesState(),
      ownedVehicleIds: owned,
      vehicleHomes,
      vehicleUpgrades,
      hiredDrivers,
      acceptedContracts,
      skillLevels,
      activeVehicleId: activeId,
      tutorialCompleted: parsed.tutorialCompleted === true,
      savedAt: typeof parsed.savedAt === 'string' ? parsed.savedAt : new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

/**
 * Automatically migrates legacy single-slot save into Slot 1 if Slot 1 is empty.
 */
function ensureLegacyMigration(): void {
  try {
    const slot1Raw = window.localStorage.getItem(getSlotKey(1));
    if (!slot1Raw) {
      const legacy = window.localStorage.getItem(LEGACY_STORAGE_KEY);
      if (legacy) {
        window.localStorage.setItem(getSlotKey(1), legacy);
      }
    }
  } catch {
    // Ignore storage errors
  }
}

export function loadSaveSlot(slotId: SaveSlotId): CompanyProfile | null {
  ensureLegacyMigration();
  try {
    const raw = window.localStorage.getItem(getSlotKey(slotId));
    if (!raw) return null;
    return normalizeProfile(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function loadAllSaveSlots(): Record<SaveSlotId, CompanyProfile | null> {
  ensureLegacyMigration();
  return {
    1: loadSaveSlot(1),
    2: loadSaveSlot(2),
    3: loadSaveSlot(3),
  };
}

export function saveToSlot(slotId: SaveSlotId, profile: CompanyProfile): void {
  try {
    const serialized = JSON.stringify(profile);
    window.localStorage.setItem(getSlotKey(slotId), serialized);
    if (slotId === 1) {
      window.localStorage.setItem(LEGACY_STORAGE_KEY, serialized);
    }
  } catch {
    // Ignore storage quota errors in private browsing
  }
}

export function deleteSaveSlot(slotId: SaveSlotId): void {
  try {
    window.localStorage.removeItem(getSlotKey(slotId));
    if (slotId === 1) {
      window.localStorage.removeItem(LEGACY_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}
