import type { DomRefs } from '../dom';
import type { AppState, ShopTab } from '../state';
import {
  BASE_HQ_LEVELS,
  canCategoryBeStored,
  CARGO_CATEGORIES,
  getRequiredBaseLevelForCategory,
  getTotalFleetSlotLimitAll,
  getTotalFleetSlotLimitForCategory,
  getVehicleSpecById,
  INITIAL_COMPANY_CAPITAL_EUR,
  VEHICLE_CATALOG,
  VEHICLE_CATEGORIES,
  VEHICLE_IMPLEMENTS,
  type BaseHqLevel,
  type FleetVehicleSpec,
  type VehicleCategory,
} from '../types/logistics';
import { buildVehicleSilhouetteSvg } from '../utils/vehicleSilhouette';
import type { WorldSystems } from '../world/mapLoader';
import type { CompanyProfile } from '../world/SaveManager';
import type { TutorialManager } from '../world/TutorialManager';

export interface ShopModalDeps {
  dom: DomRefs;
  state: AppState;
  world: WorldSystems;
  tutorial: TutorialManager;
  saveCompanyProfile: (profile: CompanyProfile) => void;
  syncOwnedFleetMeshes: () => void;
  refreshBaseLevelUi: () => void;
  refreshContractsAndLevelHud: () => void;
  refreshVehicleSubtitle: () => void;
  refreshContinueButton: () => void;
  syncBaseLoadCardVisibility: () => void;
  openGarageAssignModal: (spec: FleetVehicleSpec) => void;
  completeVehiclePurchaseAt: (spec: FleetVehicleSpec, homeId: string) => void;
  openCargoLoadingModal: () => void;
}

export interface ShopModalController {
  render: () => void;
  open: (tab?: ShopTab) => void;
  close: () => void;
  clearTimers: () => void;
}

export function createShopModal(deps: ShopModalDeps): ShopModalController {
  const { dom, state, world, tutorial } = deps;

  let shopAlertTimer: number | null = null;

  const clearTimers = (): void => {
    if (shopAlertTimer !== null) {
      window.clearTimeout(shopAlertTimer);
      shopAlertTimer = null;
    }
  };

  const showShopAlert = (message: string): void => {
    dom.shopAlertBoxEl.textContent = message;
    dom.shopAlertBoxEl.classList.remove('hidden');
    if (shopAlertTimer !== null) window.clearTimeout(shopAlertTimer);
    shopAlertTimer = window.setTimeout(() => {
      dom.shopAlertBoxEl.classList.add('hidden');
    }, 4500);
  };

  const countOwnedInCategory = (category: VehicleCategory): number => {
    if (!state.activeProfile) return 0;
    return state.activeProfile.ownedVehicleIds.filter(
      (id) => getVehicleSpecById(id).category === category,
    ).length;
  };

  const close = (): void => {
    if (state.mustEquipFirstVehicle) return;
    dom.shopModalEl.classList.add('hidden');
    deps.syncBaseLoadCardVisibility();
  };

  const renderBaseUpgradePanel = (): void => {
    if (!state.activeProfile || !world.deliverySystem) return;
    const lvl = state.activeProfile.baseLevel;
    const info = BASE_HQ_LEVELS[lvl];
    const balance = world.deliverySystem.getMoney();
    const nextLvl = lvl < 9 ? ((lvl + 1) as BaseHqLevel) : null;
    const nextInfo = nextLvl ? BASE_HQ_LEVELS[nextLvl] : null;

    const vanOwned = countOwnedInCategory('furgao');
    const medOwned = countOwnedInCategory('caminhao_medio');
    const heavyOwned = countOwnedInCategory('carreta');

    const pipsHtml = ([1, 2, 3, 4, 5, 6, 7, 8, 9] as BaseHqLevel[])
      .map((n) => {
        const cls = n === lvl ? 'level-pip current' : n < lvl ? 'level-pip reached' : 'level-pip';
        const tag = n <= 3 ? 'Van' : n <= 6 ? 'Méd' : 'Car';
        return `<div class="${cls}">Nv.${n}<br/>${tag}</div>`;
      })
      .join('');

    const panel = document.createElement('div');
    panel.className = 'base-upgrade-panel';
    panel.innerHTML = `
      <div class="base-slots-summary">
        <div class="base-slot-card unlocked">
          <span>🚐 Vagas de Vans (Nv. 1–3)</span>
          <strong>${vanOwned} / ${info.vanSlots}</strong>
          <span>Vans na frota</span>
        </div>
        <div class="base-slot-card${info.mediumSlots > 0 ? ' unlocked' : ''}">
          <span>🚚 Caminhões Médios (Nv. 4–6)</span>
          <strong>${medOwned} / ${info.mediumSlots}</strong>
          <span>${info.mediumSlots > 0 ? 'Desbloqueado' : '🔒 Requer Sede Nv. 4'}</span>
        </div>
        <div class="base-slot-card${info.heavySlots > 0 ? ' unlocked' : ''}">
          <span>🚛 Carretas Pesadas (Nv. 7–9)</span>
          <strong>${heavyOwned} / ${info.heavySlots}</strong>
          <span>${info.heavySlots > 0 ? 'Desbloqueado' : '🔒 Requer Sede Nv. 7'}</span>
        </div>
      </div>
      <div class="base-levels-track">${pipsHtml}</div>
      <div class="base-next-box">
        <div>
          <h3>${nextInfo ? `Próximo Upgrade: ${nextInfo.name}` : '🏆 Sede no Nível Máximo (9/9)!'}</h3>
          <p>${nextInfo ? nextInfo.description : 'Você desbloqueou todas as 9 vagas (3 Vans, 3 Caminhões Médios e 3 Carretas Pesadas).'}</p>
        </div>
        ${
          nextInfo
            ? `<button type="button" class="base-upgrade-btn" id="btn-upgrade-base-now" ${balance < nextInfo.upgradeCostEur ? 'disabled' : ''}>⬆️ Evoluir para Nv. ${nextInfo.level} • € ${nextInfo.upgradeCostEur.toLocaleString('pt-BR')}</button>`
            : ''
        }
      </div>
    `;

    const upgradeBtn = panel.querySelector<HTMLButtonElement>('#btn-upgrade-base-now');
    upgradeBtn?.addEventListener('click', () => {
      if (!state.activeProfile || !world.deliverySystem || !nextInfo) return;
      if (!world.deliverySystem.spendMoney(nextInfo.upgradeCostEur)) return;
      state.activeProfile = {
        ...state.activeProfile,
        money: world.deliverySystem.getMoney(),
        baseLevel: nextInfo.level,
        savedAt: new Date().toISOString(),
      };
      deps.saveCompanyProfile(state.activeProfile);
      world.deliverySystem.setBaseLevel(nextInfo.level);
      world.contractSystem?.setBaseLevel(nextInfo.level);
      deps.refreshBaseLevelUi();
      deps.refreshContractsAndLevelHud();
      deps.refreshContinueButton();
      render();
    });

    dom.shopGridEl.appendChild(panel);
  };

  const render = (): void => {
    if (!state.activeProfile || !world.deliverySystem) return;
    const balance = world.deliverySystem.getMoney();
    dom.shopBalanceEl.textContent = `€ ${balance.toLocaleString('pt-BR')}`;
    deps.refreshBaseLevelUi();

    const hasOwned = state.activeProfile.ownedVehicleIds.length > 0;
    if (state.mustEquipFirstVehicle) {
      dom.shopKickerEl.textContent = hasOwned
        ? 'PASSO 2 DE 2 • FROTA INICIAL'
        : 'PASSO 1 DE 2 • PRIMEIRO VEÍCULO';
      dom.shopTitleEl.textContent = hasOwned
        ? 'Equipe sua Primeira Van'
        : 'Compre seu Primeiro Veículo';
      dom.shopSubtitleEl.textContent = hasOwned
        ? 'Agora clique em "Equipar veículo" na sua van para colocá-la na Sede e começar a carregar.'
        : `Você começou com € ${INITIAL_COMPANY_CAPITAL_EUR.toLocaleString('pt-BR')}. Compre a primeira van para iniciar sua transportadora em La Albuera.`;
      dom.btnCloseShop.classList.add('hidden');
    } else {
      dom.shopKickerEl.textContent = 'LOJA DE EQUIPAMENTOS & SEDE';
      dom.shopTitleEl.textContent =
        state.activeShopTab === 'base'
          ? `Evolução da Sede (Nível ${state.activeProfile.baseLevel}/9)`
          : 'Concessionária & Frota';
      dom.shopSubtitleEl.textContent =
        state.activeShopTab === 'base'
          ? 'Evolua sua Sede do Nível 1 ao 9 para abrir novas vagas e desbloquear caminhões médios e carretas.'
          : 'Compre novos veículos (inclusive múltiplas unidades do mesmo modelo) e escolha em qual garagem ou Sede estacionar.';
      dom.btnCloseShop.classList.remove('hidden');
    }

    dom.shopGridEl.innerHTML = '';

    if (state.activeShopTab === 'base') {
      renderBaseUpgradePanel();
      return;
    }

    const totalFleetUsed = state.activeProfile.ownedVehicleIds.length;
    const totalFleetLimit = getTotalFleetSlotLimitAll(
      state.activeProfile.baseLevel,
      state.activeProfile.garages,
    );

    const items =
      state.activeShopTab === 'owned'
        ? VEHICLE_CATALOG.filter((v) => state.activeProfile!.ownedVehicleIds.includes(v.id))
        : VEHICLE_CATALOG.filter((v) => v.category === state.activeShopTab);

    for (const spec of items) {
      const ownedCount = state.activeProfile.ownedVehicleIds.filter((id) => id === spec.id).length;
      const owned = ownedCount > 0;
      const isActive = state.activeProfile.activeVehicleId === spec.id;
      const canAfford = balance >= spec.priceEur;
      const reqBaseLevel = getRequiredBaseLevelForCategory(spec.category);
      const canStoreCat = canCategoryBeStored(
        state.activeProfile.baseLevel,
        state.activeProfile.garages,
        spec.category,
      );
      const levelLocked = !canStoreCat;
      const slotLimit = getTotalFleetSlotLimitForCategory(
        state.activeProfile.baseLevel,
        state.activeProfile.garages,
        spec.category,
      );
      const slotUsed = countOwnedInCategory(spec.category);
      const noSlotLeft = !levelLocked && (slotUsed >= slotLimit || totalFleetUsed >= totalFleetLimit);

      const impInfo = VEHICLE_IMPLEMENTS[spec.implement];
      const cargoTags = impInfo.supportedCargos
        .map(
          (c) =>
            `<span class="shop-cargo-chip">${CARGO_CATEGORIES[c].icon} ${CARGO_CATEGORIES[c].label}</span>`,
        )
        .join('');

      const card = document.createElement('div');
      card.className = `shop-card${isActive ? ' is-active' : ''}`;

      const btnClass = isActive
        ? 'shop-card-btn equipped'
        : owned
          ? 'shop-card-btn equip'
          : 'shop-card-btn';
      const btnText = isActive
        ? `✓ Em uso (${ownedCount}x na frota)`
        : owned
          ? `Equipar veículo (${ownedCount}x na frota)`
          : levelLocked
            ? `🔒 Requer Sede Nv. ${reqBaseLevel} ou Garagem compatível`
            : noSlotLeft
              ? `🔒 Sem vaga (${slotUsed}/${slotLimit}) — Evolua Sede/Garagem`
              : `Comprar • € ${spec.priceEur.toLocaleString('pt-BR')}`;

      const isDisabled = isActive || (!owned && (levelLocked || noSlotLeft || !canAfford));
      const canBuyExtra = owned && !state.mustEquipFirstVehicle && state.activeShopTab !== 'owned';
      const extraDisabled = levelLocked || noSlotLeft || !canAfford;

      card.innerHTML = `
        <div class="shop-card-media">
          <span class="shop-card-badge">${ownedCount > 0 ? `${ownedCount}x • ${spec.badgeText}` : spec.badgeText}</span>
          <img src="${spec.imageUrl}" alt="${spec.name}" />
          <div class="shop-card-fallback hidden">
            ${buildVehicleSilhouetteSvg(spec, state.activeProfile.colorHex)}
            <span>${VEHICLE_CATEGORIES[spec.category].label}</span>
          </div>
        </div>
        <div class="shop-card-body">
          <span class="shop-card-brand">${spec.brand}</span>
          <strong class="shop-card-title">${spec.name}</strong>
          <span class="shop-card-specs">${impInfo.label} • ${spec.capacityKg.toLocaleString('pt-BR')} kg • ${spec.slots} lotes</span>
          <div class="shop-card-tags">${cargoTags}</div>
          <button type="button" class="${btnClass}" data-vehicle-id="${spec.id}" ${isDisabled ? 'disabled' : ''}>${btnText}</button>
          ${
            canBuyExtra
              ? `<button type="button" class="garage-action-btn" data-buy-extra="${spec.id}" ${extraDisabled ? 'disabled' : ''}>${noSlotLeft ? `🔒 Sem vaga (${slotUsed}/${slotLimit})` : `➕ Comprar +1 unidade • € ${spec.priceEur.toLocaleString('pt-BR')}`}</button>`
              : ''
          }
        </div>
      `;

      const img = card.querySelector('img')!;
      const fallback = card.querySelector('.shop-card-fallback')!;
      img.addEventListener('error', () => {
        img.classList.add('hidden');
        fallback.classList.remove('hidden');
      });

      const buyUnit = (): void => {
        if (!state.activeProfile || !world.deliverySystem) return;
        if (levelLocked || noSlotLeft || !canAfford) return;
        if (state.mustEquipFirstVehicle) {
          deps.completeVehiclePurchaseAt(spec, 'base-hq');
          return;
        }
        deps.openGarageAssignModal(spec);
      };

      const extraBtn = card.querySelector<HTMLButtonElement>('[data-buy-extra]');
      extraBtn?.addEventListener('click', buyUnit);

      const actionBtn = card.querySelector<HTMLButtonElement>('.shop-card-btn')!;
      actionBtn.addEventListener('click', () => {
        if (!state.activeProfile || !world.deliverySystem) return;
        if (!owned) {
          buyUnit();
          return;
        }

        // Prevent swapping active vehicle while a route is in progress!
        if (!state.mustEquipFirstVehicle && world.deliverySystem.isRouteInProgress()) {
          showShopAlert(
            '⚠️ Você precisa terminar a rota atual e voltar para a Sede antes de trocar de veículo!',
          );
          return;
        }

        // Equip owned vehicle
        state.activeProfile = {
          ...state.activeProfile,
          activeVehicleId: spec.id,
          savedAt: new Date().toISOString(),
        };
        deps.saveCompanyProfile(state.activeProfile);
        world.deliverySystem.setActiveVehicle(spec);
        world.deliverySystem.setVehicleVisible(true);
        deps.syncOwnedFleetMeshes();
        deps.refreshVehicleSubtitle();
        deps.refreshContinueButton();

        if (state.mustEquipFirstVehicle) {
          state.mustEquipFirstVehicle = false;
          close();
          if (tutorial.isActive() && tutorial.getStep() === 'equip_vehicle') {
            tutorial.setStep('open_load_modal');
          }
          return;
        }

        if (!dom.cargoModalEl.classList.contains('hidden')) {
          deps.openCargoLoadingModal();
        }
        render();
      });

      dom.shopGridEl.appendChild(card);
    }
  };

  const open = (tab?: ShopTab): void => {
    if (state.inMainMenu) return;
    if (tab) {
      state.activeShopTab = tab;
      for (const t of dom.shopTabs) {
        t.classList.toggle('active', t.dataset.shopTab === tab);
      }
    }
    dom.shopAlertBoxEl.classList.add('hidden');
    render();
    dom.shopModalEl.classList.remove('hidden');
    deps.syncBaseLoadCardVisibility();
  };

  dom.btnCloseShop.addEventListener('click', close);
  dom.shopModalEl.addEventListener('click', (e) => {
    if (e.target === dom.shopModalEl) close();
  });

  for (const tab of dom.shopTabs) {
    tab.addEventListener('click', () => {
      const nextTab = tab.dataset.shopTab as ShopTab;
      if (!nextTab) return;
      state.activeShopTab = nextTab;
      for (const t of dom.shopTabs) {
        t.classList.toggle('active', t.dataset.shopTab === nextTab);
      }
      render();
    });
  }

  return { render, open, close, clearTimers };
}
