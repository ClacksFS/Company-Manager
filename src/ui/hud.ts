import type { DomRefs } from '../dom';
import type { SceneContext } from '../scene';
import { SPEED_OPTIONS, type AppState, type ContractsTab, type ShopTab } from '../state';
import { getAvailableSkillPoints } from '../types/skills';
import { buildVehicleSilhouetteSvg } from '../utils/vehicleSilhouette';
import type { CameraMode } from '../world/CameraController';
import { SPECIAL_ITEMS_LIST } from '../world/ContractSystem';
import type { DeliverySnapshot } from '../world/DeliverySystem';
import type { WorldSystems } from '../world/mapLoader';
import type { CompanyProfile } from '../world/SaveManager';
import type { TutorialManager } from '../world/TutorialManager';

export interface HudDeps {
  dom: DomRefs;
  state: AppState;
  sceneCtx: SceneContext;
  world: WorldSystems;
  tutorial: TutorialManager;
  persistActiveProfile: (money: number, completedDeliveries: number) => void;
  saveCompanyProfile: (profile: CompanyProfile) => void;
  syncOwnedFleetMeshes: () => void;
  returnToMainMenu: () => void;
  openShopModal: (tab?: ShopTab) => void;
  closeShopModal: () => void;
  openContractsModal: (tab?: ContractsTab) => void;
  closeContractsModal: () => void;
  openFleetMapModal: () => void;
  closeFleetMapModal: () => void;
  openDriversModal: () => void;
  openGarageUpgradeModal: () => void;
  openBaseUpgradeModal: () => void;
  closeBaseUpgradeModal: () => void;
  openContactsModal: () => void;
  closeContactsModal: () => void;
  openSkillTreeModal: () => void;
  closeSkillTreeModal: () => void;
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
  refreshSkillPointsHud: () => void;
  refreshScheduledTaskUi: () => void;
  refreshEmployeesBar: () => void;
  refreshItemsBar: () => void;
  showLevelUpToast: (title: string, desc: string) => void;
  updateDeliveryUi: (snap: DeliverySnapshot) => void;
  clearTimers: () => void;
}

export function createHud(deps: HudDeps): HudController {
  const { dom, state, sceneCtx, world, tutorial } = deps;

  let levelUpToastTimer: number | null = null;
  const hudLevelBoxEl = document.getElementById('hud-level-box');
  let lastContractsHudKey = '';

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
    dom.hudBottomDockEl?.classList.toggle('hidden', mode === 'interior');
    dom.hudTaskPanelEl?.classList.toggle('hidden', mode === 'interior');
    dom.hudEmployeesPanelEl?.classList.toggle('hidden', mode === 'interior');
    dom.hudItemsPanelEl?.classList.toggle('hidden', mode === 'interior');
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
      !dom.deliveryCardEl.classList.contains('hidden') ||
      !dom.deliveryAnimModalEl.classList.contains('hidden') ||
      Boolean(dom.fleetMapModalEl && !dom.fleetMapModalEl.classList.contains('hidden')) ||
      Boolean(dom.garageUpgradeModalEl && !dom.garageUpgradeModalEl.classList.contains('hidden')) ||
      Boolean(dom.baseUpgradeModalEl && !dom.baseUpgradeModalEl.classList.contains('hidden')) ||
      Boolean(dom.contactsModalEl && !dom.contactsModalEl.classList.contains('hidden')) ||
      Boolean(dom.skillTreeModalEl && !dom.skillTreeModalEl.classList.contains('hidden')) ||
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
        vehicleSubtitleEl.textContent = 'Nenhum veículo equipado';
        return;
      }
      const v = world.deliverySystem.getActiveVehicle();
      const colorHex = state.activeProfile?.colorHex ?? '#f59e0b';
      vehicleSubtitleEl.innerHTML = `
        <img class="hud-veh-mini-img" src="${v.imageUrl}" alt="${v.name}" />
        <span class="hud-veh-mini-svg hidden">${buildVehicleSilhouetteSvg(v, colorHex)}</span>
        <span>${v.name}</span>
      `;
      const img = vehicleSubtitleEl.querySelector<HTMLImageElement>('.hud-veh-mini-img');
      const svgWrap = vehicleSubtitleEl.querySelector<HTMLSpanElement>('.hud-veh-mini-svg');
      const showSvg = (): void => {
        img?.classList.add('hidden');
        svgWrap?.classList.remove('hidden');
      };
      img?.addEventListener('error', showSvg);
      if (img && img.complete && img.naturalWidth === 0) showSvg();
    }
  };

  const refreshBaseLevelUi = (): void => {
    const lvl = state.activeProfile?.baseLevel ?? 1;
    if (dom.dockBaseLevelSubEl) {
      dom.dockBaseLevelSubEl.textContent = `Nível ${lvl} de 9`;
    }
    if (dom.tabShopBaseEl) {
      dom.tabShopBaseEl.textContent = `🏢 Sede (Nv. ${lvl}/9)`;
    }
  };

  const refreshSkillPointsHud = (): void => {
    if (!dom.dockSkillsSubEl) return;
    const lvl = world.contractSystem?.getCompanyLevel() ?? state.activeProfile?.companyLevel ?? 1;
    const avail = getAvailableSkillPoints(lvl, state.activeProfile?.skillLevels ?? {});
    dom.dockSkillsSubEl.textContent =
      avail > 0
        ? `${avail} ${avail === 1 ? 'ponto disponível' : 'pontos disponíveis'}`
        : 'Evoluir talentos e cargas';
  };

  const refreshContractsAndLevelHud = (): void => {
    if (!world.contractSystem) return;
    const lvl = world.contractSystem.getCompanyLevel();
    const xp = world.contractSystem.getXp();
    const xpNeed = world.contractSystem.getXpToNextLevel();
    const offersCount = world.contractSystem.getOffers().length;
    const wh = world.contractSystem.getWarehouseStats();
    const key = `${lvl}|${xp}|${xpNeed}|${offersCount}|${wh.used}|${wh.capacity}`;
    if (key === lastContractsHudKey) return;
    lastContractsHudKey = key;
    refreshSkillPointsHud();

    const pct = Math.min(100, Math.round((xp / Math.max(1, xpNeed)) * 100));
    const unlocked = world.contractSystem.getUnlockedCount();
    dom.hudLevelLabelEl.textContent = `⭐ Nv. ${lvl}`;
    dom.hudXpTextEl.textContent = `${xp}/${xpNeed} XP`;
    dom.hudXpFillEl.style.width = `${pct}%`;
    if (hudLevelBoxEl) {
      hudLevelBoxEl.title = `Nível ${lvl} (${xp}/${xpNeed} XP) • ${unlocked.unlocked}/${unlocked.total} clientes em La Albuera conhecem sua empresa`;
    }

    if (dom.dockContractsBadgeEl) {
      const total = offersCount + wh.used;
      dom.dockContractsBadgeEl.textContent = total > 0 ? String(total) : '';
      dom.dockContractsBadgeEl.dataset.count = String(total);
    }
    dom.tabContractsOffersEl.textContent = `📥 Ofertas (${offersCount})`;
    dom.tabContractsWarehouseEl.textContent = `📦 Armazém da Sede (${wh.used}/${wh.capacity})`;
    dom.contractsWarehousePillEl.textContent = `📦 Armazém: ${wh.used}/${wh.capacity}`;
  };

  let lastEmployeesBarKey = '';

  const formatShortEmployeeName = (fullName: string): string => {
    const parts = fullName.trim().split(/\s+/);
    if (parts.length <= 1) return fullName;
    return `${parts[0]} ${parts[1][0]}.`;
  };

  const refreshEmployeesBar = (): void => {
    refreshItemsBar();
    if (!dom.hudEmployeesListEl) return;
    const hired = world.driverSystem.getHiredDrivers();
    const key = `${state.followedDriverId ?? ''}|${hired.map((d) => `${d.id}:${d.status}`).join(',')}`;
    if (key === lastEmployeesBarKey) return;
    lastEmployeesBarKey = key;

    if (dom.hudEmployeesCountEl) {
      dom.hudEmployeesCountEl.textContent = String(hired.length);
    }
    dom.hudEmployeesListEl.innerHTML = '';

    if (hired.length === 0) {
      dom.hudEmployeesListEl.innerHTML = '<div class="hud-emp-empty">Nenhum motorista contratado</div>';
      return;
    }

    for (const drv of hired) {
      const isFollowing = state.followedDriverId === drv.id;
      const row = document.createElement('div');
      row.className = `hud-emp-row${isFollowing ? ' following' : ''}`;
      const shortName = formatShortEmployeeName(drv.name);
      row.innerHTML = `
        <span class="hud-emp-name" title="${drv.name}">${shortName}</span>
        <button type="button" class="hud-emp-cam-btn${isFollowing ? ' active' : ''}" title="${isFollowing ? 'Voltar câmera para sua van' : `Ver câmera de ${drv.name}`}">📷</button>
      `;
      row.querySelector('button')!.addEventListener('click', () => {
        if (state.followedDriverId === drv.id) {
          state.followedDriverId = null;
          setCameraMode('chase');
        } else {
          state.followedDriverId = drv.id;
          setCameraMode('chase');
        }
        lastEmployeesBarKey = '';
        refreshEmployeesBar();
      });
      dom.hudEmployeesListEl.appendChild(row);
    }
  };

  let lastItemsBarKey = '';
  const refreshItemsBar = (): void => {
    if (!dom.hudItemsListEl) return;
    const inv = state.activeProfile?.specialItems ?? {};
    const totalOwned = SPECIAL_ITEMS_LIST.reduce((acc, it) => acc + (inv[it.itemId] ?? 0), 0);
    const boostSec = Math.ceil(state.activeBoostTimeLeftSec);
    const key = `${totalOwned}|${state.activeBoostItemId ?? ''}:${boostSec}|${SPECIAL_ITEMS_LIST.map((i) => inv[i.itemId] ?? 0).join(',')}`;
    if (key === lastItemsBarKey) return;
    lastItemsBarKey = key;

    if (dom.hudItemsCountEl) {
      dom.hudItemsCountEl.textContent = String(totalOwned);
    }
    if (dom.hudItemsBoostEl) {
      if (state.activeBoostTimeLeftSec > 0 && state.activeBoostLabel) {
        dom.hudItemsBoostEl.textContent = `🚀 ${state.activeBoostLabel} (${state.activeBoostMult}x) • ${boostSec}s`;
        dom.hudItemsBoostEl.classList.remove('hidden');
      } else {
        dom.hudItemsBoostEl.classList.add('hidden');
      }
    }

    dom.hudItemsListEl.innerHTML = '';
    const ownedItems = SPECIAL_ITEMS_LIST.filter((it) => (inv[it.itemId] ?? 0) > 0);
    if (ownedItems.length === 0) {
      dom.hudItemsListEl.innerHTML =
        '<div class="hud-emp-empty">Faça missões especiais p/ ganhar itens</div>';
      return;
    }

    for (const item of ownedItems) {
      const qty = inv[item.itemId] ?? 0;
      const row = document.createElement('div');
      row.className = 'hud-emp-row';
      const iconHtml = item.imageUrl
        ? `<img src="${item.imageUrl}" alt="${item.itemLabel}" style="width:18px;height:18px;border-radius:50%;object-fit:cover;vertical-align:middle;margin-right:4px;" />`
        : `${item.itemIcon} `;
      row.innerHTML = `
        <span class="hud-emp-name" title="${item.itemLabel} — ${item.speedMult}x por ${item.durationSec}s" style="display:flex;align-items:center;gap:2px;">
          ${iconHtml}<span>${item.itemLabel} <b>(${qty})</b></span>
        </span>
        <button type="button" class="hud-emp-cam-btn" title="Usar ${item.itemLabel} (${item.speedMult}x por ${item.durationSec}s)" style="width:auto;padding:2px 7px;font-size:10.5px;font-weight:800;">${item.speedMult}x</button>
      `;
      row.querySelector('button')!.addEventListener('click', () => {
        if (!state.activeProfile) return;
        const curQty = state.activeProfile.specialItems?.[item.itemId] ?? 0;
        if (curQty <= 0) return;
        const nextItems = { ...(state.activeProfile.specialItems ?? {}), [item.itemId]: curQty - 1 };
        state.activeProfile = {
          ...state.activeProfile,
          specialItems: nextItems,
          savedAt: new Date().toISOString(),
        };
        deps.saveCompanyProfile(state.activeProfile);
        state.activeBoostItemId = item.itemId;
        state.activeBoostLabel = item.itemLabel;
        state.activeBoostMult = item.speedMult;
        state.activeBoostTimeLeftSec = item.durationSec;
        lastItemsBarKey = '';
        refreshItemsBar();
        showLevelUpToast(
          `🚀 ${item.itemLabel} Ativado! (${item.speedMult}x)`,
          `Velocidade do jogo multiplicada por ${item.speedMult}x durante ${item.durationSec} segundos!`,
        );
      });
      dom.hudItemsListEl.appendChild(row);
    }
  };

  const refreshScheduledTaskUi = (): void => {
    if (!dom.hudTaskNextBoxEl || !world.deliverySystem) return;
    const schedId = world.deliverySystem.getScheduledVisitLocationId();
    if (!schedId) {
      dom.hudTaskNextBoxEl.classList.add('hidden');
      return;
    }
    const locName = world.deliverySystem.getLocationNameById(schedId);
    if (dom.hudTaskNextTitleEl) {
      dom.hudTaskNextTitleEl.textContent = `Ir ao ${locName}`;
    }
    if (dom.hudTaskNextSubEl) {
      dom.hudTaskNextSubEl.textContent = 'Inicia automaticamente ao concluir a atual';
    }
    dom.hudTaskNextBoxEl.classList.remove('hidden');
  };

  dom.btnCancelScheduledTask?.addEventListener('click', () => {
    const schedId = world.deliverySystem?.getScheduledVisitLocationId();
    if (schedId) {
      world.deliverySystem?.scheduleOrStartVisit(schedId);
      refreshScheduledTaskUi();
    }
  });

  const updateDeliveryUi = (snap: DeliverySnapshot): void => {
    dom.walletMoneyEl.textContent = `€ ${snap.money}`;
    dom.walletDeliveriesEl.textContent =
      snap.completedDeliveries === 1 ? '1 entrega' : `${snap.completedDeliveries} entregas`;

    deps.persistActiveProfile(snap.money, snap.completedDeliveries);

    // Update right-side Player Personal Task Queue panel
    if (dom.hudTaskCurrentTitleEl && dom.hudTaskCurrentSubEl) {
      const isVisit = world.deliverySystem?.isVisitInProgress() ?? false;
      if (snap.state === 'waiting_load_at_base') {
        dom.hudTaskCurrentTitleEl.textContent = state.mustEquipFirstVehicle
          ? 'Comprar 1º veículo'
          : '🏢 Na Sede';
        dom.hudTaskCurrentSubEl.textContent = state.mustEquipFirstVehicle
          ? 'Abra a Concessionária para começar'
          : 'Aguardando carregamento';
      } else if (snap.state === 'driving') {
        if (snap.currentTarget.kind === 'base') {
          dom.hudTaskCurrentTitleEl.textContent = '🏢 Retornando à Sede';
          dom.hudTaskCurrentSubEl.textContent = `${snap.remainingMeters} m restantes`;
        } else if (isVisit) {
          dom.hudTaskCurrentTitleEl.textContent = `🛒 Indo ao ${snap.currentTarget.name}`;
          dom.hudTaskCurrentSubEl.textContent = `${snap.remainingMeters} m restantes`;
        } else {
          dom.hudTaskCurrentTitleEl.textContent = '🚚 Realizando entrega';
          dom.hudTaskCurrentSubEl.textContent = `${snap.currentTarget.name} (${snap.stopIndex + 1}/${snap.totalStops}) • ${snap.remainingMeters} m`;
        }
      } else if (snap.state === 'arrived_delivery') {
        dom.hudTaskCurrentTitleEl.textContent = isVisit
          ? `🛒 Visitando ${snap.currentTarget.name}`
          : '📍 Chegou ao destino';
        dom.hudTaskCurrentSubEl.textContent = isVisit
          ? 'Conversando com o contato'
          : `Entregue em ${snap.currentTarget.name}`;
      } else if (snap.state === 'delivering') {
        dom.hudTaskCurrentTitleEl.textContent = '📦 Entregando carga';
        dom.hudTaskCurrentSubEl.textContent = snap.currentTarget.name;
      }
    }
    refreshScheduledTaskUi();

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

    const wasWaitingAtBase = state.isWaitingLoadAtBase;
    if (snap.state === 'waiting_load_at_base') {
      state.isWaitingLoadAtBase = true;
      if (!wasWaitingAtBase) {
        deps.syncOwnedFleetMeshes();
      }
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

  // Auto-dismiss bottom dock hover popovers immediately upon clicking any sub-option
  if (dom.hudBottomDockEl) {
    for (const item of dom.hudBottomDockEl.querySelectorAll<HTMLElement>('.dock-item.has-popover')) {
      item.addEventListener('mouseleave', () => {
        item.classList.remove('popover-closed');
      });
      for (const btn of item.querySelectorAll<HTMLButtonElement>('.dock-sub-btn, .dock-tab-btn')) {
        btn.addEventListener('click', () => {
          btn.blur();
          item.classList.add('popover-closed');
        });
      }
    }
  }

  // Wire HUD, Bottom ETS2 Dock & DEV buttons
  dom.btnOpenMenu.addEventListener('click', deps.returnToMainMenu);
  dom.btnOpenShop.addEventListener('click', () => deps.openShopModal('furgao'));
  dom.btnDockDealer?.addEventListener('click', () => deps.openShopModal('furgao'));
  dom.btnDockShopOwned?.addEventListener('click', () => deps.openShopModal('owned'));

  dom.btnOpenContracts.addEventListener('click', () => deps.openContractsModal('offers'));
  dom.btnDockContractsOffers?.addEventListener('click', () => deps.openContractsModal('offers'));
  dom.btnDockContractsWarehouse?.addEventListener('click', () => deps.openContractsModal('warehouse'));

  dom.btnDockCompany?.addEventListener('click', deps.openFleetMapModal);
  dom.btnOpenFleetMap?.addEventListener('click', deps.openFleetMapModal);
  dom.btnDockDrivers?.addEventListener('click', deps.openDriversModal);
  dom.btnDockGarages?.addEventListener('click', deps.openGarageUpgradeModal);
  dom.btnDockContacts?.addEventListener('click', deps.openContactsModal);
  dom.btnDockSkills?.addEventListener('click', deps.openSkillTreeModal);
  dom.btnOpenCargoLoad.addEventListener('click', deps.openCargoLoadingModal);

  dom.btnOpenBaseUpgrade.addEventListener('click', deps.openBaseUpgradeModal);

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
      if (mode) {
        state.followedDriverId = null;
        setCameraMode(mode);
        lastEmployeesBarKey = '';
        refreshEmployeesBar();
      }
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
      } else if (dom.contactsModalEl && !dom.contactsModalEl.classList.contains('hidden')) {
        deps.closeContactsModal();
      } else if (dom.skillTreeModalEl && !dom.skillTreeModalEl.classList.contains('hidden')) {
        deps.closeSkillTreeModal();
      } else if (dom.baseUpgradeModalEl && !dom.baseUpgradeModalEl.classList.contains('hidden')) {
        deps.closeBaseUpgradeModal();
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
    } else if (key === 'h') {
      if (dom.skillTreeModalEl?.classList.contains('hidden')) deps.openSkillTreeModal();
      else deps.closeSkillTreeModal();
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
    refreshSkillPointsHud,
    refreshScheduledTaskUi,
    refreshEmployeesBar,
    refreshItemsBar,
    showLevelUpToast,
    updateDeliveryUi,
    clearTimers,
  };
}
