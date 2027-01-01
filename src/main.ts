import './style.css';
import { getDomRefs } from './dom';
import { startGameLoop } from './gameLoop';
import { createGameSession } from './gameSession';
import { createSceneContext } from './scene';
import { createAppState } from './state';
import { createBaseUpgradeModal } from './ui/baseUpgradeModal';
import { createCargoGuideModal } from './ui/cargoGuideModal';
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
import { SPECIAL_UNLOCK_REQUIRED_COUNT } from './world/ContractSystem';
import type { DeliveryLocation, DeliverySnapshot } from './world/DeliverySystem';
import { createDevCoordinateGrid } from './world/DevCoordinateGrid';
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
    saveCompanyProfile: (profile) => session.saveCompanyProfile(profile),
    syncOwnedFleetMeshes: () => session.syncOwnedFleetMeshes(),
    returnToMainMenu: () => session.returnToMainMenu(),
    openShopModal: (tab) => shopModal.open(tab),
    closeShopModal: () => shopModal.close(),
    openContractsModal: (tab) => contractsModal.open(tab),
    closeContractsModal: () => contractsModal.close(),
    openFleetMapModal: () => fleetMapModal.open(),
    closeFleetMapModal: () => fleetMapModal.close(),
    openDriversModal: () => driversModal.open('recruit'),
    openGarageUpgradeModal: () => garageModals.openGarageUpgradeModal(),
    openBaseUpgradeModal: () => garageModals.openGarageUpgradeModal('base-hq'),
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
    refreshEmployeesBar: hud.refreshEmployeesBar,
    refreshVehicleSubtitle: hud.refreshVehicleSubtitle,
    refreshBaseLevelUi: hud.refreshBaseLevelUi,
    syncBaseLoadCardVisibility: hud.syncBaseLoadCardVisibility,
    showLevelUpToast: hud.showLevelUpToast,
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

  const cargoGuideModal = createCargoGuideModal({ dom });

  const mainMenu = createMainMenu({
    dom,
    state,
    world,
    tutorial,
    musicPlayer,
    openCargoGuideModal: cargoGuideModal.open,
    enterGameWithProfile: session.enterGameWithProfile,
  });

  const cargoModal = createCargoModal({
    dom,
    state,
    world,
    tutorial,
    syncBaseLoadCardVisibility: hud.syncBaseLoadCardVisibility,
    syncOwnedFleetMeshes: session.syncOwnedFleetMeshes,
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
    refreshContinueButton: () => {
      mainMenu.refreshContinueButton();
      hud.refreshEmployeesBar();
    },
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
      const prevLegitCount = state.activeProfile.legitSpecialCompleted ?? 0;
      const prevMuzekaCount = state.activeProfile.muzekaSpecialCompleted ?? 0;
      const prevRubensCount = state.activeProfile.rubensSpecialCompleted ?? 0;
      const nextLegitCount =
        result.completedSpecialLocationId === 'comp-super-1' ? prevLegitCount + 1 : prevLegitCount;
      const nextMuzekaCount =
        result.completedSpecialLocationId === 'comp-padaria-muzeka'
          ? prevMuzekaCount + 1
          : prevMuzekaCount;
      const nextRubensCount =
        result.completedSpecialLocationId === 'farm-rubens' ? prevRubensCount + 1 : prevRubensCount;

      const nextSpecialItems = { ...(state.activeProfile.specialItems ?? {}) };
      if (result.bonusItemReward) {
        const { itemId, quantity } = result.bonusItemReward;
        nextSpecialItems[itemId] = (nextSpecialItems[itemId] ?? 0) + quantity;
      }

      const newCompanyLvl = world.contractSystem.getCompanyLevel();
      const shouldShowLegitIntro = newCompanyLvl >= 3 && !state.activeProfile.legitIntroShown;

      state.activeProfile = {
        ...state.activeProfile,
        companyLevel: newCompanyLvl,
        xp: world.contractSystem.getXp(),
        money: world.deliverySystem.getMoney(),
        legitSpecialCompleted: nextLegitCount,
        muzekaSpecialCompleted: nextMuzekaCount,
        rubensSpecialCompleted: nextRubensCount,
        specialItems: nextSpecialItems,
        legitIntroShown: shouldShowLegitIntro ? true : state.activeProfile.legitIntroShown,
        savedAt: new Date().toISOString(),
      };
      session.saveCompanyProfile(state.activeProfile);
      hud.refreshItemsBar();

      if (shouldShowLegitIntro && dom.charDialogModalEl) {
        if (dom.charDialogNameEl) {
          dom.charDialogNameEl.textContent = 'Legit — Dono do Supermercado do Legit';
        }
        const avatarImg = dom.charDialogModalEl.querySelector<HTMLImageElement>('img');
        if (avatarImg) avatarImg.src = '/characters/legit.png';
        if (dom.charDialogTextEl) {
          dom.charDialogTextEl.textContent =
            '“Oi! Fiquei sabendo que você trabalha com entregas em La Albuera e está crescendo rápido. Eu sou o Legit, dono do Supermercado do Legit, e preciso da sua ajuda com remessas especiais! Passe aqui pela aba Contatos — pago bem acima do normal e ainda libero Energéticos para acelerar sua operação!”';
        }
        dom.charDialogOfferBoxEl?.classList.add('hidden');
        dom.btnCharAccept?.classList.add('hidden');
        dom.charDialogModalEl.classList.remove('hidden');
      }

      if (result.bonusItemReward) {
        const { itemIcon, itemLabel, quantity, itemId } = result.bonusItemReward;
        const totalOwned = nextSpecialItems[itemId] ?? quantity;
        hud.showLevelUpToast(
          `🎁 Recompensa Extra: +${quantity}× ${itemIcon} ${itemLabel}!`,
          `Você recebeu ${quantity} ${itemLabel}${quantity > 1 ? 's' : ''} pela missão especial (total no estoque: ${totalOwned}).`,
        );
      }
      const req = SPECIAL_UNLOCK_REQUIRED_COUNT;
      if (prevLegitCount < req && nextLegitCount >= req) {
        hud.showLevelUpToast(
          '🥖 Novo Contato Liberado: Padaria do Muzeka!',
          `Você completou ${req} contratos especiais do Legit! Agora pode visitar a Padaria do Muzeka em Contatos.`,
        );
      } else if (nextLegitCount > prevLegitCount && nextLegitCount < req) {
        hud.showLevelUpToast(
          `🛒 Progresso Legit (${nextLegitCount}/${req})`,
          `Faltam ${req - nextLegitCount} contratos especiais do Legit para liberar a Padaria do Muzeka!`,
        );
      } else if (prevMuzekaCount < req && nextMuzekaCount >= req) {
        hud.showLevelUpToast(
          '🚜 Novo Contato Liberado: Fazenda do Rubens (M10)!',
          'Missão de apresentação disponível: visite a Fazenda do Rubens em Contatos para buscar um carregamento de trigo!',
        );
      } else if (nextMuzekaCount > prevMuzekaCount && nextMuzekaCount < req) {
        hud.showLevelUpToast(
          `🥖 Progresso Padaria do Muzeka (${nextMuzekaCount}/${req})`,
          `Faltam ${req - nextMuzekaCount} contratos especiais da Padaria para liberar a Fazenda do Rubens!`,
        );
      } else if (prevRubensCount < req && nextRubensCount >= req) {
        hud.showLevelUpToast(
          '🌿 Novo Contato Liberado: Viveiro Ribeira Verde dos SETS (P14)!',
          'Missão de apresentação disponível: o Rubens precisa de paisagismo — visite o Viveiro dos SETS para buscar mudas frutíferas!',
        );
      } else if (nextRubensCount > prevRubensCount && nextRubensCount < req) {
        hud.showLevelUpToast(
          `🚜 Progresso Fazenda do Rubens (${nextRubensCount}/${req})`,
          `Faltam ${req - nextRubensCount} contratos especiais do Rubens para liberar o Viveiro dos SETS!`,
        );
      }
      if (dom.contactsModalEl && !dom.contactsModalEl.classList.contains('hidden')) {
        contactsModal.render();
      }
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

  // DEV Cartesian Coordinate Grid (A1–L12) overlay toggled from DEV toolbar
  const devCoordGrid = createDevCoordinateGrid();
  sceneCtx.scene.add(devCoordGrid);
  dom.btnDevGrid?.addEventListener('click', () => {
    devCoordGrid.visible = !devCoordGrid.visible;
    dom.btnDevGrid?.classList.toggle('active', devCoordGrid.visible);
  });

  const loop = startGameLoop({
    dom,
    state,
    sceneCtx,
    world,
    tutorial,
    saveCompanyProfile: session.saveCompanyProfile,
    showLevelUpToast: hud.showLevelUpToast,
    refreshContractsAndLevelHud: hud.refreshContractsAndLevelHud,
    refreshEmployeesBar: hud.refreshEmployeesBar,
    refreshItemsBar: hud.refreshItemsBar,
    renderContractsModal: contractsModal.render,
    renderCargoModal: cargoModal.render,
    renderDriversModal: driversModal.render,
    renderShopModal: shopModal.render,
    syncOwnedFleetMeshes: session.syncOwnedFleetMeshes,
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
