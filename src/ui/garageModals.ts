import type { DomRefs } from '../dom';
import type { SceneContext } from '../scene';
import type { AppState } from '../state';
import {
  BASE_HQ_LEVELS,
  GARAGE_CONFIGS,
  getGarageAddSlotCost,
  getGarageMaxSlots,
  getGarageSizeLabel,
  getGarageSizeUpgradeCost,
  getGarageSlotTierLabel,
  getGarageSlotTierUpgradeCost,
  getTotalFleetSlotLimitAll,
  getVehicleSpecById,
  VEHICLE_CATEGORIES,
  type FleetVehicleSpec,
  type GarageSizeLevel,
  type GarageSlotTier,
  type GarageState,
} from '../types/logistics';
import type { CameraMode } from '../world/CameraController';
import type { WorldSystems } from '../world/mapLoader';
import type { CompanyProfile } from '../world/SaveManager';
import type { TutorialManager } from '../world/TutorialManager';

export interface GarageModalsDeps {
  dom: DomRefs;
  state: AppState;
  sceneCtx: SceneContext;
  world: WorldSystems;
  tutorial: TutorialManager;
  saveCompanyProfile: (profile: CompanyProfile) => void;
  syncOwnedFleetMeshes: () => void;
  refreshContinueButton: () => void;
  syncBaseLoadCardVisibility: () => void;
  renderShopModal: () => void;
  openShopModal: (tab?: 'furgao' | 'base') => void;
  openDriversModal: () => void;
  openFleetMapModal: () => void;
  closeFleetMapModal: () => void;
  setCameraMode: (mode: CameraMode) => void;
}

export interface GarageModalsController {
  openGarageUpgradeModal: (garageId?: string) => void;
  closeGarageUpgradeModal: () => void;
  openGarageAssignModal: (spec: FleetVehicleSpec) => void;
  closeGarageAssignModal: () => void;
  completeVehiclePurchaseAt: (spec: FleetVehicleSpec, homeId: string) => void;
}

const GARAGE_PREVIEW_SVG = `<svg viewBox="0 0 80 56" fill="none" xmlns="http://www.w3.org/2000/svg">
  <rect x="6" y="16" width="44" height="32" rx="2" fill="#334155" stroke="#64748b" stroke-width="1.5"/>
  <rect x="6" y="16" width="44" height="5" fill="#f59e0b"/>
  <rect x="50" y="24" width="24" height="24" rx="2" fill="#1e293b" stroke="#64748b" stroke-width="1.5"/>
  <rect x="50" y="24" width="24" height="4" fill="#f59e0b"/>
  <rect x="12" y="28" width="13" height="20" rx="1" fill="#0f172a"/>
  <rect x="30" y="28" width="13" height="20" rx="1" fill="#0f172a"/>
  <rect x="55" y="31" width="14" height="8" rx="1" fill="#38bdf8" fill-opacity="0.55"/>
  <line x1="2" y1="49" x2="78" y2="49" stroke="#94a3b8" stroke-width="2" stroke-linecap="round"/>
</svg>`;

export function createGarageModals(deps: GarageModalsDeps): GarageModalsController {
  const { dom, state, sceneCtx, world, tutorial } = deps;

  let showUpgradesDrawer = false;

  const closeGarageAssignModal = (): void => {
    dom.garageAssignModalEl?.classList.add('hidden');
  };

  const completeVehiclePurchaseAt = (spec: FleetVehicleSpec, homeId: string): void => {
    if (!state.activeProfile || !world.deliverySystem) return;
    if (!world.deliverySystem.spendMoney(spec.priceEur)) return;
    state.activeProfile = {
      ...state.activeProfile,
      money: world.deliverySystem.getMoney(),
      ownedVehicleIds: [...state.activeProfile.ownedVehicleIds, spec.id],
      vehicleHomes: [...state.activeProfile.vehicleHomes, homeId],
      savedAt: new Date().toISOString(),
    };
    deps.saveCompanyProfile(state.activeProfile);
    deps.syncOwnedFleetMeshes();
    deps.refreshContinueButton();
    closeGarageAssignModal();
    deps.renderShopModal();
    if (tutorial.isActive() && tutorial.getStep() === 'buy_vehicle') {
      tutorial.setStep('equip_vehicle');
    }
  };

  const openGarageAssignModal = (spec: FleetVehicleSpec): void => {
    if (!state.activeProfile || !dom.garageAssignModalEl || !dom.garageAssignListEl) return;
    if (dom.assignVehicleTitleEl) {
      dom.assignVehicleTitleEl.textContent = `Onde estacionar ${spec.name}?`;
    }
    if (dom.assignVehicleSubtitleEl) {
      dom.assignVehicleSubtitleEl.textContent = `Escolha a Sede ou uma das suas garagens (€ ${spec.priceEur.toLocaleString('pt-BR')}). O veículo aparecerá estacionado na vaga 3D escolhida.`;
    }
    dom.garageAssignListEl.innerHTML = '';

    // 1. Base HQ option
    const baseInfo = BASE_HQ_LEVELS[state.activeProfile.baseLevel];
    const baseCatLimit =
      spec.category === 'furgao'
        ? baseInfo.vanSlots
        : spec.category === 'caminhao_medio'
          ? baseInfo.mediumSlots
          : baseInfo.heavySlots;
    const baseCatUsed = state.activeProfile.ownedVehicleIds.filter((vid, idx) => {
      const home = state.activeProfile!.vehicleHomes[idx] ?? 'base-hq';
      return home === 'base-hq' && getVehicleSpecById(vid).category === spec.category;
    }).length;
    const baseOk = baseCatLimit > 0 && baseCatUsed < baseCatLimit;

    const baseBtn = document.createElement('button');
    baseBtn.type = 'button';
    baseBtn.className = 'garage-assign-option';
    baseBtn.disabled = !baseOk;
    baseBtn.innerHTML = `
      <div>
        <strong>🏢 Sede ${state.activeProfile.name}</strong>
        <span>${baseCatLimit === 0 ? 'Sede ainda não suporta esta categoria' : `${baseCatUsed}/${baseCatLimit} vagas de ${VEHICLE_CATEGORIES[spec.category].label} ocupadas`}</span>
      </div>
      <span class="shop-card-badge">${baseOk ? 'Selecionar' : 'Indisponível'}</span>
    `;
    baseBtn.addEventListener('click', () => completeVehiclePurchaseAt(spec, 'base-hq'));
    dom.garageAssignListEl.appendChild(baseBtn);

    // 2. Owned Garages options
    const minTier: GarageSlotTier =
      spec.category === 'carreta' ? 3 : spec.category === 'caminhao_medio' ? 2 : 1;
    const ownedGarages = state.activeProfile.garages.filter((g) => g.owned);
    for (const g of ownedGarages) {
      const cfg = GARAGE_CONFIGS.find((c) => c.id === g.id);
      if (!cfg) continue;
      const usedHere = state.activeProfile.vehicleHomes.filter((h) => h === g.id).length;
      const tierOk = g.slotTier >= minTier;
      const hasSpace = usedHere < g.slotsCount;
      const ok = tierOk && hasSpace;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'garage-assign-option';
      btn.disabled = !ok;
      btn.innerHTML = `
        <div>
          <strong>🏠 ${cfg.name}</strong>
          <span>${!tierOk ? `Requer Upgrade de Vaga Nv. ${minTier} (atual: Nv. ${g.slotTier})` : `${usedHere}/${g.slotsCount} vagas ocupadas • ${getGarageSlotTierLabel(g.slotTier)}`}</span>
        </div>
        <span class="shop-card-badge">${ok ? `Vaga #${usedHere + 1}` : !tierOk ? 'Vaga incompatível' : 'Lotada'}</span>
      `;
      btn.addEventListener('click', () => completeVehiclePurchaseAt(spec, g.id));
      dom.garageAssignListEl.appendChild(btn);
    }

    dom.garageAssignModalEl.classList.remove('hidden');
  };

  const renderDedicatedGarageUpgradeModal = (): void => {
    if (!state.activeProfile || !world.deliverySystem || !dom.garageUpgGridEl) return;
    const profile = state.activeProfile;
    const balance = world.deliverySystem.getMoney();
    const hiredDrivers = world.driverSystem.getHiredDrivers();
    const totalVehicles = profile.ownedVehicleIds.length;
    const totalSlots = getTotalFleetSlotLimitAll(profile.baseLevel, profile.garages);
    const ownedGaragesCount = profile.garages.filter((g) => g.owned).length;

    // Update top bar stats
    if (dom.garageUpgBalanceEl) {
      dom.garageUpgBalanceEl.textContent = `€ ${balance.toLocaleString('pt-BR')}`;
    }
    if (dom.garageUpgFleetStatEl) {
      dom.garageUpgFleetStatEl.textContent = `${totalVehicles}/${totalSlots}`;
    }
    if (dom.garageUpgDriversStatEl) {
      dom.garageUpgDriversStatEl.textContent = `${hiredDrivers.length}/${Math.max(1, totalVehicles)}`;
    }
    if (dom.garageUpgCountStatEl) {
      dom.garageUpgCountStatEl.textContent = `${ownedGaragesCount + 1}/${GARAGE_CONFIGS.length + 1}`;
    }

    // Build unified ordered list: #1 Base HQ (Matriz) + #2..#6 La Albuera Garages
    const entries = [
      { id: 'base-hq', label: `Sede ${profile.name} - Matriz`, owned: true, isBase: true },
      ...GARAGE_CONFIGS.map((cfg) => {
        const st = profile.garages.find((g) => g.id === cfg.id);
        return {
          id: cfg.id,
          label: cfg.name,
          owned: Boolean(st?.owned),
          isBase: false,
        };
      }),
    ];

    if (!state.focusedUpgradeGarageId || !entries.some((e) => e.id === state.focusedUpgradeGarageId)) {
      state.focusedUpgradeGarageId = 'base-hq';
    }
    const selectedId = state.focusedUpgradeGarageId;

    // 1. Render Left Sidebar List
    if (dom.garageMgrListEl) {
      dom.garageMgrListEl.innerHTML = '';
      entries.forEach((entry, idx) => {
        const row = document.createElement('button');
        row.type = 'button';
        row.className = `gm-list-row${entry.id === selectedId ? ' selected' : ''}`;
        row.innerHTML = `
          <span class="gm-list-num">${idx + 1}</span>
          <span class="gm-list-name">${entry.label}</span>
          <span class="gm-list-tag">${entry.isBase ? 'Matriz' : entry.owned ? 'Ativa' : '🔒'}</span>
        `;
        row.addEventListener('click', () => {
          state.focusedUpgradeGarageId = entry.id;
          showUpgradesDrawer = false;
          renderDedicatedGarageUpgradeModal();
        });
        dom.garageMgrListEl!.appendChild(row);
      });
    }

    // 2. Render Right Main Panel for the selected garage or Base HQ
    dom.garageUpgGridEl.innerHTML = '';

    const isBase = selectedId === 'base-hq';
    const cfg = !isBase ? GARAGE_CONFIGS.find((c) => c.id === selectedId) : undefined;
    const gState = !isBase
      ? (profile.garages.find((g) => g.id === selectedId) ?? {
          id: selectedId,
          owned: false,
          sizeLevel: 1 as GarageSizeLevel,
          slotsCount: 1,
          slotTier: 1 as GarageSlotTier,
        })
      : null;

    const isOwned = isBase ? true : Boolean(gState?.owned);
    const titleText = isBase ? `Sede ${profile.name} — Matriz` : (cfg?.name ?? selectedId);
    const subtitleText = isBase
      ? `Nível ${profile.baseLevel}/9 • La Albuera`
      : `${cfg?.district ?? 'La Albuera'} • ${getGarageSizeLabel(gState!.sizeLevel)}`;

    // Collect vehicles stationed at this location (preserving their index in ownedVehicleIds for driver lookup!)
    const stationed: Array<{ vehicleIndex: number; spec: FleetVehicleSpec }> = [];
    for (let i = 0; i < profile.ownedVehicleIds.length; i++) {
      if ((profile.vehicleHomes[i] ?? 'base-hq') === selectedId) {
        stationed.push({ vehicleIndex: i, spec: getVehicleSpecById(profile.ownedVehicleIds[i]) });
      }
    }

    const baseInfo = BASE_HQ_LEVELS[profile.baseLevel];
    const unlockedSlots = isBase
      ? baseInfo.vanSlots + baseInfo.mediumSlots + baseInfo.heavySlots
      : gState!.slotsCount;
    const maxSlots = isBase ? 9 : getGarageMaxSlots(gState!.sizeLevel);

    // Info Banner Card
    const infoCard = document.createElement('div');
    infoCard.className = 'gm-info-card';
    infoCard.innerHTML = `
      <div class="gm-info-card-head">${titleText}</div>
      <div class="gm-info-card-body">
        <div class="gm-garage-thumb">
          ${GARAGE_PREVIEW_SVG}
          <span>${isBase ? `Sede Nv. ${profile.baseLevel}` : getGarageSizeLabel(gState!.sizeLevel)}</span>
        </div>
        <div class="gm-info-meta">
          <span class="gm-status-pill${isOwned ? '' : ' for-sale'}">${isOwned ? '● Garagem Ativa' : `🔒 À Venda • € ${(cfg?.purchasePriceEur ?? 0).toLocaleString('pt-BR')}`}</span>
          <span class="contract-meta">${subtitleText}</span>
          <div class="gm-info-specs">
            <span>🅿️ Vagas: <b>${stationed.length}/${unlockedSlots}</b>${!isBase ? ` (máx. ${maxSlots})` : ''}</span>
            <span>🔧 Suporte: <b>${isBase ? `${baseInfo.vanSlots} Vans • ${baseInfo.mediumSlots} Médios • ${baseInfo.heavySlots} Carretas` : getGarageSlotTierLabel(gState!.slotTier)}</b></span>
          </div>
        </div>
      </div>
    `;

    // Inline Upgrade Controls (for garages when toggled or unowned)
    if (!isBase && cfg && gState && (!isOwned || showUpgradesDrawer)) {
      const sizeCost = getGarageSizeUpgradeCost(gState.sizeLevel);
      const addSlotCost = getGarageAddSlotCost(gState.slotsCount);
      const tierCost = getGarageSlotTierUpgradeCost(gState.slotTier);

      const drawer = document.createElement('div');
      drawer.className = 'gm-upgrade-drawer';
      drawer.innerHTML = !isOwned
        ? `<button type="button" class="gm-action-btn primary" data-gm-upg="buy" ${balance < cfg.purchasePriceEur ? 'disabled' : ''}>💰 Comprar ${cfg.name} • € ${cfg.purchasePriceEur.toLocaleString('pt-BR')}</button>`
        : `
          <button type="button" class="gm-action-btn" data-gm-upg="size" ${gState.sizeLevel >= 3 || balance < sizeCost ? 'disabled' : ''}>
            ${gState.sizeLevel >= 3 ? '✓ Tamanho Máximo' : `📐 Ampliar (${gState.sizeLevel === 1 ? 'Média • 6 vagas' : 'Grande • 9 vagas'}) • € ${sizeCost.toLocaleString('pt-BR')}`}
          </button>
          <button type="button" class="gm-action-btn" data-gm-upg="slot" ${gState.slotsCount >= maxSlots || balance < addSlotCost ? 'disabled' : ''}>
            ${gState.slotsCount >= maxSlots ? `✓ Vagas no limite (${maxSlots}/${maxSlots})` : `🅿️ +1 Vaga (${gState.slotsCount + 1}/${maxSlots}) • € ${addSlotCost.toLocaleString('pt-BR')}`}
          </button>
          <button type="button" class="gm-action-btn" data-gm-upg="tier" ${gState.slotTier >= 3 || balance < tierCost ? 'disabled' : ''}>
            ${gState.slotTier >= 3 ? '✓ Vagas Carretas (Máx)' : `🔧 Upgrade Vaga (${gState.slotTier === 1 ? 'Médios' : 'Carretas'}) • € ${tierCost.toLocaleString('pt-BR')}`}
          </button>
        `;

      const commitGarageUpdate = (cost: number, updater: (cur: GarageState) => GarageState): void => {
        if (!state.activeProfile || !world.deliverySystem) return;
        if (!world.deliverySystem.spendMoney(cost)) return;
        const nextGarages: GarageState[] = state.activeProfile.garages.map((g) =>
          g.id === cfg.id ? updater(g) : g,
        );
        const nextProfile: CompanyProfile = {
          ...state.activeProfile,
          money: world.deliverySystem.getMoney(),
          garages: nextGarages,
          savedAt: new Date().toISOString(),
        };
        state.activeProfile = nextProfile;
        deps.saveCompanyProfile(nextProfile);
        world.garageSystem?.syncStates(nextProfile.garages, nextProfile.colorHex, nextProfile.name);
        deps.syncOwnedFleetMeshes();
        deps.refreshContinueButton();
        renderDedicatedGarageUpgradeModal();
      };

      drawer.querySelector('[data-gm-upg="buy"]')?.addEventListener('click', () => {
        commitGarageUpdate(cfg.purchasePriceEur, (cur) => ({ ...cur, owned: true }));
      });
      drawer.querySelector('[data-gm-upg="size"]')?.addEventListener('click', () => {
        if (gState.sizeLevel >= 3) return;
        commitGarageUpdate(sizeCost, (cur) => ({
          ...cur,
          sizeLevel: (cur.sizeLevel + 1) as GarageSizeLevel,
        }));
      });
      drawer.querySelector('[data-gm-upg="slot"]')?.addEventListener('click', () => {
        if (gState.slotsCount >= maxSlots) return;
        commitGarageUpdate(addSlotCost, (cur) => ({ ...cur, slotsCount: cur.slotsCount + 1 }));
      });
      drawer.querySelector('[data-gm-upg="tier"]')?.addEventListener('click', () => {
        if (gState.slotTier >= 3) return;
        commitGarageUpdate(tierCost, (cur) => ({
          ...cur,
          slotTier: (cur.slotTier + 1) as GarageSlotTier,
        }));
      });

      infoCard.appendChild(drawer);
    }

    dom.garageUpgGridEl.appendChild(infoCard);

    // Section Label: Vagas na garagem / Equipes alocadas
    const baysLabel = document.createElement('div');
    baysLabel.className = 'garage-mgr-section-label';
    baysLabel.style.marginBottom = '0';
    baysLabel.textContent = 'Vagas na garagem / Equipes alocadas';
    dom.garageUpgGridEl.appendChild(baysLabel);

    const baysGrid = document.createElement('div');
    baysGrid.className = 'gm-bays-grid';

    const displaySlotCount = isBase ? Math.max(unlockedSlots, 5) : maxSlots;
    for (let i = 0; i < displaySlotCount; i++) {
      if (!isOwned || i >= unlockedSlots) {
        const lockedCard = document.createElement('div');
        lockedCard.className = 'gm-bay-card locked';
        lockedCard.innerHTML = `
          <span class="gm-bay-num">${i + 1}</span>
          <span style="font-size:24px">🔒</span>
          <strong style="font-size:12.5px;color:#cbd5e1">${!isOwned ? 'Garagem à Venda' : 'Vaga Bloqueada'}</strong>
          <span class="gm-bay-role">${isBase ? 'Evolua a Sede para liberar' : !isOwned ? 'Compre a garagem acima' : 'Libere em Melhorar Garagem'}</span>
        `;
        baysGrid.appendChild(lockedCard);
        continue;
      }

      const unit = stationed[i];
      if (!unit) {
        const emptyCard = document.createElement('button');
        emptyCard.type = 'button';
        emptyCard.className = 'gm-bay-card empty';
        emptyCard.innerHTML = `
          <span class="gm-bay-num">${i + 1}</span>
          <span class="gm-empty-plus">+</span>
          <strong style="font-size:13px;color:#e2e8f0">Vaga Vazia</strong>
          <span class="gm-bay-role">Disponível</span>
          <span class="gm-empty-cta">+ Comprar Veículo</span>
        `;
        emptyCard.addEventListener('click', () => {
          closeGarageUpgradeModal();
          deps.openShopModal('furgao');
        });
        baysGrid.appendChild(emptyCard);
        continue;
      }

      const assignedDriver = hiredDrivers.find((d) => d.vehicleIndex === unit.vehicleIndex);
      const isPlayerActive = profile.activeVehicleId === unit.spec.id && !assignedDriver;
      const driverName = assignedDriver
        ? assignedDriver.name
        : isPlayerActive
          ? 'Você (Chefe)'
          : 'Sem motorista';
      const driverRole = assignedDriver
        ? `Motorista • Nv. ${assignedDriver.level}`
        : isPlayerActive
          ? 'Veículo Ativo'
          : 'Clique p/ contratar';
      const statusHtml = assignedDriver
        ? assignedDriver.status === 'working'
          ? `<span class="gm-bay-status">📍 Em rota • ${assignedDriver.activeDestinationName ?? 'La Albuera'}</span>`
          : `<span class="gm-bay-status idle">⏳ Aguardando contrato</span>`
        : isPlayerActive
          ? `<span class="gm-bay-status">🚐 ${world.deliverySystem.isRouteInProgress() ? 'Em entrega' : 'Pronto na Sede'}</span>`
          : `<span class="gm-bay-status idle">➕ Alocar motorista</span>`;

      const card = document.createElement('div');
      card.className = 'gm-bay-card';
      card.innerHTML = `
        <div class="gm-bay-head">
          <span class="gm-bay-num">${i + 1}</span>
          <span style="font-size:13px;color:#94a3b8">${assignedDriver ? '⭐' : isPlayerActive ? '🚐' : '🅿️'}</span>
        </div>
        <div class="gm-bay-photo">
          <img src="${unit.spec.imageUrl}" alt="${unit.spec.name}" onerror="this.style.display='none'" />
        </div>
        <div class="gm-bay-driver">${driverName}</div>
        <div class="gm-bay-role">${driverRole}</div>
        <div class="gm-bay-veh">🚚 ${unit.spec.name}</div>
        ${statusHtml}
      `;
      if (!assignedDriver && !isPlayerActive) {
        card.style.cursor = 'pointer';
        card.addEventListener('click', () => {
          closeGarageUpgradeModal();
          deps.openDriversModal();
        });
      }
      baysGrid.appendChild(card);
    }

    dom.garageUpgGridEl.appendChild(baysGrid);

    // Bottom Action Bar (adapted to La Albuera real features)
    const actionsBar = document.createElement('div');
    actionsBar.className = 'gm-actions-bar';

    const btnImprove = document.createElement('button');
    btnImprove.type = 'button';
    btnImprove.className = `gm-action-btn${!isOwned || showUpgradesDrawer ? ' primary' : ''}`;
    btnImprove.textContent = isBase
      ? `🏢 Evoluir Sede (Nv. ${profile.baseLevel}/9)`
      : !isOwned
        ? `💰 Comprar Garagem • € ${(cfg?.purchasePriceEur ?? 0).toLocaleString('pt-BR')}`
        : showUpgradesDrawer
          ? '✕ Ocultar Upgrades'
          : '⬆️ Melhorar Garagem';
    btnImprove.addEventListener('click', () => {
      if (isBase) {
        closeGarageUpgradeModal();
        deps.openShopModal('base');
        return;
      }
      if (!isOwned && cfg && world.deliverySystem) {
        if (world.deliverySystem.spendMoney(cfg.purchasePriceEur)) {
          state.activeProfile = {
            ...profile,
            money: world.deliverySystem.getMoney(),
            garages: profile.garages.map((g) => (g.id === cfg.id ? { ...g, owned: true } : g)),
            savedAt: new Date().toISOString(),
          };
          deps.saveCompanyProfile(state.activeProfile);
          world.garageSystem?.syncStates(
            state.activeProfile.garages,
            state.activeProfile.colorHex,
            state.activeProfile.name,
          );
          deps.syncOwnedFleetMeshes();
          deps.refreshContinueButton();
          renderDedicatedGarageUpgradeModal();
        }
        return;
      }
      showUpgradesDrawer = !showUpgradesDrawer;
      renderDedicatedGarageUpgradeModal();
    });

    const btnTravel = document.createElement('button');
    btnTravel.type = 'button';
    btnTravel.className = 'gm-action-btn';
    btnTravel.textContent = '👁️ Viajar para Garagem';
    btnTravel.addEventListener('click', () => {
      let tx = 0;
      let tz = 0;
      if (isBase) {
        [tx, tz] = world.deliverySystem!.getBasePosition();
      } else {
        const placed = world.garageSystem?.garages.find((g) => g.config.id === selectedId);
        if (placed) [tx, tz] = placed.buildingPos;
      }
      closeGarageUpgradeModal();
      deps.setCameraMode('overview');
      sceneCtx.cameraController.focusOnPoint(tx, tz, 95, 0.85);
    });

    const btnMap = document.createElement('button');
    btnMap.type = 'button';
    btnMap.className = 'gm-action-btn';
    btnMap.textContent = '🗺️ Visualização do Mapa';
    btnMap.addEventListener('click', () => {
      closeGarageUpgradeModal();
      deps.openFleetMapModal();
    });

    actionsBar.append(btnImprove, btnTravel, btnMap);
    dom.garageUpgGridEl.appendChild(actionsBar);
  };

  const openGarageUpgradeModal = (garageId?: string): void => {
    if (state.inMainMenu) return;
    state.focusedUpgradeGarageId = garageId ?? state.focusedUpgradeGarageId ?? 'base-hq';
    showUpgradesDrawer = false;
    deps.closeFleetMapModal();
    renderDedicatedGarageUpgradeModal();
    dom.garageUpgradeModalEl?.classList.remove('hidden');
    deps.syncBaseLoadCardVisibility();
  };

  const closeGarageUpgradeModal = (): void => {
    dom.garageUpgradeModalEl?.classList.add('hidden');
    deps.syncBaseLoadCardVisibility();
  };

  dom.btnCloseAssign?.addEventListener('click', closeGarageAssignModal);
  dom.garageAssignModalEl?.addEventListener('click', (e) => {
    if (e.target === dom.garageAssignModalEl) closeGarageAssignModal();
  });
  dom.btnCloseGarageUpg?.addEventListener('click', closeGarageUpgradeModal);
  dom.btnBackToFleetMap?.addEventListener('click', () => {
    closeGarageUpgradeModal();
    deps.openFleetMapModal();
  });
  dom.garageUpgradeModalEl?.addEventListener('click', (e) => {
    if (e.target === dom.garageUpgradeModalEl) closeGarageUpgradeModal();
  });
  dom.btnOpenGarageUpgradesAll?.addEventListener('click', () => {
    openGarageUpgradeModal(
      state.selectedFleetPointId ? state.selectedFleetPointId : 'base-hq',
    );
  });

  return {
    openGarageUpgradeModal,
    closeGarageUpgradeModal,
    openGarageAssignModal,
    closeGarageAssignModal,
    completeVehiclePurchaseAt,
  };
}
