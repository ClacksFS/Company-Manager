import type { VehicleCategory } from './types/logistics';
import type { ContractOffer } from './world/ContractSystem';
import type { DriverCandidate } from './world/DriverSystem';
import { FLEET_COLORS, type CompanyProfile, type SaveSlotId } from './world/SaveManager';

export type ShopTab = VehicleCategory | 'owned' | 'base';
export type ContractsTab = 'offers' | 'warehouse';
export type DriversView = 'recruit' | 'pick_garage' | 'pick_vehicle' | 'team';

export const SPEED_OPTIONS = [1, 2, 5, 10, 25, 50] as const;

export interface AppState {
  inMainMenu: boolean;
  activeSaveSlot: SaveSlotId;
  activeProfile: CompanyProfile | null;
  selectedFleetColor: string;
  selectedContractId: string | null;
  activeShopTab: ShopTab;
  activeContractsTab: ContractsTab;
  mustEquipFirstVehicle: boolean;
  isWaitingLoadAtBase: boolean;
  pendingVisitOffer: ContractOffer | null;
  focusedUpgradeGarageId: string | null;
  selectedFleetPointId: string | null;
  driversView: DriversView;
  hiringCandidate: DriverCandidate | null;
  hiringGarageId: string | null;
  followedDriverId: string | null;
  simSpeed: number;
  activeBoostItemId: string | null;
  activeBoostLabel: string | null;
  activeBoostMult: number;
  activeBoostTimeLeftSec: number;
  devAutoPlay: boolean;
  devAutoCooldown: number;
  showFpsCounter: boolean;
}

export function createAppState(): AppState {
  return {
    inMainMenu: true,
    activeSaveSlot: 1,
    activeProfile: null,
    selectedFleetColor: FLEET_COLORS[0].hex,
    selectedContractId: null,
    activeShopTab: 'furgao',
    activeContractsTab: 'offers',
    mustEquipFirstVehicle: false,
    isWaitingLoadAtBase: true,
    pendingVisitOffer: null,
    focusedUpgradeGarageId: null,
    selectedFleetPointId: 'base-hq',
    driversView: 'recruit',
    hiringCandidate: null,
    hiringGarageId: null,
    followedDriverId: null,
    simSpeed: 1,
    activeBoostItemId: null,
    activeBoostLabel: null,
    activeBoostMult: 1,
    activeBoostTimeLeftSec: 0,
    devAutoPlay: false,
    devAutoCooldown: 0,
    showFpsCounter: true,
  };
}
