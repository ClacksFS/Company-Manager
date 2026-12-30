import './style.css';
import { getDomRefs } from './dom';
import { startGameLoop } from './gameLoop';
import { createGameSession } from './gameSession';
import { createSceneContext } from './scene';
import { createAppState } from './state';
import { createBaseUpgradeModal } from './ui/baseUpgradeModal';
import { createCargoModal } from './ui/cargoModal';
import { createContactsModal } from './ui/contactsModal';
import { createContractsModal } from './ui/contractsModal';
import { createDriversModal } from './ui/driversModal';
import { createFleetMapModal } from './ui/fleetMapModal';
import { createGarageModals } from './ui/garageModals';
import { createHud } from './ui/hud';
import { createMainMenu } from './ui/mainMenu';
import { createShopModal } from './ui/shopModal';
import { createSkillTreeModal } from './ui/skillTreeModal';
import { createMusicPlayer } from './utils/musicPlayer';
import type { DeliveryLocation, DeliverySnapshot } from './world/DeliverySystem';
import { loadWorld } from './world/mapLoader';
import { TutorialManager } from './world/TutorialManager';

async function bootstrap(): Promise<void> {
  const dom = getDomRefs();
  const state = createAppState();
  const sceneCtx = createSceneContext(dom);
  const musicPlayer = createMusicPlayer('/audio/bg-music.mp3');

  // Late-bound delegates resolved once all UI controllers are instantiated
  let onSnapshotDelegate: (snap: DeliverySnapshot) => void = () => {};
  let onDeliveryCompletedDelegate: (stop: DeliveryLocation) => void = () => {};
  let onVisitArrivedDelegate: (loc: DeliveryLocation) => void = () => {};
  let saveProfileDelegate = (): void => {};

  const tutorial = new TutorialManager(() => {
    if (state.activeProfile && !state.activeProfile.tutorialCompleted) {
      state.activeProfile = {
        ...state.activeProfile,
        tutorialCompleted: true,
        savedAt: new Date().toISOString(),
      };
      saveProfileDelegate();
    }
  });

  const world = await loadWorld(sceneCtx, {
    onDeliverySnapshot: (snap) => onSnapshotDelegate(snap),
    onDeliveryCompleted: (stop) => onDeliveryCompletedDelegate(stop),
    onVisitArrived: (loc) => onVisitArrivedDelegate(loc),
  });

  // Wire UI controllers with zero circular module imports
  let clearDriverPinsFn: () => void = () => {};

  const hud = createHud({
    dom,
    state,
    sceneCtx,
    world,
    tutorial,
    persistActiveProfile: (money, deliveries) => session.persistActiveProfile(money, deliveries),
    returnToMainMenu: () => session.returnToMainMenu(),
    openShopModal: (tab) => shopModal.open(tab),
    closeShopModal: () => shopModal.close(),
    openContractsModal: (tab) => contractsModal.open(tab),
    closeContractsModal: () => contractsModal.close(),
    openFleetMapModal: () => fleetMapModal.open(),
    closeFleetMapModal: () => fleetMapModal.close(),
    openDriversModal: () => driversModal.open('recruit'),
    openGarageUpgradeModal: () => garageModals.openGarageUpgradeModal(),
    openBaseUpgradeModal: () => baseUpgradeModal.open(),
    closeBaseUpgradeModal: () => baseUpgradeModal.close(),
    openContactsModal: () => contactsModal.open(),
    closeContactsModal: () => contactsModal.close(),
    openSkillTreeModal: () => skillTreeModal.open(),
    closeSkillTreeModal: () => skillTreeModal.close(),
    openCargoLoadingModal: () => cargoModal.open(),
    closeCargoModal: () => cargoModal.close(),
    closeDriversModal: () => driversModal.close(),
    closeGarageUpgradeModal: () => garageModals.closeGarageUpgradeModal(),
    closeGarageAssignModal: () => garageModals.closeGarageAssignModal(),
    onDevMoneyAdded: () => {
      world.deliverySystem?.addMoney(10000);
      if (state.activeProfile && world.deliverySystem) {
        session.saveCompanyProfile({
          ...state.activeProfile,
          money: world.deliverySystem.getMoney(),
        });
      }
      if (!dom.shopModalEl.classList.contains('hidden')) {
        shopModal.render();
      }
    },
  });

  const session = createGameSession({
    dom,
    state,
    sceneCtx,
    world,
    tutorial,
    setCameraMode: hud.setCameraMode,
    setSimSpeed: hud.setSimSpeed,
    refreshContinueButton: () => mainMenu.refreshContinueButton(),
    refreshContractsAndLevelHud: hud.refreshContractsAndLevelHud,
    refreshVehicleSubtitle: hud.refreshVehicleSubtitle,
    refreshBaseLevelUi: hud.refreshBaseLevelUi,
    syncBaseLoadCardVisibility: hud.syncBaseLoadCardVisibility,
    openShopModal: () => shopModal.open(),
    clearUiTimersAndPins: () => {
      hud.clearTimers();
      contractsModal.clearTimers();
      shopModal.clearTimers();
      driversModal.clearTimers();
      clearDriverPinsFn();
    },
  });

  saveProfileDelegate = () => {
    if (state.activeProfile) session.saveCompanyProfile(state.activeProfile);
  };

  const mainMenu = createMainMenu({
    dom,
    state,
    world,
    tutorial,
    musicPlayer,
    enterGameWithProfile: session.enterGameWithProfile,
  });

  const cargoModal = createCargoModal({
    dom,
    state,
    world,
    tutorial,
    syncBaseLoadCardVisibility: hud.syncBaseLoadCardVisibility,
    refreshContractsAndLevelHud: hud.refreshContractsAndLevelHud,
    setCameraMode: hud.setCameraMode,
    openContractsOffers: () => contractsModal.open('offers'),
  });

  const contractsModal = createContractsModal({
    dom,
    state,
    world,
    tutorial,
    saveCompanyProfile: session.saveCompanyProfile,
    refreshContractsAndLevelHud: hud.refreshContractsAndLevelHud,
    refreshScheduledTaskUi: hud.refreshScheduledTaskUi,
    syncBaseLoadCardVisibility: hud.syncBaseLoadCardVisibility,
    showLevelUpToast: hud.showLevelUpToast,
    setCameraMode: hud.setCameraMode,
    openCargoLoadingModal: (contractId) => cargoModal.open(contractId),
  });

  const contactsModal = createContactsModal({
    dom,
    state,
    sceneCtx,
    world,
    syncBaseLoadCardVisibility: hud.syncBaseLoadCardVisibility,
    refreshScheduledTaskUi: hud.refreshScheduledTaskUi,
    showLevelUpToast: hud.showLevelUpToast,
    setCameraMode: hud.setCameraMode,
  });

  const skillTreeModal = createSkillTreeModal({
    dom,
    state,
    world,
    saveCompanyProfile: session.saveCompanyProfile,
    refreshContractsAndLevelHud: hud.refreshContractsAndLevelHud,
    refreshSkillPointsHud: hud.refreshSkillPointsHud,
    syncBaseLoadCardVisibility: hud.syncBaseLoadCardVisibility,
    showLevelUpToast: hud.showLevelUpToast,
  });

  const baseUpgradeModal = createBaseUpgradeModal({
    dom,
    state,
    sceneCtx,
    world,
    saveCompanyProfile: session.saveCompanyProfile,
    refreshBaseLevelUi: hud.refreshBaseLevelUi,
    refreshContractsAndLevelHud: hud.refreshContractsAndLevelHud,
    refreshContinueButton: mainMenu.refreshContinueButton,
    syncBaseLoadCardVisibility: hud.syncBaseLoadCardVisibility,
    openGarageManagerModal: (garageId) => garageModals.openGarageUpgradeModal(garageId),
    setCameraMode: hud.setCameraMode,
  });

  const fleetMapModal = createFleetMapModal({
    dom,
    state,
    sceneCtx,
    world,
    syncBaseLoadCardVisibility: hud.syncBaseLoadCardVisibility,
    setCameraMode: hud.setCameraMode,
    openShopBaseTab: () => baseUpgradeModal.open(),
    openGarageUpgradeModal: (garageId) => garageModals.openGarageUpgradeModal(garageId),
  });

  const garageModals = createGarageModals({
    dom,
    state,
    sceneCtx,
    world,
    tutorial,
    saveCompanyProfile: session.saveCompanyProfile,
    syncOwnedFleetMeshes: session.syncOwnedFleetMeshes,
    refreshContinueButton: mainMenu.refreshContinueButton,
    syncBaseLoadCardVisibility: hud.syncBaseLoadCardVisibility,
    renderShopModal: () => shopModal.render(),
    openShopModal: (tab) => (tab === 'base' ? baseUpgradeModal.open() : shopModal.open(tab)),
    openDriversModal: () => driversModal.open('recruit'),
    openFleetMapModal: fleetMapModal.open,
    closeFleetMapModal: fleetMapModal.close,
    setCameraMode: hud.setCameraMode,
  });

  const shopModal = createShopModal({
    dom,
    state,
    world,
    tutorial,
    saveCompanyProfile: session.saveCompanyProfile,
    syncOwnedFleetMeshes: session.syncOwnedFleetMeshes,
    refreshBaseLevelUi: hud.refreshBaseLevelUi,
    refreshContractsAndLevelHud: hud.refreshContractsAndLevelHud,
    refreshVehicleSubtitle: hud.refreshVehicleSubtitle,
    refreshContinueButton: mainMenu.refreshContinueButton,
    syncBaseLoadCardVisibility: hud.syncBaseLoadCardVisibility,
    openGarageAssignModal: garageModals.openGarageAssignModal,
    completeVehiclePurchaseAt: garageModals.completeVehiclePurchaseAt,
    openCargoLoadingModal: () => cargoModal.open(),
  });

  const driversModal = createDriversModal({
    dom,
    state,
    world,
    saveCompanyProfile: session.saveCompanyProfile,
    refreshContinueButton: mainMenu.refreshContinueButton,
    showLevelUpToast: hud.showLevelUpToast,
    syncBaseLoadCardVisibility: hud.syncBaseLoadCardVisibility,
    openFleetMapModal: fleetMapModal.open,
    closeFleetMapModal: fleetMapModal.close,
  });

  // Bind delivery callbacks now that all UI controllers exist
  onSnapshotDelegate = hud.updateDeliveryUi;
  onVisitArrivedDelegate = contractsModal.handleVisitArrived;
  onDeliveryCompletedDelegate = (deliveredStop) => {
    if (!world.contractSystem || !world.deliverySystem) return;
    const result = world.contractSystem.recordDeliveryCompleted(deliveredStop.id);
    if (result.rewardBonusEur > 0) {
      world.deliverySystem.addMoney(result.rewardBonusEur);
    }
    if (state.activeProfile) {
      state.activeProfile = {
        ...state.activeProfile,
        companyLevel: world.contractSystem.getCompanyLevel(),
        xp: world.contractSystem.getXp(),
        money: world.deliverySystem.getMoney(),
        savedAt: new Date().toISOString(),
      };
      session.saveCompanyProfile(state.activeProfile);
    }
    hud.refreshContractsAndLevelHud();
    if (!dom.contractsModalEl.classList.contains('hidden')) {
      contractsModal.render();
    }
    if (result.leveledUp) {
      const unlockedMsg =
        result.newlyUnlockedNames.length > 0
          ? `Novos clientes conheceram sua empresa: ${result.newlyUnlockedNames.join(', ')}!`
          : `Bônus permanente de pagamento e XP aumentado (+€ ${result.rewardBonusEur})!`;
      hud.showLevelUpToast(`Nível ${result.newLevel} alcançado!`, unlockedMsg);
    } else if (result.tripCompleted && !result.contractCompleted && result.remainingLoads > 0) {
      hud.showLevelUpToast(
        `Viagem concluída (${result.deliveredLoads}/${result.totalLoads} cargas entregues)`,
        `Volte à Sede para carregar as ${result.remainingLoads} cargas restantes de ${result.locationName}!`,
      );
    }
  };

  hud.refreshVehicleSubtitle();
  mainMenu.refreshContinueButton();
  hud.setCameraMode('menu');

  const loop = startGameLoop({
    dom,
    state,
    sceneCtx,
    world,
    tutorial,
    saveCompanyProfile: session.saveCompanyProfile,
    showLevelUpToast: hud.showLevelUpToast,
    refreshContractsAndLevelHud: hud.refreshContractsAndLevelHud,
    renderContractsModal: contractsModal.render,
    renderDriversModal: driversModal.render,
    updateFleetMapLiveMarkers: fleetMapModal.updateLiveMarkers,
    launchContractTrip: cargoModal.launchContractTrip,
  });
  clearDriverPinsFn = loop.clearDriverPins;
}

bootstrap().catch((err) => {
  console.error(err);
  const banner = document.createElement('div');
  banner.style.cssText =
    'position:fixed;inset:auto 20px 20px 20px;z-index:9999;padding:14px 18px;border-radius:12px;background:#7f1d1d;color:#fecaca;font-family:system-ui,sans-serif;font-size:14px;border:1px solid #ef4444;';
  banner.textContent = `Erro ao carregar La Albuera: ${err instanceof Error ? err.message : String(err)}`;
  document.body.appendChild(banner);
});
