import type { DomRefs } from '../dom';
import type { SceneContext } from '../scene';
import { SPEED_OPTIONS, type AppState } from '../state';
import { VEHICLE_IMPLEMENTS } from '../types/logistics';
import type { CameraMode } from '../world/CameraController';
import type { DeliverySnapshot } from '../world/DeliverySystem';
import type { WorldSystems } from '../world/mapLoader';
import type { TutorialManager } from '../world/TutorialManager';

export interface HudDeps {
  dom: DomRefs;
  state: AppState;
  sceneCtx: SceneContext;
  world: WorldSystems;
  tutorial: TutorialManager;
  persistActiveProfile: (money: number, completedDeliveries: number) => void;
  returnToMainMenu: () => void;
  openShopModal: () => void;
  closeShopModal: () => void;
  openContractsModal: () => void;
  closeContractsModal: () => void;
  openFleetMapModal: () => void;
  closeFleetMapModal: () => void;
  openCargoLoadingModal: () => void;
  closeCargoModal: () => void;
  closeDriversModal: () => void;
  closeGarageUpgradeModal: () => void;
  closeGarageAssignModal: () => void;
  onDevMoneyAdded: () => void;
}

export interface HudController {
  setCameraMode: (mode: CameraMode) => void;
  setSimSpeed: (mult: number) => void;
  syncBaseLoadCardVisibility: () => void;
  refreshVehicleSubtitle: () => void;
  refreshBaseLevelUi: () => void;
  refreshContractsAndLevelHud: () => void;
  showLevelUpToast: (title: string, desc: string) => void;
  updateDeliveryUi: (snap: DeliverySnapshot) => void;
  clearTimers: () => void;
}

export function createHud(deps: HudDeps): HudController {
  const { dom, state, sceneCtx, world, tutorial } = deps;

  let levelUpToastTimer: number | null = null;

  const clearTimers = (): void => {
    if (levelUpToastTimer !== null) {
      window.clearTimeout(levelUpToastTimer);
      levelUpToastTimer = null;
    }
  };

  const setCameraMode = (mode: CameraMode): void => {
    sceneCtx.cameraController.setMode(mode);
    world.deliverySystem?.setInteriorMode(mode === 'interior');
    dom.cabinOverlayEl.classList.toggle('hidden', mode !== 'interior');
    dom.controlsFooterEl?.classList.toggle('hidden', mode === 'interior');
    for (const btn of dom.camButtons) {
      btn.classList.toggle('active', btn.dataset.cam === mode);
    }
  };

  const setSimSpeed = (mult: number): void => {
    state.simSpeed = mult;
    for (const btn of dom.speedButtons) {
      btn.classList.toggle('active', Number(btn.dataset.speed) === mult);
    }
  };

  const syncBaseLoadCardVisibility = (): void => {
    const modalOpen =
      !dom.cargoModalEl.classList.contains('hidden') ||
      !dom.shopModalEl.classList.contains('hidden') ||
      !dom.contractsModalEl.classList.contains('hidden') ||
      Boolean(dom.fleetMapModalEl && !dom.fleetMapModalEl.classList.contains('hidden')) ||
      Boolean(dom.garageUpgradeModalEl && !dom.garageUpgradeModalEl.classList.contains('hidden')) ||
      Boolean(dom.driversModalEl && !dom.driversModalEl.classList.contains('hidden'));
    const shouldShow =
      !state.inMainMenu && !state.mustEquipFirstVehicle && state.isWaitingLoadAtBase && !modalOpen;
    dom.baseLoadCardEl.classList.toggle('hidden', !shouldShow);
  };

  const showLevelUpToast = (title: string, desc: string): void => {
    dom.levelUpTitleEl.textContent = title;
    dom.levelUpDescEl.textContent = desc;
    dom.levelUpToastEl.classList.remove('hidden');
    if (levelUpToastTimer !== null) window.clearTimeout(levelUpToastTimer);
    levelUpToastTimer = window.setTimeout(() => {
      dom.levelUpToastEl.classList.add('hidden');
    }, 5200);
  };

  const refreshVehicleSubtitle = (): void => {
    const vehicleSubtitleEl = document.getElementById('hud-vehicle-subtitle');
    if (vehicleSubtitleEl && world.deliverySystem) {
      if (!state.activeProfile?.activeVehicleId) {
        vehicleSubtitleEl.textContent = 'La Albuera • Nenhum veículo equipado';
        return;
      }
      const v = world.deliverySystem.getActiveVehicle();
      vehicleSubtitleEl.textContent = `La Albuera • ${v.name} (${VEHICLE_IMPLEMENTS[v.implement].label})`;
    }
  };

  const refreshBaseLevelUi = (): void => {
    const lvl = state.activeProfile?.baseLevel ?? 1;
    dom.btnOpenBaseUpgrade.textContent = `🏢 Nv. ${lvl}`;
    dom.tabShopBaseEl.textContent = `🏢 Sede (Nv. ${lvl}/9)`;
  };

  const refreshContractsAndLevelHud = (): void => {
    if (!world.contractSystem) return;
    const lvl = world.contractSystem.getCompanyLevel();
    const xp = world.contractSystem.getXp();
    const xpNeed = world.contractSystem.getXpToNextLevel();
    const pct = Math.min(100, Math.round((xp / Math.max(1, xpNeed)) * 100));
    const unlocked = world.contractSystem.getUnlockedCount();
    dom.hudLevelLabelEl.textContent = `⭐ Nv. ${lvl}`;
    dom.hudXpTextEl.textContent = `${xp}/${xpNeed} XP`;
    dom.hudXpFillEl.style.width = `${pct}%`;
    const levelBox = document.getElementById('hud-level-box');
    if (levelBox) {
      levelBox.title = `Nível ${lvl} (${xp}/${xpNeed} XP) • ${unlocked.unlocked}/${unlocked.total} clientes em La Albuera conhecem sua empresa`;
    }

    const offersCount = world.contractSystem.getOffers().length;
    const wh = world.contractSystem.getWarehouseStats();
    dom.btnOpenContracts.textContent = `📋 Contratos (${offersCount}${wh.used > 0 ? ` • ${wh.used}` : ''})`;
    dom.tabContractsOffersEl.textContent = `📥 Ofertas (${offersCount})`;
    dom.tabContractsWarehouseEl.textContent = `📦 Armazém da Sede (${wh.used}/${wh.capacity})`;
    dom.contractsWarehousePillEl.textContent = `📦 Armazém: ${wh.used}/${wh.capacity}`;
  };

  const updateDeliveryUi = (snap: DeliverySnapshot): void => {
    dom.walletMoneyEl.textContent = `€ ${snap.money}`;
    dom.walletDeliveriesEl.textContent =
      snap.completedDeliveries === 1 ? '1 entrega' : `${snap.completedDeliveries} entregas`;

    deps.persistActiveProfile(snap.money, snap.completedDeliveries);

    if (
      snap.completedDeliveries >= 1 &&
      tutorial.isActive() &&
      tutorial.getStep() === 'deliver_first' &&
      snap.state === 'driving'
    ) {
      tutorial.setStep('completed');
    }

    dom.cabinGpsTargetEl.textContent = snap.currentTarget.name;
    dom.cabinGpsDistEl.textContent =
      snap.state === 'driving'
        ? `${snap.remainingMeters} m restantes`
        : snap.state === 'waiting_load_at_base'
          ? 'Na Sede — carregue a van'
          : 'Chegou ao destino!';

    if (snap.state === 'waiting_load_at_base') {
      state.isWaitingLoadAtBase = true;
      const vehicle = world.deliverySystem?.getActiveVehicle();
      const loadLabel =
        vehicle?.category === 'carreta'
          ? '📦 Carregar Carreta'
          : vehicle?.category === 'caminhao_medio'
            ? '📦 Carregar Caminhão'
            : '📦 Carregar Van';
      if (vehicle) {
        dom.baseLoadTitleEl.textContent = vehicle.name;
        dom.baseLoadCapEl.textContent = `${vehicle.slots} cargas • ${vehicle.capacityKg.toLocaleString('pt-BR')} kg`;
      }
      const readyContracts = world.contractSystem
        ? world.contractSystem
            .getAcceptedContracts()
            .filter((c) => c.status === 'in_warehouse' && c.remainingLoads > 0).length
        : 0;
      const baseLoadSubEl = document.getElementById('base-load-subtitle');
      if (baseLoadSubEl) {
        baseLoadSubEl.textContent =
          readyContracts > 0
            ? `${readyContracts} ${readyContracts === 1 ? 'contrato aceito' : 'contratos aceitos'} no Armazém da Sede. Clique para carregar na doca.`
            : 'Armazém vazio — aceite um contrato em 📋 Contratos para poder carregar o veículo.';
      }
      dom.btnOpenCargoLoad.textContent = loadLabel;
      dom.routeStatusEl.textContent = state.mustEquipFirstVehicle
        ? '🏪 Compre e equipe seu primeiro veículo para começar'
        : `🏢 Estacionado na Sede (Vaga #01) — pronto para carregar`;
      dom.deliveryCardEl.classList.add('hidden');
      dom.deliveryAnimModalEl.classList.add('hidden');
      syncBaseLoadCardVisibility();
    } else if (snap.state === 'driving') {
      state.isWaitingLoadAtBase = false;
      syncBaseLoadCardVisibility();
      const stopLabel =
        snap.currentTarget.kind === 'base'
          ? 'Retornando à Sede'
          : `Destino ${snap.stopIndex + 1}/${snap.totalStops}: ${snap.currentTarget.name}`;
      dom.routeStatusEl.textContent = `🚐 ${stopLabel} • ${snap.remainingMeters} m`;
      dom.deliveryCardEl.classList.add('hidden');
      dom.deliveryAnimModalEl.classList.add('hidden');
    } else if (snap.state === 'arrived_delivery') {
      state.isWaitingLoadAtBase = false;
      syncBaseLoadCardVisibility();
      dom.deliveryAnimModalEl.classList.add('hidden');
      const kind = snap.currentTarget.kind;
      const isHouse = kind === 'house';
      const isFarm = kind === 'farm';
      const inCharDialog = dom.charDialogModalEl
        ? !dom.charDialogModalEl.classList.contains('hidden')
        : false;
      dom.routeStatusEl.textContent = inCharDialog
        ? `🛒 Visitando ${snap.currentTarget.name}`
        : `📍 Parado em ${snap.currentTarget.name} — aguardando entrega`;
      if (!state.inMainMenu && !inCharDialog) dom.deliveryCardEl.classList.remove('hidden');
      dom.deliveryBadgeEl.textContent = isHouse ? 'RESIDÊNCIA' : isFarm ? 'FAZENDA' : 'EMPRESA';
      dom.deliveryBadgeEl.classList.toggle('company', kind === 'company');
      dom.deliveryBadgeEl.classList.toggle('farm', isFarm);
      dom.deliveryRewardEl.textContent = `+€ ${snap.currentTarget.reward}`;
      dom.deliveryTitleEl.textContent = snap.currentTarget.name;
      dom.deliverySubtitleEl.textContent = isHouse
        ? 'Você estacionou na frente da casa. Bata na porta para entregar a carga.'
        : isFarm
          ? 'Você chegou à fazenda rural. Descarregue o lote agrícola com o responsável.'
          : 'Você encostou na doca da empresa. Assine o documento para liberar a carga.';
      dom.deliveryProgressWrapEl.classList.add('hidden');
      dom.deliveryProgressBarEl.style.width = '0%';
      dom.deliveryActionBtn.disabled = false;
      dom.deliveryActionBtn.textContent = isHouse
        ? '🚪 Bater na porta'
        : isFarm
          ? '🚜 Entregar na Fazenda'
          : '✍️ Assinar documento';

      if (!state.inMainMenu && tutorial.isActive() && tutorial.getStep() === 'start_route') {
        tutorial.setStep('deliver_first');
      }
    } else if (snap.state === 'delivering') {
      state.isWaitingLoadAtBase = false;
      syncBaseLoadCardVisibility();
      dom.deliveryCardEl.classList.add('hidden');
      if (tutorial.isActive() && tutorial.getStep() === 'deliver_first') {
        tutorial.pauseDisplay();
      }

      const activeCargo = world.deliverySystem?.getActiveCargoOption();
      const isLetterAnim =
        snap.currentTarget.kind === 'company' || activeCargo?.animationKind === 'letter';

      dom.routeStatusEl.textContent = isLetterAnim
        ? `✉️ Entregando carta/documento em ${snap.currentTarget.name}...`
        : `📦 Entregando encomenda em ${snap.currentTarget.name}...`;

      if (!state.inMainMenu) {
        dom.deliveryAnimModalEl.classList.remove('hidden');
        dom.animKickerEl.textContent = isLetterAnim
          ? 'ENTREGA DE CARTA / DOCUMENTO'
          : 'ENTREGA DE ENCOMENDA';
        dom.animTitleEl.textContent = snap.currentTarget.name;
        dom.animItemParcelEl.classList.toggle('hidden', isLetterAnim);
        dom.animItemLetterEl.classList.toggle('hidden', !isLetterAnim);
        dom.animRewardPopEl.textContent = `+€ ${snap.currentTarget.reward}`;
        dom.animProgressBarEl.style.width = `${Math.round(snap.deliveryProgress * 100)}%`;
        dom.animCaptionEl.textContent = isLetterAnim
          ? 'Entregando carta e coletando assinatura na recepção...'
          : 'O morador abriu a porta — entregando a caixa em mãos!';
        const uniformColor = state.activeProfile?.colorHex ?? '#f59e0b';
        dom.animDriverCapEl.style.background = uniformColor;
        dom.animDriverTorsoEl.style.background = uniformColor;
      }
    }
  };

  // Wire HUD & DEV buttons
  dom.btnOpenMenu.addEventListener('click', deps.returnToMainMenu);
  dom.btnOpenShop.addEventListener('click', deps.openShopModal);
  dom.btnOpenContracts.addEventListener('click', deps.openContractsModal);
  dom.btnOpenFleetMap?.addEventListener('click', deps.openFleetMapModal);
  dom.btnOpenCargoLoad.addEventListener('click', deps.openCargoLoadingModal);

  dom.btnOpenBaseUpgrade.addEventListener('click', () => {
    state.activeShopTab = 'base';
    for (const t of dom.shopTabs) {
      t.classList.toggle('active', t.dataset.shopTab === 'base');
    }
    deps.openShopModal();
  });

  dom.btnDevMoney.addEventListener('click', deps.onDevMoneyAdded);

  dom.btnDevAuto?.addEventListener('click', () => {
    state.devAutoPlay = !state.devAutoPlay;
    dom.btnDevAuto?.classList.toggle('active', state.devAutoPlay);
    state.devAutoCooldown = 0;
  });

  dom.btnDevFps?.addEventListener('click', () => {
    state.showFpsCounter = !state.showFpsCounter;
    dom.btnDevFps?.classList.toggle('active', state.showFpsCounter);
    dom.fpsCounterEl?.classList.toggle('hidden', !state.showFpsCounter);
  });

  for (const btn of dom.speedButtons) {
    btn.addEventListener('click', () => {
      const mult = Number(btn.dataset.speed);
      if (mult > 0) setSimSpeed(mult);
    });
  }

  for (const btn of dom.camButtons) {
    btn.addEventListener('click', () => {
      const mode = btn.dataset.cam as CameraMode;
      if (mode) setCameraMode(mode);
    });
  }

  dom.deliveryActionBtn.addEventListener('click', () => {
    world.deliverySystem?.triggerDeliveryAction();
  });

  // Keyboard shortcuts (ignored while typing inside inputs or in main menu)
  window.addEventListener('keydown', (e) => {
    if (document.activeElement instanceof HTMLInputElement) return;
    if (state.inMainMenu) return;

    const key = e.key.toLowerCase();
    if (key === 'escape') {
      if (dom.garageAssignModalEl && !dom.garageAssignModalEl.classList.contains('hidden')) {
        deps.closeGarageAssignModal();
      } else if (dom.driversModalEl && !dom.driversModalEl.classList.contains('hidden')) {
        deps.closeDriversModal();
      } else if (dom.garageUpgradeModalEl && !dom.garageUpgradeModalEl.classList.contains('hidden')) {
        deps.closeGarageUpgradeModal();
      } else if (!dom.shopModalEl.classList.contains('hidden')) {
        deps.closeShopModal();
      } else if (dom.fleetMapModalEl && !dom.fleetMapModalEl.classList.contains('hidden')) {
        deps.closeFleetMapModal();
      } else if (!dom.contractsModalEl.classList.contains('hidden')) {
        deps.closeContractsModal();
      } else if (!dom.cargoModalEl.classList.contains('hidden')) {
        deps.closeCargoModal();
      }
    } else if (key === 'm') {
      if (dom.fleetMapModalEl?.classList.contains('hidden')) deps.openFleetMapModal();
      else deps.closeFleetMapModal();
    } else if (key === 't') {
      if (dom.contractsModalEl.classList.contains('hidden')) deps.openContractsModal();
      else deps.closeContractsModal();
    } else if (key === 'l') {
      if (dom.shopModalEl.classList.contains('hidden')) deps.openShopModal();
      else deps.closeShopModal();
    } else if (key === 'g' && world.gridHelper) {
      world.gridHelper.visible = !world.gridHelper.visible;
      dom.settingGridToggle.checked = world.gridHelper.visible;
    } else if (key === '1') {
      setCameraMode('overview');
    } else if (key === '2') {
      setCameraMode('chase');
    } else if (key === '3') {
      setCameraMode('interior');
    } else if (key === 'c') {
      const order: CameraMode[] = ['overview', 'chase', 'interior'];
      const next = order[(order.indexOf(sceneCtx.cameraController.getMode()) + 1) % order.length];
      setCameraMode(next);
    } else if (key === ']' || key === '+' || key === '=') {
      const idx = SPEED_OPTIONS.indexOf(state.simSpeed as (typeof SPEED_OPTIONS)[number]);
      if (idx >= 0 && idx < SPEED_OPTIONS.length - 1) setSimSpeed(SPEED_OPTIONS[idx + 1]);
    } else if (key === '[' || key === '-') {
      const idx = SPEED_OPTIONS.indexOf(state.simSpeed as (typeof SPEED_OPTIONS)[number]);
      if (idx > 0) setSimSpeed(SPEED_OPTIONS[idx - 1]);
    }
  });

  return {
    setCameraMode,
    setSimSpeed,
    syncBaseLoadCardVisibility,
    refreshVehicleSubtitle,
    refreshBaseLevelUi,
    refreshContractsAndLevelHud,
    showLevelUpToast,
    updateDeliveryUi,
    clearTimers,
  };
}
