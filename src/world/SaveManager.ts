import { STARTER_VEHICLE, type BaseHqLevel } from '../types/logistics';

export interface CompanyProfile {
  name: string;
  colorHex: string;
  money: number;
  completedDeliveries: number;
  baseLevel: BaseHqLevel;
  ownedVehicleIds: string[];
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

const STORAGE_KEY = 'la-albuera-company-manager:save-v1';

export function loadCompanyProfile(): CompanyProfile | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CompanyProfile>;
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

    return {
      name: parsed.name,
      colorHex: parsed.colorHex,
      money: typeof parsed.money === 'number' ? parsed.money : 0,
      completedDeliveries:
        typeof parsed.completedDeliveries === 'number' ? parsed.completedDeliveries : 0,
      baseLevel,
      ownedVehicleIds: owned,
      activeVehicleId: activeId,
      tutorialCompleted: parsed.tutorialCompleted === true,
      savedAt: typeof parsed.savedAt === 'string' ? parsed.savedAt : new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export function saveCompanyProfile(profile: CompanyProfile): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage quota errors in private browsing
  }
}
