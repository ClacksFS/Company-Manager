import type { DomRefs } from '../dom';
import type { AppState, ShopTab } from '../state';
import {
  BASE_HQ_LEVELS,
  canCategoryBeStored,
  CARGO_CATEGORIES,
  createDefaultVehicleUpgrade,
  GARAGE_CONFIGS,
  getBaseVehicleId,
  getRequiredBaseLevelForCategory,
  getTotalFleetSlotLimitAll,
  getTotalFleetSlotLimitForCategory,
  getVehicleSpecById,
  getVehicleUpgradeBonusPct,
  getVehicleUpgradeCost,
  INITIAL_COMPANY_CAPITAL_EUR,
  VEHICLE_CATALOG,
  VEHICLE_CATEGORIES,
  VEHICLE_IMPLEMENTS,
  type BaseHqLevel,
  type FleetVehicleSpec,
  type VehicleCategory,
  type VehicleUpgradeLevel,
} from '../types/logistics';
import { getPlayerLicenseFromSkills } from '../types/skills';
import { buildVehicleSilhouetteSvg } from '../utils/vehicleSilhouette';
import {
  canDriverOperateCategory,
  getRequiredLicenseForCategory,
} from '../world/DriverSystem';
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
    const playerLicense = getPlayerLicenseFromSkills(state.activeProfile.skillLevels ?? {});

    // === TAB: MINHA FROTA (individual owned units with Equip + Sell) ===
    if (state.activeShopTab === 'owned') {
      if (state.activeProfile.ownedVehicleIds.length === 0) {
        dom.shopGridEl.innerHTML =
          '<p class="contract-meta">Você ainda não possui veículos. Compre sua primeira van na Concessionária!</p>';
        return;
      }
      const inRoute = world.deliverySystem.isRouteInProgress();
      state.activeProfile.ownedVehicleIds.forEach((vid, idx) => {
        const spec = getVehicleSpecById(vid);
        const homeId = state.activeProfile!.vehicleHomes[idx] ?? 'base-hq';
        const homeName =
          homeId === 'base-hq'
            ? `Sede ${state.activeProfile!.name}`
            : (GARAGE_CONFIGS.find((g) => g.id === homeId)?.name ?? homeId);
        const isActive = state.activeProfile!.activeVehicleId === spec.id;
        const playerCanDrive = canDriverOperateCategory(playerLicense, spec.category);
        const reqPlayerLic = getRequiredLicenseForCategory(spec.category);
        const assignedDrv = world.driverSystem.getHiredDrivers().find((d) => d.vehicleIndex === idx);
        const sellPriceEur = Math.max(150, Math.round(spec.priceEur * 0.7));
        const isLastVehicle = state.activeProfile!.ownedVehicleIds.length <= 1;
        const canSell = !isLastVehicle && !assignedDrv && !(isActive && inRoute);
        const sellBlockReason = isLastVehicle
          ? 'Você precisa manter pelo menos 1 veículo'
          : assignedDrv
            ? `Troque o motorista ${assignedDrv.name} antes de vender`
            : isActive && inRoute
              ? 'Termine a rota atual antes de vender'
              : '';

        const impInfo = VEHICLE_IMPLEMENTS[spec.implement];
        const upg =
          state.activeProfile!.vehicleUpgrades?.[idx] ?? createDefaultVehicleUpgrade();
        const spdNext = upg.speedLevel < 3 ? ((upg.speedLevel + 1) as 1 | 2 | 3) : null;
        const capNext = upg.capacityLevel < 3 ? ((upg.capacityLevel + 1) as 1 | 2 | 3) : null;
        const spdCost = spdNext ? getVehicleUpgradeCost(spec, spdNext) : 0;
        const capCost = capNext ? getVehicleUpgradeCost(spec, capNext) : 0;
        const effCapKg = Math.round(
          spec.capacityKg * (1 + getVehicleUpgradeBonusPct(upg.capacityLevel) / 100),
        );

        const card = document.createElement('div');
        card.className = `shop-card${isActive ? ' is-active' : ''}`;
        card.innerHTML = `
          <div class="shop-card-media">
            <span class="shop-card-badge">#${idx + 1} • ${homeName}</span>
            <img src="${spec.imageUrl}" alt="${spec.name}" />
            <div class="shop-card-fallback hidden">
              ${buildVehicleSilhouetteSvg(spec, state.activeProfile!.colorHex)}
              <span>${VEHICLE_CATEGORIES[spec.category].label}</span>
            </div>
          </div>
          <div class="shop-card-body">
            <span class="shop-card-brand">${spec.brand}${assignedDrv ? ` • 👤 ${assignedDrv.name}` : ''}</span>
            <strong class="shop-card-title">${spec.name}</strong>
            <span class="shop-card-specs">${impInfo.label} • ${effCapKg.toLocaleString('pt-BR')} kg • ${spec.slots} lotes</span>
            <div style="display:flex;flex-direction:column;gap:5px;padding:7px 8px;border-radius:9px;background:rgba(15,23,42,0.65);border:1px solid rgba(148,163,184,0.14);font-size:11px;">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
                <span>⚡ Velocidade Nv.${upg.speedLevel}/3 (+${getVehicleUpgradeBonusPct(upg.speedLevel)}%)</span>
                <button type="button" class="contract-btn" data-upg-speed="${idx}" ${!spdNext || balance < spdCost ? 'disabled' : ''} style="padding:3px 7px;font-size:10.5px;">
                  ${spdNext ? `+3% • €${spdCost}` : 'MAX'}
                </button>
              </div>
              <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
                <span>📦 Capacidade Nv.${upg.capacityLevel}/3 (+${getVehicleUpgradeBonusPct(upg.capacityLevel)}%)</span>
                <button type="button" class="contract-btn" data-upg-cap="${idx}" ${!capNext || balance < capCost ? 'disabled' : ''} style="padding:3px 7px;font-size:10.5px;">
                  ${capNext ? `+3% • €${capCost}` : 'MAX'}
                </button>
              </div>
              <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;opacity:0.55;">
                <span>🧩 Melhoria Futura (0/3)</span>
                <span>Em breve</span>
              </div>
            </div>
            <button type="button" class="shop-card-btn ${isActive ? 'equipped' : 'equip'}" data-equip-unit="${idx}" ${isActive || !playerCanDrive ? 'disabled' : ''}>
              ${isActive ? '✓ Em uso por você' : playerCanDrive ? 'Equipar veículo' : `🔒 Requer sua CNH ${reqPlayerLic} (Árvore H)`}
            </button>
            <button type="button" class="garage-action-btn" data-sell-unit="${idx}" ${canSell ? '' : `disabled title="${sellBlockReason}"`} style="border-color:rgba(239,68,68,0.45);color:#fca5a5;">
              ${canSell ? `💰 Vender • +€ ${sellPriceEur.toLocaleString('pt-BR')}` : `🔒 ${sellBlockReason}`}
            </button>
          </div>
        `;
        const img = card.querySelector('img')!;
        const fallback = card.querySelector('.shop-card-fallback')!;
        const showFallback = (): void => {
          img.classList.add('hidden');
          fallback.classList.remove('hidden');
        };
        img.addEventListener('error', showFallback);
        if (img.complete && img.naturalWidth === 0) showFallback();

        card.querySelector(`[data-equip-unit="${idx}"]`)?.addEventListener('click', () => {
          if (!state.activeProfile || !world.deliverySystem || !playerCanDrive) return;
          if (world.deliverySystem.isRouteInProgress()) {
            showShopAlert('⚠️ Termine a rota atual e volte à Sede antes de trocar de veículo!');
            return;
          }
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
          render();
        });

        card.querySelector(`[data-upg-speed="${idx}"]`)?.addEventListener('click', () => {
          if (!spdNext || !state.activeProfile || !world.deliverySystem) return;
          if (!world.deliverySystem.spendMoney(spdCost)) return;
          const nextUpgrades = state.activeProfile.ownedVehicleIds.map(
            (_, uIdx) => state.activeProfile!.vehicleUpgrades?.[uIdx] ?? createDefaultVehicleUpgrade(),
          );
          nextUpgrades[idx] = { ...nextUpgrades[idx], speedLevel: spdNext as VehicleUpgradeLevel };
          state.activeProfile = {
            ...state.activeProfile,
            money: world.deliverySystem.getMoney(),
            vehicleUpgrades: nextUpgrades,
            savedAt: new Date().toISOString(),
          };
          deps.saveCompanyProfile(state.activeProfile);
          deps.syncOwnedFleetMeshes();
          render();
        });

        card.querySelector(`[data-upg-cap="${idx}"]`)?.addEventListener('click', () => {
          if (!capNext || !state.activeProfile || !world.deliverySystem) return;
          if (!world.deliverySystem.spendMoney(capCost)) return;
          const nextUpgrades = state.activeProfile.ownedVehicleIds.map(
            (_, uIdx) => state.activeProfile!.vehicleUpgrades?.[uIdx] ?? createDefaultVehicleUpgrade(),
          );
          nextUpgrades[idx] = { ...nextUpgrades[idx], capacityLevel: capNext as VehicleUpgradeLevel };
          state.activeProfile = {
            ...state.activeProfile,
            money: world.deliverySystem.getMoney(),
            vehicleUpgrades: nextUpgrades,
            savedAt: new Date().toISOString(),
          };
          deps.saveCompanyProfile(state.activeProfile);
          deps.syncOwnedFleetMeshes();
          render();
        });

        card.querySelector(`[data-sell-unit="${idx}"]`)?.addEventListener('click', () => {
          if (!canSell || !state.activeProfile || !world.deliverySystem) return;
          const nextIds = [...state.activeProfile.ownedVehicleIds];
          const nextHomes = [...state.activeProfile.vehicleHomes];
          const nextUpgrades = state.activeProfile.ownedVehicleIds.map(
            (_, uIdx) => state.activeProfile!.vehicleUpgrades?.[uIdx] ?? createDefaultVehicleUpgrade(),
          );
          nextIds.splice(idx, 1);
          nextHomes.splice(idx, 1);
          nextUpgrades.splice(idx, 1);
          world.driverSystem.shiftVehicleIndicesAfterSale(idx);
          world.deliverySystem.addMoney(sellPriceEur);

          const nextActiveId =
            state.activeProfile.activeVehicleId && nextIds.includes(state.activeProfile.activeVehicleId)
              ? state.activeProfile.activeVehicleId
              : (nextIds[0] ?? null);
          state.activeProfile = {
            ...state.activeProfile,
            money: world.deliverySystem.getMoney(),
            ownedVehicleIds: nextIds,
            vehicleHomes: nextHomes,
            vehicleUpgrades: nextUpgrades,
            activeVehicleId: nextActiveId,
            savedAt: new Date().toISOString(),
          };
          if (nextActiveId) {
            world.deliverySystem.setActiveVehicle(getVehicleSpecById(nextActiveId));
          }
          deps.saveCompanyProfile(state.activeProfile);
          deps.syncOwnedFleetMeshes();
          deps.refreshVehicleSubtitle();
          deps.refreshContinueButton();
          showShopAlert(`💰 ${spec.name} vendido por +€ ${sellPriceEur.toLocaleString('pt-BR')}!`);
          render();
        });

        dom.shopGridEl.appendChild(card);
      });
      return;
    }

    const items = VEHICLE_CATALOG.filter((v) => v.category === state.activeShopTab);

    for (const spec of items) {
      const ownedMatches = state.activeProfile.ownedVehicleIds.filter(
        (id) => getBaseVehicleId(id) === spec.id,
      );
      const ownedCount = ownedMatches.length;
      const owned = ownedCount > 0;
      const isActive =
        state.activeProfile.activeVehicleId !== null &&
        getBaseVehicleId(state.activeProfile.activeVehicleId) === spec.id;
      const playerCanDrive = canDriverOperateCategory(playerLicense, spec.category);
      const reqPlayerLic = getRequiredLicenseForCategory(spec.category);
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

      const allowedImps = VEHICLE_CATEGORIES[spec.category].allowedImplements;
      const implementTags = allowedImps
        .map((impKey) => {
          const info = VEHICLE_IMPLEMENTS[impKey];
          const firstCargo = CARGO_CATEGORIES[info.supportedCargos[0]];
          return `<span class="shop-cargo-chip">${firstCargo.icon} ${info.label}</span>`;
        })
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
          ? playerCanDrive
            ? `Equipar veículo (${ownedCount}x na frota)`
            : `🔒 Equipar requer CNH ${reqPlayerLic} (Árvore H)`
          : levelLocked
            ? `🔒 Requer Sede Nv. ${reqBaseLevel} ou Garagem compatível`
            : noSlotLeft
              ? `🔒 Sem vaga (${slotUsed}/${slotLimit}) — Evolua Sede/Garagem`
              : !canAfford
                ? `🔒 Saldo insuficiente (€ ${spec.priceEur.toLocaleString('pt-BR')})`
                : `Comprar • € ${spec.priceEur.toLocaleString('pt-BR')}`;

      const isDisabled =
        isActive ||
        (owned && !playerCanDrive) ||
        (!owned && (levelLocked || noSlotLeft || !canAfford));
      const canBuyExtra = owned && !state.mustEquipFirstVehicle;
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
          <span class="shop-card-specs">Chassi configurável • ${spec.capacityKg.toLocaleString('pt-BR')} kg • ${spec.slots} lotes</span>
          <div class="shop-card-tags">${implementTags}</div>
          <button type="button" class="${btnClass}" data-vehicle-id="${spec.id}" ${isDisabled ? 'disabled' : ''}>${btnText}</button>
          ${
            canBuyExtra
              ? `<button type="button" class="garage-action-btn" data-buy-extra="${spec.id}" ${extraDisabled ? 'disabled' : ''}>${noSlotLeft ? `🔒 Sem vaga (${slotUsed}/${slotLimit})` : `➕ Comprar outra carroceria • € ${spec.priceEur.toLocaleString('pt-BR')}`}</button>`
              : ''
          }
        </div>
      `;

      const img = card.querySelector('img')!;
      const fallback = card.querySelector('.shop-card-fallback')!;
      const showFallback = (): void => {
        img.classList.add('hidden');
        fallback.classList.remove('hidden');
      };
      img.addEventListener('error', showFallback);
      if (img.complete && img.naturalWidth === 0) showFallback();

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
        if (!playerCanDrive) {
          showShopAlert(
            `🪪 Você precisa da CNH ${reqPlayerLic} na Árvore de Habilidades (H) para dirigir ${spec.name}!`,
          );
          return;
        }

        // Prevent swapping active vehicle while a route is in progress!
        if (!state.mustEquipFirstVehicle && world.deliverySystem.isRouteInProgress()) {
          showShopAlert(
            '⚠️ Você precisa terminar a rota atual e voltar para a Sede antes de trocar de veículo!',
          );
          return;
        }

        // Equip owned vehicle (exact configured variant owned by player)
        const targetVehicleId = ownedMatches[0] ?? spec.id;
        const targetSpec = getVehicleSpecById(targetVehicleId);
        state.activeProfile = {
          ...state.activeProfile,
          activeVehicleId: targetSpec.id,
          savedAt: new Date().toISOString(),
        };
        deps.saveCompanyProfile(state.activeProfile);
        world.deliverySystem.setActiveVehicle(targetSpec);
        world.deliverySystem.setVehicleVisible(true);
        deps.syncOwnedFleetMeshes();
        deps.refreshVehicleSubtitle();
        deps.refreshContinueButton();

        if (state.mustEquipFirstVehicle) {
          state.mustEquipFirstVehicle = false;
          close();
          if (tutorial.isActive() && tutorial.getStep() === 'equip_vehicle') {
            tutorial.setStep('tour_hud_top');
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
