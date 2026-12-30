import type { DomRefs } from '../dom';
import type { SceneContext } from '../scene';
import type { AppState } from '../state';
import {
  BASE_HQ_LEVELS,
  getVehicleSpecById,
  type BaseHqLevel,
  type VehicleCategory,
} from '../types/logistics';
import type { CameraMode } from '../world/CameraController';
import { getWarehouseCapacity } from '../world/ContractConfig';
import type { WorldSystems } from '../world/mapLoader';
import type { CompanyProfile } from '../world/SaveManager';

export interface BaseUpgradeModalDeps {
  dom: DomRefs;
  state: AppState;
  sceneCtx: SceneContext;
  world: WorldSystems;
  saveCompanyProfile: (profile: CompanyProfile) => void;
  refreshBaseLevelUi: () => void;
  refreshContractsAndLevelHud: () => void;
  refreshContinueButton: () => void;
  syncBaseLoadCardVisibility: () => void;
  openGarageManagerModal: (garageId?: string) => void;
  setCameraMode: (mode: CameraMode) => void;
}

export interface BaseUpgradeModalController {
  render: () => void;
  open: () => void;
  close: () => void;
}

const HQ_PREVIEW_SVG = `<svg viewBox="0 0 84 58" fill="none" xmlns="http://www.w3.org/2000/svg">
  <rect x="6" y="12" width="46" height="38" rx="2" fill="#334155" stroke="#64748b" stroke-width="1.5"/>
  <rect x="6" y="12" width="46" height="6" fill="#f59e0b"/>
  <rect x="52" y="22" width="26" height="28" rx="2" fill="#1e293b" stroke="#64748b" stroke-width="1.5"/>
  <rect x="52" y="22" width="26" height="4.5" fill="#f59e0b"/>
  <rect x="12" y="26" width="10" height="24" rx="1" fill="#0f172a"/>
  <rect x="25" y="26" width="10" height="24" rx="1" fill="#0f172a"/>
  <rect x="38" y="26" width="10" height="24" rx="1" fill="#0f172a"/>
  <rect x="57" y="30" width="16" height="8" rx="1" fill="#38bdf8" fill-opacity="0.6"/>
  <line x1="2" y1="51" x2="82" y2="51" stroke="#94a3b8" stroke-width="2" stroke-linecap="round"/>
</svg>`;

export function createBaseUpgradeModal(deps: BaseUpgradeModalDeps): BaseUpgradeModalController {
  const { dom, state, sceneCtx, world } = deps;

  let previewLevel: BaseHqLevel = 1;

  const countOwnedInCategoryAtBase = (category: VehicleCategory): number => {
    if (!state.activeProfile) return 0;
    return state.activeProfile.ownedVehicleIds.filter((id, idx) => {
      const home = state.activeProfile!.vehicleHomes[idx] ?? 'base-hq';
      return home === 'base-hq' && getVehicleSpecById(id).category === category;
    }).length;
  };

  const close = (): void => {
    dom.baseUpgradeModalEl?.classList.add('hidden');
    deps.syncBaseLoadCardVisibility();
  };

  const render = (): void => {
    if (!state.activeProfile || !world.deliverySystem || !dom.baseModalDetailEl) return;
    const profile = state.activeProfile;
    const currentLvl = profile.baseLevel;
    const balance = world.deliverySystem.getMoney();
    const curInfo = BASE_HQ_LEVELS[currentLvl];
    const totalBaseSlots = curInfo.vanSlots + curInfo.mediumSlots + curInfo.heavySlots;
    const stationedAtBase = profile.ownedVehicleIds.filter(
      (_, idx) => (profile.vehicleHomes[idx] ?? 'base-hq') === 'base-hq',
    ).length;
    const wh = world.contractSystem?.getWarehouseStats() ?? {
      used: 0,
      capacity: getWarehouseCapacity(currentLvl, profile.companyLevel),
    };

    // Update top bar stats
    if (dom.baseModalBalanceEl) {
      dom.baseModalBalanceEl.textContent = `€ ${balance.toLocaleString('pt-BR')}`;
    }
    if (dom.baseModalLevelStatEl) {
      dom.baseModalLevelStatEl.textContent = `${currentLvl}/9`;
    }
    if (dom.baseModalSlotsStatEl) {
      dom.baseModalSlotsStatEl.textContent = `${stationedAtBase}/${totalBaseSlots}`;
    }
    if (dom.baseModalWhStatEl) {
      dom.baseModalWhStatEl.textContent = `${wh.used}/${wh.capacity}`;
    }

    // 1. Render Left Sidebar List (Levels 1..9)
    const allLevels: BaseHqLevel[] = [1, 2, 3, 4, 5, 6, 7, 8, 9];
    if (dom.baseModalLevelsListEl) {
      dom.baseModalLevelsListEl.innerHTML = '';
      for (const lvl of allLevels) {
        const info = BASE_HQ_LEVELS[lvl];
        const isCurrent = lvl === currentLvl;
        const isReached = lvl <= currentLvl;
        const isSelected = lvl === previewLevel;
        const row = document.createElement('button');
        row.type = 'button';
        row.className = `gm-list-row${isSelected ? ' selected' : ''}`;
        row.innerHTML = `
          <span class="gm-list-num">${lvl}</span>
          <span class="gm-list-name">${info.name}</span>
          <span class="gm-list-tag">${isCurrent ? 'Atual' : isReached ? '✓' : '🔒'}</span>
        `;
        row.addEventListener('click', () => {
          previewLevel = lvl;
          render();
        });
        dom.baseModalLevelsListEl.appendChild(row);
      }
    }

    // 2. Render Right Main Panel for the selected preview level
    dom.baseModalDetailEl.innerHTML = '';
    const viewInfo = BASE_HQ_LEVELS[previewLevel];
    const nextLvl = currentLvl < 9 ? ((currentLvl + 1) as BaseHqLevel) : null;
    const nextInfo = nextLvl ? BASE_HQ_LEVELS[nextLvl] : null;
    const previewWhCap = getWarehouseCapacity(previewLevel, profile.companyLevel);

    const vanOwned = countOwnedInCategoryAtBase('furgao');
    const medOwned = countOwnedInCategoryAtBase('caminhao_medio');
    const heavyOwned = countOwnedInCategoryAtBase('carreta');

    const statusBadge =
      previewLevel === currentLvl
        ? '<span class="gm-status-pill">● Nível Atual da Sede</span>'
        : previewLevel < currentLvl
          ? '<span class="gm-status-pill">✓ Nível Concluído</span>'
          : `<span class="gm-status-pill for-sale">🔒 Próximo Marco • € ${viewInfo.upgradeCostEur.toLocaleString('pt-BR')}</span>`;

    // Top HQ Banner Card
    const infoCard = document.createElement('div');
    infoCard.className = 'gm-info-card';
    infoCard.innerHTML = `
      <div class="gm-info-card-head">Sede ${profile.name} — Nível ${previewLevel}: ${viewInfo.name}</div>
      <div class="gm-info-card-body">
        <div class="gm-garage-thumb">
          ${HQ_PREVIEW_SVG}
          <span>Sede Nível ${previewLevel}/9</span>
        </div>
        <div class="gm-info-meta">
          ${statusBadge}
          <span class="contract-meta">${viewInfo.description}</span>
          <div class="gm-info-specs">
            <span>🅿️ Total de Vagas: <b>${viewInfo.vanSlots + viewInfo.mediumSlots + viewInfo.heavySlots} vagas</b></span>
            <span>📦 Armazém: <b>${previewWhCap} contratos</b></span>
          </div>
        </div>
      </div>
    `;
    dom.baseModalDetailEl.appendChild(infoCard);

    // 4 Capacity Tiles matching the clean industrial look
    const capLabel = document.createElement('div');
    capLabel.className = 'garage-mgr-section-label';
    capLabel.style.marginBottom = '0';
    capLabel.textContent = `Capacidade no Nível ${previewLevel}`;
    dom.baseModalDetailEl.appendChild(capLabel);

    const slotsGrid = document.createElement('div');
    slotsGrid.className = 'bm-slots-grid';
    slotsGrid.innerHTML = `
      <div class="bm-slot-tile unlocked">
        <span>🚐 Vagas de Vans</span>
        <strong>${vanOwned} / ${viewInfo.vanSlots}</strong>
        <small>Liberado desde Nv. 1</small>
      </div>
      <div class="bm-slot-tile${viewInfo.mediumSlots > 0 ? ' unlocked' : ''}">
        <span>🚚 Caminhões Médios</span>
        <strong>${medOwned} / ${viewInfo.mediumSlots}</strong>
        <small>${viewInfo.mediumSlots > 0 ? 'Desbloqueado' : '🔒 Requer Nv. 4'}</small>
      </div>
      <div class="bm-slot-tile${viewInfo.heavySlots > 0 ? ' unlocked' : ''}">
        <span>🚛 Carretas Pesadas</span>
        <strong>${heavyOwned} / ${viewInfo.heavySlots}</strong>
        <small>${viewInfo.heavySlots > 0 ? 'Desbloqueado' : '🔒 Requer Nv. 7'}</small>
      </div>
      <div class="bm-slot-tile unlocked">
        <span>📦 Armazém da Sede</span>
        <strong>${previewWhCap}</strong>
        <small>Contratos simultâneos</small>
      </div>
    `;
    dom.baseModalDetailEl.appendChild(slotsGrid);

    // Next Upgrade Action Box
    const upgradeBox = document.createElement('div');
    upgradeBox.className = 'bm-next-upgrade-box';
    upgradeBox.innerHTML = `
      <div>
        <h3>${nextInfo ? `Próximo Upgrade: Nível ${nextInfo.level} — ${nextInfo.name}` : '🏆 Sede no Nível Máximo (9/9)!'}</h3>
        <p>${nextInfo ? nextInfo.description : 'Você desbloqueou todas as 9 vagas da Sede (3 Vans, 3 Caminhões Médios e 3 Carretas Pesadas).'}</p>
      </div>
      ${
        nextInfo
          ? `<button type="button" class="gm-action-btn primary" style="flex:0 0 auto" id="btn-base-evolve-now" ${balance < nextInfo.upgradeCostEur ? 'disabled' : ''}>⬆️ Evoluir para Nv. ${nextInfo.level} • € ${nextInfo.upgradeCostEur.toLocaleString('pt-BR')}</button>`
          : ''
      }
    `;

    upgradeBox.querySelector('#btn-base-evolve-now')?.addEventListener('click', () => {
      if (!state.activeProfile || !world.deliverySystem || !nextInfo) return;
      if (!world.deliverySystem.spendMoney(nextInfo.upgradeCostEur)) return;
      const nextProfile: CompanyProfile = {
        ...state.activeProfile,
        money: world.deliverySystem.getMoney(),
        baseLevel: nextInfo.level,
        savedAt: new Date().toISOString(),
      };
      state.activeProfile = nextProfile;
      deps.saveCompanyProfile(nextProfile);
      world.deliverySystem.setBaseLevel(nextInfo.level);
      world.contractSystem?.setBaseLevel(nextInfo.level);
      deps.refreshBaseLevelUi();
      deps.refreshContractsAndLevelHud();
      deps.refreshContinueButton();
      previewLevel = nextInfo.level;
      render();
    });
    dom.baseModalDetailEl.appendChild(upgradeBox);

    // Bottom Action Bar
    const actionsBar = document.createElement('div');
    actionsBar.className = 'gm-actions-bar';

    const btnTravel = document.createElement('button');
    btnTravel.type = 'button';
    btnTravel.className = 'gm-action-btn';
    btnTravel.textContent = '👁️ Viajar para a Sede';
    btnTravel.addEventListener('click', () => {
      const [bx, bz] = world.deliverySystem!.getBasePosition();
      close();
      deps.setCameraMode('overview');
      sceneCtx.cameraController.focusOnPoint(bx, bz, 95, 0.85);
    });

    const btnGarages = document.createElement('button');
    btnGarages.type = 'button';
    btnGarages.className = 'gm-action-btn';
    btnGarages.textContent = '🏠 Gerenciar Garagens';
    btnGarages.addEventListener('click', () => {
      close();
      deps.openGarageManagerModal('base-hq');
    });

    actionsBar.append(btnTravel, btnGarages);
    dom.baseModalDetailEl.appendChild(actionsBar);
  };

  const open = (): void => {
    if (state.inMainMenu) return;
    const cur = state.activeProfile?.baseLevel ?? 1;
    previewLevel = cur < 9 ? ((cur + 1) as BaseHqLevel) : cur;
    render();
    dom.baseUpgradeModalEl?.classList.remove('hidden');
    deps.syncBaseLoadCardVisibility();
  };

  dom.btnCloseBaseModal?.addEventListener('click', close);
  dom.btnBaseModalBack?.addEventListener('click', () => {
    close();
    deps.openGarageManagerModal('base-hq');
  });
  dom.baseUpgradeModalEl?.addEventListener('click', (e) => {
    if (e.target === dom.baseUpgradeModalEl) close();
  });

  return { render, open, close };
}
