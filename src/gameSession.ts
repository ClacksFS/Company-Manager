import type { DomRefs } from './dom';
import type { SceneContext } from './scene';
import type { AppState } from './state';
import { getVehicleSpecById, type FleetVehicleSpec } from './types/logistics';
import { computeSkillBonuses } from './types/skills';
import type { CameraMode } from './world/CameraController';
import type { WorldSystems } from './world/mapLoader';
import { applyOfflineProgress } from './world/OfflineProgress';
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
  refreshEmployeesBar: () => void;
  refreshVehicleSubtitle: () => void;
  refreshBaseLevelUi: () => void;
  syncBaseLoadCardVisibility: () => void;
  showLevelUpToast: (title: string, desc: string) => void;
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
    const workingDriverIndices = world.driverSystem.getWorkingVehicleIndices();
    const playerInRoute = world.deliverySystem.isRouteInProgress();
    let skippedPlayerActive = false;

    const baseSpecs: FleetVehicleSpec[] = [];
    const parkedGarageIds: string[] = [];
    const parkedGarageHomes: string[] = [];

    for (let i = 0; i < state.activeProfile.ownedVehicleIds.length; i++) {
      const vid = state.activeProfile.ownedVehicleIds[i];
      const home = state.activeProfile.vehicleHomes[i] ?? 'base-hq';
      // Hide parked 3D vehicle while a hired driver is currently out delivering with it
      if (workingDriverIndices.has(i)) continue;
      // Hide parked 3D duplicate of the player's active vehicle while the player is driving a route
      if (
        playerInRoute &&
        !skippedPlayerActive &&
        vid === state.activeProfile.activeVehicleId &&
        !world.driverSystem.isVehicleAssigned(i)
      ) {
        skippedPlayerActive = true;
        continue;
      }

      if (home === 'base-hq') {
        baseSpecs.push(getVehicleSpecById(vid));
      } else {
        parkedGarageIds.push(vid);
        parkedGarageHomes.push(home);
      }
    }
    world.deliverySystem.setOwnedFleet(baseSpecs);
    world.garageSystem?.syncParkedVehicles(
      parkedGarageIds,
      parkedGarageHomes,
      state.activeProfile.colorHex,
    );
  };

  const enterGameWithProfile = (profile: CompanyProfile): void => {
    state.activeProfile = profile;

    dom.hudCompanyNameEl.textContent = profile.name;
    dom.hudCompanyDotEl.style.background = `${profile.colorHex}33`;
    dom.hudCompanyDotEl.style.borderColor = profile.colorHex;
    dom.hudCompanyDotEl.style.boxShadow = `0 0 10px ${profile.colorHex}66`;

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
    state.followedDriverId = null;
    deps.refreshContractsAndLevelHud();
    deps.refreshEmployeesBar();
    state.mustEquipFirstVehicle = !profile.activeVehicleId;
    if (profile.activeVehicleId) {
      world.deliverySystem?.setActiveVehicle(getVehicleSpecById(profile.activeVehicleId));
      world.deliverySystem?.setVehicleVisible(true);
    } else {
      world.deliverySystem?.setVehicleVisible(false);
    }
    syncOwnedFleetMeshes();
    world.deliverySystem?.restoreProgress(profile.money, profile.completedDeliveries);

    // Process offline employee progress (isolated in src/world/OfflineProgress.ts)
    if (world.contractSystem && world.deliverySystem) {
      const offline = applyOfflineProgress(profile, world.contractSystem, world.driverSystem);
      if (offline) {
        world.deliverySystem.addMoney(offline.totalNetProfitEur);
        profile = {
          ...profile,
          money: world.deliverySystem.getMoney(),
          companyLevel: world.contractSystem.getCompanyLevel(),
          xp: world.contractSystem.getXp(),
          hiredDrivers: world.driverSystem.getHiredDrivers(),
          acceptedContracts: world.contractSystem.getAcceptedContracts(),
        };
        const mins = Math.max(1, Math.round(offline.elapsedSec / 60));
        deps.showLevelUpToast(
          `🌙 Progresso Offline (${mins} min)`,
          `Sua equipe concluiu ${offline.tripsCompleted} viagens: +€ ${offline.totalNetProfitEur.toLocaleString('pt-BR')} e +${offline.totalXpGained} XP!`,
        );
      }
    }

    saveCompanyProfile(profile);
    deps.refreshContractsAndLevelHud();
    deps.refreshEmployeesBar();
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
    state.followedDriverId = null;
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
