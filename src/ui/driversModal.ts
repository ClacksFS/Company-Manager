import type { DomRefs } from '../dom';
import type { AppState } from '../state';
import {
  BASE_HQ_LEVELS,
  GARAGE_CONFIGS,
  getGarageSizeLabel,
  getVehicleSpecById,
  VEHICLE_CATEGORIES,
  VEHICLE_IMPLEMENTS,
} from '../types/logistics';
import { PERSON_SILHOUETTE_SVG, renderDriverPortraitHtml } from '../utils/vehicleSilhouette';
import type { WorldSystems } from '../world/mapLoader';
import type { CompanyProfile } from '../world/SaveManager';

export interface DriversModalDeps {
  dom: DomRefs;
  state: AppState;
  world: WorldSystems;
  saveCompanyProfile: (profile: CompanyProfile) => void;
  refreshContinueButton: () => void;
  showLevelUpToast: (title: string, desc: string) => void;
  syncBaseLoadCardVisibility: () => void;
  openFleetMapModal: () => void;
  closeFleetMapModal: () => void;
}

export interface DriversModalController {
  render: () => void;
  open: (initialView?: 'recruit' | 'team') => void;
  close: () => void;
  clearTimers: () => void;
}

export function createDriversModal(deps: DriversModalDeps): DriversModalController {
  const { dom, state, world } = deps;

  let driversAlertTimer: number | null = null;

  const clearTimers = (): void => {
    if (driversAlertTimer !== null) {
      window.clearTimeout(driversAlertTimer);
      driversAlertTimer = null;
    }
  };

  const showDriversAlert = (msg: string): void => {
    if (!dom.driversAlertBoxEl) return;
    dom.driversAlertBoxEl.textContent = msg;
    dom.driversAlertBoxEl.classList.remove('hidden');
    if (driversAlertTimer !== null) window.clearTimeout(driversAlertTimer);
    driversAlertTimer = window.setTimeout(() => {
      dom.driversAlertBoxEl?.classList.add('hidden');
    }, 4200);
  };

  const getGarageDisplayName = (garageId: string): string => {
    if (garageId === 'base-hq') return `Sede ${state.activeProfile?.name ?? 'La Albuera'}`;
    return GARAGE_CONFIGS.find((g) => g.id === garageId)?.name ?? garageId;
  };

  const close = (): void => {
    dom.driversModalEl?.classList.add('hidden');
    deps.syncBaseLoadCardVisibility();
  };

  const render = (): void => {
    if (!state.activeProfile || !world.deliverySystem || !dom.driversBodyEl) return;
    const balance = world.deliverySystem.getMoney();
    const hired = world.driverSystem.getHiredDrivers();
    if (dom.driversBalancePillEl) {
      dom.driversBalancePillEl.textContent = `€ ${balance.toLocaleString('pt-BR')}`;
    }
    if (dom.btnDriversTabToggle) {
      dom.btnDriversTabToggle.textContent =
        state.driversView === 'team' ? '🤝 Contratar Motoristas' : `👥 Minha Equipe (${hired.length})`;
    }
    dom.driversBodyEl.innerHTML = '';

    // === VIEW: MY HIRED DRIVERS TEAM ===
    if (state.driversView === 'team') {
      if (dom.driversModalTitleEl) dom.driversModalTitleEl.textContent = `MINHA EQUIPE (${hired.length})`;
      if (dom.driversModalSubtitleEl) {
        dom.driversModalSubtitleEl.textContent =
          'OS MOTORISTAS CONTRATADOS PEGAM AUTOMATICAMENTE CONTRATOS ACEITOS NO ARMAZÉM DA SEDE';
      }
      if (hired.length === 0) {
        dom.driversBodyEl.innerHTML =
          '<p class="contract-meta">Você ainda não contratou nenhum motorista. Clique em "🤝 Contratar Motoristas" acima para montar sua equipe!</p>';
        return;
      }
      const list = document.createElement('div');
      list.className = 'driver-team-list';
      for (const drv of hired) {
        const spec = getVehicleSpecById(
          state.activeProfile.ownedVehicleIds[drv.vehicleIndex] ?? drv.vehicleSpecId,
        );
        const pct =
          drv.status === 'working' && drv.activeTripTotalSec > 0
            ? Math.round(
                ((drv.activeTripTotalSec - drv.activeTripLeftSec) / drv.activeTripTotalSec) * 100,
              )
            : 0;
        const row = document.createElement('div');
        row.className = 'driver-team-row';
        row.innerHTML = `
          <div class="driver-team-avatar">${PERSON_SILHOUETTE_SVG.replace('class="driver-silhouette-svg"', 'style="width:38px;height:38px"')}</div>
          <div>
            <strong>${drv.name} (${drv.age} anos) • Nv. ${drv.level} • ⭐ ${drv.rating.toFixed(1)}</strong>
            <p class="contract-meta">🏠 ${getGarageDisplayName(drv.garageId)} • 🚐 ${spec.name} • Comissão: <b>${drv.commissionPct}%/entrega</b></p>
            <p class="contract-meta">${drv.status === 'working' ? `🚚 <b>Em rota:</b> ${drv.activeCargoLabel} → ${drv.activeDestinationName} (${pct}% • +€ ${drv.activeNetRewardEur} líquido)` : `☕ ${drv.lastEventText}`}</p>
            ${drv.status === 'working' ? `<div class="driver-team-progress"><div class="driver-team-progress-fill" style="width:${pct}%"></div></div>` : ''}
          </div>
          <div style="text-align:right">
            <strong style="color:#4ade80;font-size:14px">+€ ${drv.totalNetProfitEur.toLocaleString('pt-BR')}</strong>
            <span class="contract-meta" style="display:block">${drv.completedTrips} viagens</span>
          </div>
        `;
        list.appendChild(row);
      }
      dom.driversBodyEl.appendChild(list);
      return;
    }

    // === STEP 1: RECRUIT DRIVERS ===
    if (state.driversView === 'recruit' || !state.hiringCandidate) {
      if (dom.driversModalTitleEl) dom.driversModalTitleEl.textContent = 'CONTRATAR MOTORISTAS';
      if (dom.driversModalSubtitleEl) {
        dom.driversModalSubtitleEl.textContent = 'AGÊNCIA DE RECRUTAMENTO DE MOTORISTAS';
      }

      const candidates = world.driverSystem.getAvailableCandidates();
      if (candidates.length === 0) {
        dom.driversBodyEl.innerHTML =
          '<p class="contract-meta">Todos os motoristas disponíveis na agência já foram contratados!</p>';
        return;
      }

      const grid = document.createElement('div');
      grid.className = 'drivers-cards-grid';
      for (const c of candidates) {
        const expPct = Math.min(100, Math.round((c.experienceYears / 20) * 100));
        const canAfford = balance >= c.hireCostEur;
        const card = document.createElement('div');
        card.className = 'driver-card';
        card.innerHTML = `
          ${renderDriverPortraitHtml(c)}
          <div class="driver-card-body">
            <div class="driver-name-row">
              <strong>${c.name}</strong>
              <span>${c.age} anos</span>
            </div>
            <div>
              <div class="driver-exp-row"><span>Experiência:</span><strong>${c.experienceYears} anos</strong></div>
              <div class="driver-exp-track"><div class="driver-exp-fill" style="width:${expPct}%"></div></div>
            </div>
            <div class="driver-salary-row">
              <span>Comissão: <b>${c.commissionPct}%/entrega</b></span>
              <strong>€ ${c.hireCostEur.toLocaleString('pt-BR')}</strong>
            </div>
            <div class="driver-skills-box" title="Sistema de habilidades será desbloqueado em breve">
              <div class="driver-skill-row"><span>Economia</span><div class="driver-skill-track"><div class="driver-skill-fill" style="width:0%"></div></div></div>
              <div class="driver-skill-row"><span>Pontualidade</span><div class="driver-skill-track"><div class="driver-skill-fill" style="width:0%"></div></div></div>
              <div class="driver-skill-row"><span>Segurança</span><div class="driver-skill-track"><div class="driver-skill-fill" style="width:0%"></div></div></div>
              <div class="driver-skill-row"><span>Longa Distância</span><div class="driver-skill-track"><div class="driver-skill-fill" style="width:0%"></div></div></div>
            </div>
            <button type="button" class="driver-hire-btn" ${!canAfford ? 'disabled' : ''}>
              ${canAfford ? '🤝 CONTRATAR' : `Saldo insuficiente (€ ${c.hireCostEur.toLocaleString('pt-BR')})`}
            </button>
          </div>
        `;
        card.querySelector('button')!.addEventListener('click', () => {
          state.hiringCandidate = c;
          state.hiringGarageId = null;
          state.driversView = 'pick_garage';
          render();
        });
        grid.appendChild(card);
      }
      dom.driversBodyEl.appendChild(grid);
      return;
    }

    // === STEP 2: ASSIGN GARAGE TO DRIVER ===
    if (state.driversView === 'pick_garage') {
      const c = state.hiringCandidate;
      if (dom.driversModalTitleEl) {
        dom.driversModalTitleEl.textContent = 'ATRIBUIR GARAGEM AO MOTORISTA';
      }
      if (dom.driversModalSubtitleEl) {
        dom.driversModalSubtitleEl.textContent = `SELECIONE A GARAGEM BASE PARA ${c.name.toUpperCase()}`;
      }

      const layout = document.createElement('div');
      layout.className = 'driver-assign-layout';

      const leftCard = document.createElement('div');
      leftCard.className = 'driver-card';
      leftCard.innerHTML = `
        ${renderDriverPortraitHtml(c)}
        <div class="driver-card-body">
          <div class="driver-name-row"><strong>${c.name}</strong><span>${c.age} anos</span></div>
          <div class="driver-salary-row"><span>Comissão:</span><strong>${c.commissionPct}%/entrega</strong></div>
          <div class="driver-hired-pill">Passo 2 de 3 • Escolher Garagem</div>
          <button type="button" class="contract-btn" id="btn-drv-step-back-1">← Trocar Motorista</button>
        </div>
      `;
      leftCard.querySelector('#btn-drv-step-back-1')?.addEventListener('click', () => {
        state.driversView = 'recruit';
        state.hiringCandidate = null;
        render();
      });

      const rightWrap = document.createElement('div');
      const grid = document.createElement('div');
      grid.className = 'driver-assign-grid';

      const ownedLocations: Array<{
        id: string;
        name: string;
        subtitle: string;
        levelText: string;
        slotsText: string;
        freeVehiclesCount: number;
      }> = [];

      const baseInfo = BASE_HQ_LEVELS[state.activeProfile.baseLevel];
      const baseMax = baseInfo.vanSlots + baseInfo.mediumSlots + baseInfo.heavySlots;
      const baseVehIndices = state.activeProfile.ownedVehicleIds
        .map((_, idx) => idx)
        .filter((idx) => (state.activeProfile!.vehicleHomes[idx] ?? 'base-hq') === 'base-hq');
      const baseFreeVehs = baseVehIndices.filter(
        (idx) => !world.driverSystem.isVehicleAssigned(idx),
      ).length;
      ownedLocations.push({
        id: 'base-hq',
        name: `Sede ${state.activeProfile.name}`,
        subtitle: 'Matriz • La Albuera',
        levelText: `Nível ${state.activeProfile.baseLevel}/9`,
        slotsText: `${baseVehIndices.length}/${baseMax} ocupadas`,
        freeVehiclesCount: baseFreeVehs,
      });

      for (const g of state.activeProfile.garages.filter((x) => x.owned)) {
        const cfg = GARAGE_CONFIGS.find((item) => item.id === g.id);
        if (!cfg) continue;
        const gVehIndices = state.activeProfile.ownedVehicleIds
          .map((_, idx) => idx)
          .filter((idx) => state.activeProfile!.vehicleHomes[idx] === g.id);
        const gFreeVehs = gVehIndices.filter(
          (idx) => !world.driverSystem.isVehicleAssigned(idx),
        ).length;
        ownedLocations.push({
          id: g.id,
          name: cfg.name,
          subtitle: cfg.district,
          levelText: getGarageSizeLabel(g.sizeLevel),
          slotsText: `${gVehIndices.length}/${g.slotsCount} ocupadas`,
          freeVehiclesCount: gFreeVehs,
        });
      }

      for (const loc of ownedLocations) {
        const gCard = document.createElement('div');
        gCard.className = 'driver-target-card';
        gCard.innerHTML = `
          <span class="driver-target-badge">${loc.freeVehiclesCount > 0 ? `${loc.freeVehiclesCount} veículo(s) sem motorista` : 'Sem veículo livre'}</span>
          <strong>🏠 ${loc.name}</strong>
          <span class="contract-meta">${loc.subtitle}</span>
          <div class="driver-target-stats">
            <div><span>Vagas:</span><b>${loc.slotsText}</b></div>
            <div><span>Porte:</span><b>${loc.levelText}</b></div>
            <div><span>Custo transferência:</span><b style="color:#4ade80">Grátis</b></div>
          </div>
          <button type="button" class="driver-hire-btn" ${loc.freeVehiclesCount === 0 ? 'disabled' : ''}>
            ${loc.freeVehiclesCount > 0 ? 'DESIGNAR PARA ESTA GARAGEM' : 'Sem veículo disponível'}
          </button>
        `;
        gCard.querySelector('button')!.addEventListener('click', () => {
          state.hiringGarageId = loc.id;
          state.driversView = 'pick_vehicle';
          render();
        });
        grid.appendChild(gCard);
      }

      rightWrap.appendChild(grid);
      layout.append(leftCard, rightWrap);
      dom.driversBodyEl.appendChild(layout);
      return;
    }

    // === STEP 3: ASSIGN VEHICLE IN THAT GARAGE TO DRIVER ===
    if (state.driversView === 'pick_vehicle' && state.hiringGarageId) {
      const c = state.hiringCandidate;
      const gName = getGarageDisplayName(state.hiringGarageId);
      if (dom.driversModalTitleEl) {
        dom.driversModalTitleEl.textContent = 'ATRIBUIR VEÍCULO AO MOTORISTA';
      }
      if (dom.driversModalSubtitleEl) {
        dom.driversModalSubtitleEl.textContent = `SELECIONE UM VEÍCULO DISPONÍVEL EM ${gName.toUpperCase()} PARA ${c.name.toUpperCase()}`;
      }

      const layout = document.createElement('div');
      layout.className = 'driver-assign-layout';

      const leftCard = document.createElement('div');
      leftCard.className = 'driver-card';
      leftCard.innerHTML = `
        ${renderDriverPortraitHtml(c)}
        <div class="driver-card-body">
          <div class="driver-name-row"><strong>${c.name}</strong><span>${c.age} anos</span></div>
          <div class="driver-hired-pill">✓ CONTRATADO!</div>
          <div class="driver-salary-row"><span>Experiência:</span><strong>${c.experienceYears} anos</strong></div>
          <div class="driver-salary-row"><span>Comissão:</span><strong>${c.commissionPct}%/entrega</strong></div>
          <div class="driver-salary-row"><span>Garagem:</span><strong style="color:#7dd3fc">${gName}</strong></div>
          <button type="button" class="contract-btn" id="btn-drv-step-back-2">← Trocar Garagem</button>
        </div>
      `;
      leftCard.querySelector('#btn-drv-step-back-2')?.addEventListener('click', () => {
        state.driversView = 'pick_garage';
        render();
      });

      const rightWrap = document.createElement('div');
      const grid = document.createElement('div');
      grid.className = 'driver-assign-grid';

      const freeVehicleIndices = state.activeProfile.ownedVehicleIds
        .map((_, idx) => idx)
        .filter(
          (idx) =>
            (state.activeProfile!.vehicleHomes[idx] ?? 'base-hq') === state.hiringGarageId &&
            !world.driverSystem.isVehicleAssigned(idx),
        );

      for (const vIdx of freeVehicleIndices) {
        const specId = state.activeProfile.ownedVehicleIds[vIdx];
        const spec = getVehicleSpecById(specId);
        const imp = VEHICLE_IMPLEMENTS[spec.implement];
        const vCard = document.createElement('div');
        vCard.className = 'driver-target-card';
        vCard.innerHTML = `
          <span class="driver-target-badge">DISPONÍVEL - ${gName}</span>
          <div class="driver-veh-thumb">
            <img src="${spec.imageUrl}" alt="${spec.name}" onerror="this.style.display='none'" />
          </div>
          <strong>${spec.name}</strong>
          <span class="contract-meta">${spec.brand} • ${VEHICLE_CATEGORIES[spec.category].label}</span>
          <div class="driver-target-stats">
            <div><span>Implemento:</span><b>${imp.label}</b></div>
            <div><span>Capacidade:</span><b>${spec.capacityKg.toLocaleString('pt-BR')} kg</b></div>
            <div><span>Lotes:</span><b>${spec.slots} cargas</b></div>
          </div>
          <button type="button" class="driver-hire-btn">ATRIBUIR MOTORISTA</button>
        `;
        vCard.querySelector('button')!.addEventListener('click', () => {
          if (!state.activeProfile || !world.deliverySystem || !state.hiringCandidate || !state.hiringGarageId) {
            return;
          }
          if (!world.deliverySystem.spendMoney(state.hiringCandidate.hireCostEur)) {
            showDriversAlert('Saldo insuficiente para concluir a contratação.');
            return;
          }
          const hiredName = state.hiringCandidate.name;
          world.driverSystem.hireDriver(state.hiringCandidate, state.hiringGarageId, vIdx, spec.id);
          state.activeProfile = {
            ...state.activeProfile,
            money: world.deliverySystem.getMoney(),
            hiredDrivers: world.driverSystem.getHiredDrivers(),
            savedAt: new Date().toISOString(),
          };
          deps.saveCompanyProfile(state.activeProfile);
          deps.refreshContinueButton();
          deps.showLevelUpToast(
            `${hiredName} contratado!`,
            `Alocado em ${gName} com ${spec.name}. Ele pegará contratos aceitos automaticamente!`,
          );
          state.hiringCandidate = null;
          state.hiringGarageId = null;
          state.driversView = 'team';
          render();
        });
        grid.appendChild(vCard);
      }

      rightWrap.appendChild(grid);
      layout.append(leftCard, rightWrap);
      dom.driversBodyEl.appendChild(layout);
    }
  };

  const open = (initialView: 'recruit' | 'team' = 'recruit'): void => {
    if (state.inMainMenu) return;
    state.driversView = initialView;
    state.hiringCandidate = null;
    state.hiringGarageId = null;
    deps.closeFleetMapModal();
    dom.driversAlertBoxEl?.classList.add('hidden');
    render();
    dom.driversModalEl?.classList.remove('hidden');
    deps.syncBaseLoadCardVisibility();
  };

  dom.btnOpenDriversFromFleet?.addEventListener('click', () => open('recruit'));
  dom.btnCloseDrivers?.addEventListener('click', close);
  dom.btnDriversBackFleet?.addEventListener('click', () => {
    close();
    deps.openFleetMapModal();
  });
  dom.btnDriversTabToggle?.addEventListener('click', () => {
    state.driversView = state.driversView === 'team' ? 'recruit' : 'team';
    state.hiringCandidate = null;
    state.hiringGarageId = null;
    render();
  });
  dom.driversModalEl?.addEventListener('click', (e) => {
    if (e.target === dom.driversModalEl) close();
  });

  return { render, open, close, clearTimers };
}
