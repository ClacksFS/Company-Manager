import type { DomRefs } from './dom';
import type { SceneContext } from './scene';
import type { AppState } from './state';
import { getVehicleSpecById, type FleetVehicleSpec } from './types/logistics';
import { computeSkillBonuses } from './types/skills';
import type { CameraMode } from './world/CameraController';
import type { WorldSystems } from './world/mapLoader';
import { saveToSlot, type CompanyProfile } from './world/SaveManager';
import type { TutorialManager } from './world/TutorialManager';

export interface GameSessionDeps {
  dom: DomRefs;
  state: AppState;
  sceneCtx: SceneContext;
  world: WorldSystems;
  tutorial: TutorialManager;
  setCameraMode: (mode: CameraMode) => void;
  setSimSpeed: (mult: number) => void;
  refreshContinueButton: () => void;
  refreshContractsAndLevelHud: () => void;
  refreshVehicleSubtitle: () => void;
  refreshBaseLevelUi: () => void;
  syncBaseLoadCardVisibility: () => void;
  openShopModal: () => void;
  clearUiTimersAndPins: () => void;
}

export interface GameSessionController {
  saveCompanyProfile: (profile: CompanyProfile) => void;
  persistActiveProfile: (money: number, completedDeliveries: number) => void;
  syncOwnedFleetMeshes: () => void;
  enterGameWithProfile: (profile: CompanyProfile) => void;
  returnToMainMenu: () => void;
}

export function createGameSession(deps: GameSessionDeps): GameSessionController {
  const { dom, state, sceneCtx, world, tutorial } = deps;

  const saveCompanyProfile = (profile: CompanyProfile): void => {
    const withContracts: CompanyProfile = {
      ...profile,
      companyLevel: world.contractSystem ? world.contractSystem.getCompanyLevel() : profile.companyLevel,
      xp: world.contractSystem ? world.contractSystem.getXp() : profile.xp,
      acceptedContracts: world.contractSystem
        ? world.contractSystem.getAcceptedContracts()
        : profile.acceptedContracts ?? [],
      hiredDrivers: world.driverSystem.getHiredDrivers(),
      savedAt: new Date().toISOString(),
    };
    state.activeProfile = withContracts;
    saveToSlot(state.activeSaveSlot, withContracts);
  };

  const persistActiveProfile = (money: number, completedDeliveries: number): void => {
    // Never overwrite localStorage while still on the Main Menu before a save slot is loaded!
    if (state.inMainMenu || !state.activeProfile) return;
    if (
      state.activeProfile.money === money &&
      state.activeProfile.completedDeliveries === completedDeliveries
    ) {
      return;
    }
    state.activeProfile = {
      ...state.activeProfile,
      money,
      completedDeliveries,
      savedAt: new Date().toISOString(),
    };
    saveCompanyProfile(state.activeProfile);
    deps.refreshContinueButton();
  };

  const syncOwnedFleetMeshes = (): void => {
    if (!state.activeProfile || !world.deliverySystem) return;
    const baseSpecs: FleetVehicleSpec[] = [];
    for (let i = 0; i < state.activeProfile.ownedVehicleIds.length; i++) {
      const home = state.activeProfile.vehicleHomes[i] ?? 'base-hq';
      if (home === 'base-hq') {
        baseSpecs.push(getVehicleSpecById(state.activeProfile.ownedVehicleIds[i]));
      }
    }
    world.deliverySystem.setOwnedFleet(baseSpecs);
    world.garageSystem?.syncParkedVehicles(
      state.activeProfile.ownedVehicleIds,
      state.activeProfile.vehicleHomes,
      state.activeProfile.colorHex,
    );
  };

  const enterGameWithProfile = (profile: CompanyProfile): void => {
    state.activeProfile = profile;

    dom.hudCompanyNameEl.textContent = profile.name;
    dom.hudCompanyDotEl.style.background = profile.colorHex;
    dom.hudCompanyDotEl.style.boxShadow = `0 0 10px ${profile.colorHex}`;

    world.deliverySystem?.setCompanyIdentity(profile.name, profile.colorHex);
    world.deliverySystem?.setBaseLevel(profile.baseLevel);
    world.garageSystem?.syncStates(profile.garages, profile.colorHex, profile.name);
    world.driverSystem.setAccentColor(profile.colorHex);
    world.driverSystem.restoreDrivers(profile.hiredDrivers ?? []);
    const skillBonuses = computeSkillBonuses(profile.skillLevels ?? {});
    world.driverSystem.setSkillBonuses(skillBonuses);
    world.contractSystem?.setSkillBonuses(skillBonuses);
    world.contractSystem?.restoreState(
      profile.companyLevel,
      profile.xp,
      profile.baseLevel,
      profile.acceptedContracts ?? [],
    );
    deps.refreshContractsAndLevelHud();
    state.mustEquipFirstVehicle = !profile.activeVehicleId;
    if (profile.activeVehicleId) {
      world.deliverySystem?.setActiveVehicle(getVehicleSpecById(profile.activeVehicleId));
      world.deliverySystem?.setVehicleVisible(true);
    } else {
      world.deliverySystem?.setVehicleVisible(false);
    }
    syncOwnedFleetMeshes();
    world.deliverySystem?.restoreProgress(profile.money, profile.completedDeliveries);
    saveCompanyProfile(profile);
    deps.refreshContinueButton();
    deps.refreshVehicleSubtitle();
    deps.refreshBaseLevelUi();

    state.inMainMenu = false;
    dom.mainMenuOverlayEl.classList.add('hidden');
    dom.gameHudEl.classList.remove('hidden');

    deps.setCameraMode('overview');
    if (world.deliverySystem) {
      const [bx, bz] = world.deliverySystem.getBasePosition();
      sceneCtx.cameraController.focusOnPoint(bx, bz, 880, 1.15);
    }

    if (state.mustEquipFirstVehicle) {
      state.activeShopTab = 'furgao';
      for (const t of dom.shopTabs) {
        t.classList.toggle('active', t.dataset.shopTab === 'furgao');
      }
      deps.openShopModal();
      if (!profile.tutorialCompleted) {
        tutorial.start(profile.ownedVehicleIds.length > 0 ? 'equip_vehicle' : 'buy_vehicle');
      }
    } else {
      deps.syncBaseLoadCardVisibility();
      if (!profile.tutorialCompleted) {
        tutorial.start('tour_hud_top');
      }
    }
  };

  const returnToMainMenu = (): void => {
    if (!state.inMainMenu && state.activeProfile && world.deliverySystem) {
      saveCompanyProfile({
        ...state.activeProfile,
        money: world.deliverySystem.getMoney(),
      });
    }
    state.inMainMenu = true;
    state.devAutoPlay = false;
    state.devAutoCooldown = 0;
    dom.btnDevAuto?.classList.remove('active');
    deps.setSimSpeed(1);
    state.selectedContractId = null;
    state.pendingVisitOffer = null;
    state.hiringCandidate = null;
    state.hiringGarageId = null;
    deps.clearUiTimersAndPins();

    dom.shopModalEl.classList.add('hidden');
    dom.cargoModalEl.classList.add('hidden');
    dom.contractsModalEl.classList.add('hidden');
    dom.fleetMapModalEl?.classList.add('hidden');
    dom.garageUpgradeModalEl?.classList.add('hidden');
    dom.baseUpgradeModalEl?.classList.add('hidden');
    dom.contactsModalEl?.classList.add('hidden');
    dom.garageAssignModalEl?.classList.add('hidden');
    dom.driversModalEl?.classList.add('hidden');
    dom.charDialogModalEl?.classList.add('hidden');
    dom.levelUpToastEl.classList.add('hidden');
    dom.baseLoadCardEl.classList.add('hidden');
    dom.deliveryCardEl.classList.add('hidden');
    dom.deliveryAnimModalEl.classList.add('hidden');
    tutorial.pauseDisplay();
    dom.gameHudEl.classList.add('hidden');
    dom.cabinOverlayEl.classList.add('hidden');
    dom.mainMenuOverlayEl.classList.remove('hidden');
    dom.menuHomeViewEl.classList.remove('hidden');
    dom.menuCreateViewEl.classList.add('hidden');
    dom.menuSettingsViewEl.classList.add('hidden');
    deps.refreshContinueButton();
    deps.setCameraMode('menu');
  };

  window.addEventListener('beforeunload', () => {
    if (!state.inMainMenu && state.activeProfile && world.deliverySystem) {
      saveCompanyProfile({
        ...state.activeProfile,
        money: world.deliverySystem.getMoney(),
      });
    }
  });

  return {
    saveCompanyProfile,
    persistActiveProfile,
    syncOwnedFleetMeshes,
    enterGameWithProfile,
    returnToMainMenu,
  };
}
