import type { DomRefs } from '../dom';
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
  getVehicleSpecById,
  VEHICLE_CATEGORIES,
  type FleetVehicleSpec,
  type GarageSizeLevel,
  type GarageSlotTier,
} from '../types/logistics';
import type { WorldSystems } from '../world/mapLoader';
import type { CompanyProfile } from '../world/SaveManager';
import type { TutorialManager } from '../world/TutorialManager';

export interface GarageModalsDeps {
  dom: DomRefs;
  state: AppState;
  world: WorldSystems;
  tutorial: TutorialManager;
  saveCompanyProfile: (profile: CompanyProfile) => void;
  syncOwnedFleetMeshes: () => void;
  refreshContinueButton: () => void;
  syncBaseLoadCardVisibility: () => void;
  renderShopModal: () => void;
  openFleetMapModal: () => void;
  closeFleetMapModal: () => void;
}

export interface GarageModalsController {
  openGarageUpgradeModal: (garageId?: string) => void;
  closeGarageUpgradeModal: () => void;
  openGarageAssignModal: (spec: FleetVehicleSpec) => void;
  closeGarageAssignModal: () => void;
  completeVehiclePurchaseAt: (spec: FleetVehicleSpec, homeId: string) => void;
}

export function createGarageModals(deps: GarageModalsDeps): GarageModalsController {
  const { dom, state, world, tutorial } = deps;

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
    const balance = world.deliverySystem.getMoney();
    if (dom.garageUpgBalanceEl) {
      dom.garageUpgBalanceEl.textContent = `€ ${balance.toLocaleString('pt-BR')}`;
    }
    const ownedCount = state.activeProfile.garages.filter((g) => g.owned).length;
    if (dom.garageUpgTitleEl) {
      dom.garageUpgTitleEl.textContent = `Upgrades & Garagens (${ownedCount}/${GARAGE_CONFIGS.length})`;
    }
    dom.garageUpgGridEl.innerHTML = '';

    const orderedConfigs = [...GARAGE_CONFIGS].sort((a, b) => {
      if (a.id === state.focusedUpgradeGarageId) return -1;
      if (b.id === state.focusedUpgradeGarageId) return 1;
      return 0;
    });

    for (const cfg of orderedConfigs) {
      const st = state.activeProfile.garages.find((g) => g.id === cfg.id) ?? {
        id: cfg.id,
        owned: false,
        sizeLevel: 1 as GarageSizeLevel,
        slotsCount: 1,
        slotTier: 1 as GarageSlotTier,
      };
      const maxSlots = getGarageMaxSlots(st.sizeLevel);
      const sizeCost = getGarageSizeUpgradeCost(st.sizeLevel);
      const addSlotCost = getGarageAddSlotCost(st.slotsCount);
      const tierCost = getGarageSlotTierUpgradeCost(st.slotTier);
      const stationedCount = state.activeProfile.vehicleHomes.filter((h) => h === cfg.id).length;
      const isFocused = cfg.id === state.focusedUpgradeGarageId;

      const card = document.createElement('div');
      card.className = `garage-upgrade-card${st.owned ? ' owned' : ''}${isFocused ? ' highlighted' : ''}`;
      card.innerHTML = `
        <div class="garage-upgrade-head">
          <div>
            <strong>${st.owned ? '✅ ' : '🏠 '}${cfg.name}</strong>
            <span>${cfg.district}</span>
          </div>
          <span class="shop-card-badge">${st.owned ? `${stationedCount}/${st.slotsCount} ocupadas` : `€ ${cfg.purchasePriceEur.toLocaleString('pt-BR')}`}</span>
        </div>
        <div class="garage-upgrade-stats">
          <span>📐 <b>Tamanho:</b> ${getGarageSizeLabel(st.sizeLevel)}</span>
          <span>🅿️ <b>Vagas:</b> ${st.slotsCount} de ${maxSlots} liberadas (${stationedCount} ocupadas)</span>
          <span>🔧 <b>Tipo de Vaga:</b> ${getGarageSlotTierLabel(st.slotTier)}</span>
        </div>
        <div class="garage-upgrade-actions">
          ${
            !st.owned
              ? `<button type="button" class="garage-action-btn buy" data-garage-action="buy" ${balance < cfg.purchasePriceEur ? 'disabled' : ''}>Comprar Garagem • € ${cfg.purchasePriceEur.toLocaleString('pt-BR')}</button>`
              : `
                <button type="button" class="garage-action-btn" data-garage-action="size" ${st.sizeLevel >= 3 || balance < sizeCost ? 'disabled' : ''}>
                  ${st.sizeLevel >= 3 ? '✓ Tamanho Máximo (Grande)' : `📐 Ampliar Tamanho (${st.sizeLevel === 1 ? 'Média • 6 vagas' : 'Grande • 9 vagas'}) • € ${sizeCost.toLocaleString('pt-BR')}`}
                </button>
                <button type="button" class="garage-action-btn" data-garage-action="slot" ${st.slotsCount >= maxSlots || balance < addSlotCost ? 'disabled' : ''}>
                  ${st.slotsCount >= maxSlots ? `✓ Vagas no limite (${maxSlots}/${maxSlots})` : `🅿️ +1 Vaga (${st.slotsCount + 1}/${maxSlots}) • € ${addSlotCost.toLocaleString('pt-BR')}`}
                </button>
                <button type="button" class="garage-action-btn" data-garage-action="tier" ${st.slotTier >= 3 || balance < tierCost ? 'disabled' : ''}>
                  ${st.slotTier >= 3 ? '✓ Vagas Nível Máximo (Carretas)' : `🔧 Upgrade de Vaga (${st.slotTier === 1 ? 'Caminhões Médios' : 'Carretas Pesadas'}) • € ${tierCost.toLocaleString('pt-BR')}`}
                </button>
              `
          }
        </div>
      `;

      const commitGarageUpdate = (cost: number, updater: (cur: typeof st) => typeof st): void => {
        if (!state.activeProfile || !world.deliverySystem) return;
        if (!world.deliverySystem.spendMoney(cost)) return;
        const nextGarages = state.activeProfile.garages.map((g) =>
          g.id === cfg.id ? updater(g) : g,
        );
        state.activeProfile = {
          ...state.activeProfile,
          money: world.deliverySystem.getMoney(),
          garages: nextGarages,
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
      };

      card.querySelector('[data-garage-action="buy"]')?.addEventListener('click', () => {
        commitGarageUpdate(cfg.purchasePriceEur, (cur) => ({ ...cur, owned: true }));
      });
      card.querySelector('[data-garage-action="size"]')?.addEventListener('click', () => {
        if (st.sizeLevel >= 3) return;
        commitGarageUpdate(sizeCost, (cur) => ({
          ...cur,
          sizeLevel: (cur.sizeLevel + 1) as GarageSizeLevel,
        }));
      });
      card.querySelector('[data-garage-action="slot"]')?.addEventListener('click', () => {
        if (st.slotsCount >= maxSlots) return;
        commitGarageUpdate(addSlotCost, (cur) => ({ ...cur, slotsCount: cur.slotsCount + 1 }));
      });
      card.querySelector('[data-garage-action="tier"]')?.addEventListener('click', () => {
        if (st.slotTier >= 3) return;
        commitGarageUpdate(tierCost, (cur) => ({
          ...cur,
          slotTier: (cur.slotTier + 1) as GarageSlotTier,
        }));
      });

      dom.garageUpgGridEl.appendChild(card);
    }
  };

  const openGarageUpgradeModal = (garageId?: string): void => {
    if (state.inMainMenu) return;
    state.focusedUpgradeGarageId = garageId ?? null;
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
      state.selectedFleetPointId && state.selectedFleetPointId !== 'base-hq'
        ? state.selectedFleetPointId
        : undefined,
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
