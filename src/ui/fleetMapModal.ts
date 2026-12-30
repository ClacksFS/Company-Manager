import type { DomRefs } from '../dom';
import type { SceneContext } from '../scene';
import type { AppState } from '../state';
import {
  BASE_HQ_LEVELS,
  GARAGE_CONFIGS,
  getGarageMaxSlots,
  getGarageSizeLabel,
  getGarageSlotTierLabel,
  getTotalFleetSlotLimitAll,
  getVehicleSpecById,
  VEHICLE_IMPLEMENTS,
  type FleetVehicleSpec,
} from '../types/logistics';
import type { CameraMode } from '../world/CameraController';
import type { WorldSystems } from '../world/mapLoader';

export interface FleetMapModalDeps {
  dom: DomRefs;
  state: AppState;
  sceneCtx: SceneContext;
  world: WorldSystems;
  syncBaseLoadCardVisibility: () => void;
  setCameraMode: (mode: CameraMode) => void;
  openShopBaseTab: () => void;
  openGarageUpgradeModal: (garageId?: string) => void;
}

export interface FleetMapModalController {
  render: () => void;
  open: () => void;
  close: () => void;
}

export function createFleetMapModal(deps: FleetMapModalDeps): FleetMapModalController {
  const { dom, state, sceneCtx, world } = deps;

  const close = (): void => {
    dom.fleetMapModalEl?.classList.add('hidden');
    deps.syncBaseLoadCardVisibility();
  };

  const render = (): void => {
    if (
      !state.activeProfile ||
      !world.deliverySystem ||
      !world.garageSystem ||
      !dom.fleetMapCanvasEl ||
      !dom.fleetMapPinsEl
    ) {
      return;
    }

    const ownedGaragesCount = state.activeProfile.garages.filter((g) => g.owned).length;
    const totalVehicles = state.activeProfile.ownedVehicleIds.length;
    const totalSlots = getTotalFleetSlotLimitAll(
      state.activeProfile.baseLevel,
      state.activeProfile.garages,
    );
    if (dom.fleetMapSummaryEl) {
      dom.fleetMapSummaryEl.textContent = `🚐 ${totalVehicles}/${totalSlots} veículos • 🏠 ${ownedGaragesCount}/${GARAGE_CONFIGS.length} garagens`;
    }

    const basePos = world.deliverySystem.getBasePosition();
    const points: Array<{
      id: string;
      kind: 'base' | 'garage';
      name: string;
      subtitle: string;
      x: number;
      z: number;
      owned: boolean;
      purchasePriceEur?: number;
      sizeLabel?: string;
      slotsLabel?: string;
      tierLabel?: string;
    }> = [
      {
        id: 'base-hq',
        kind: 'base',
        name: `Sede ${state.activeProfile.name}`,
        subtitle: `Nível ${state.activeProfile.baseLevel}/9 • Central de Operações`,
        x: basePos[0],
        z: basePos[1],
        owned: true,
        slotsLabel: `${BASE_HQ_LEVELS[state.activeProfile.baseLevel].vanSlots} Vans • ${BASE_HQ_LEVELS[state.activeProfile.baseLevel].mediumSlots} Médios • ${BASE_HQ_LEVELS[state.activeProfile.baseLevel].heavySlots} Carretas`,
      },
      ...world.garageSystem.garages.map((g) => {
        const st = state.activeProfile!.garages.find((s) => s.id === g.config.id);
        const owned = Boolean(st?.owned);
        const sizeLvl = st?.sizeLevel ?? 1;
        const slots = st?.slotsCount ?? 1;
        const tier = st?.slotTier ?? 1;
        return {
          id: g.config.id,
          kind: 'garage' as const,
          name: g.config.name,
          subtitle: g.config.district,
          x: g.buildingPos[0],
          z: g.buildingPos[1],
          owned,
          purchasePriceEur: g.config.purchasePriceEur,
          sizeLabel: getGarageSizeLabel(sizeLvl),
          slotsLabel: `${slots}/${getGarageMaxSlots(sizeLvl)} vagas`,
          tierLabel: getGarageSlotTierLabel(tier),
        };
      }),
    ];

    if (!state.selectedFleetPointId || !points.some((p) => p.id === state.selectedFleetPointId)) {
      state.selectedFleetPointId = 'base-hq';
    }

    const W = dom.fleetMapCanvasEl.width;
    const H = dom.fleetMapCanvasEl.height;
    const worldSpan = 1080;
    const toPx = (wx: number, wz: number): [number, number] => [
      W * 0.5 + (wx / worldSpan) * W,
      H * 0.5 + (wz / worldSpan) * H,
    ];

    const ctx = dom.fleetMapCanvasEl.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#111a26';
      ctx.fillRect(0, 0, W, H);

      ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
      ctx.lineWidth = 1;
      for (let gx = 0; gx <= W; gx += 48) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, H);
        ctx.stroke();
      }
      for (let gy = 0; gy <= H; gy += 48) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(W, gy);
        ctx.stroke();
      }

      if (world.activeRegionData) {
        for (const road of world.activeRegionData.roads) {
          if (road.points.length < 2) continue;
          const isMajor =
            road.highway === 'primary' ||
            road.highway === 'trunk' ||
            road.highway === 'secondary';
          ctx.strokeStyle = isMajor ? 'rgba(245, 158, 11, 0.52)' : 'rgba(148, 163, 184, 0.28)';
          ctx.lineWidth = isMajor ? 2.6 : 1.3;
          ctx.beginPath();
          road.points.forEach((pt, idx) => {
            const [px, py] = toPx(pt[0], pt[1]);
            if (idx === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          });
          ctx.stroke();
        }
      }
    }

    dom.fleetMapPinsEl.innerHTML = '';
    for (const pt of points) {
      const [px, py] = toPx(pt.x, pt.z);
      const leftPct = Math.max(6, Math.min(94, (px / W) * 100));
      const topPct = Math.max(8, Math.min(90, (py / H) * 100));
      const pin = document.createElement('button');
      pin.type = 'button';
      pin.className = `fleet-pin-btn ${pt.kind === 'base' ? 'base' : pt.owned ? 'owned' : 'buyable'}${state.selectedFleetPointId === pt.id ? ' selected' : ''}`;
      pin.style.left = `${leftPct}%`;
      pin.style.top = `${topPct}%`;
      pin.textContent =
        pt.kind === 'base'
          ? '🏢 Sede'
          : pt.owned
            ? `🏠 ${pt.name.replace('Garagem ', '')}`
            : `🔒 ${pt.name.replace('Garagem ', '')}`;
      pin.addEventListener('click', () => {
        state.selectedFleetPointId = pt.id;
        render();
      });
      dom.fleetMapPinsEl.appendChild(pin);
    }

    if (world.deliverySystem.isVehicleVisible()) {
      const vanPos = world.deliverySystem.getCameraAnchor().position;
      const [vx, vy] = toPx(vanPos.x, vanPos.z);
      const vPin = document.createElement('span');
      vPin.className = 'fleet-pin-btn van';
      vPin.style.left = `${Math.max(4, Math.min(96, (vx / W) * 100))}%`;
      vPin.style.top = `${Math.max(6, Math.min(92, (vy / H) * 100))}%`;
      vPin.textContent = `🚐 ${world.deliverySystem.getActiveVehicle().name}`;
      dom.fleetMapPinsEl.appendChild(vPin);
    }

    const sel = points.find((p) => p.id === state.selectedFleetPointId) ?? points[0];
    if (dom.fleetInspectorCardEl && sel) {
      const stationedSpecs: FleetVehicleSpec[] = [];
      for (let i = 0; i < state.activeProfile.ownedVehicleIds.length; i++) {
        if ((state.activeProfile.vehicleHomes[i] ?? 'base-hq') === sel.id) {
          stationedSpecs.push(getVehicleSpecById(state.activeProfile.ownedVehicleIds[i]));
        }
      }

      dom.fleetInspectorCardEl.innerHTML = `
        <span class="menu-kicker">${sel.kind === 'base' ? 'SEDE PRINCIPAL' : sel.owned ? 'GARAGEM DA EMPRESA' : 'GARAGEM DISPONÍVEL PARA COMPRA'}</span>
        <h3>${sel.kind === 'base' ? '🏢 ' : '🏠 '}${sel.name}</h3>
        <p>${sel.subtitle}</p>
        ${
          sel.kind === 'base'
            ? `<p><b>Vagas da Sede:</b> ${sel.slotsLabel}</p>`
            : `<p><b>Tamanho:</b> ${sel.sizeLabel}<br/><b>Tipo:</b> ${sel.tierLabel}</p>`
        }
        <div class="fleet-inspector-actions">
          <button type="button" class="contract-btn special" id="btn-fleet-visit-point">👁️ Visitar (Mover Câmera)</button>
          <button type="button" class="contract-btn" id="btn-fleet-manage-point">
            ${sel.kind === 'base' ? '⬆️ Evoluir Sede' : sel.owned ? '🔧 Upgrades da Garagem' : `💰 Comprar Garagem (€ ${(sel.purchasePriceEur ?? 0).toLocaleString('pt-BR')})`}
          </button>
        </div>
      `;

      dom.fleetInspectorCardEl
        .querySelector('#btn-fleet-visit-point')
        ?.addEventListener('click', () => {
          close();
          deps.setCameraMode('overview');
          sceneCtx.cameraController.focusOnPoint(sel.x, sel.z, 95, 0.85);
        });

      dom.fleetInspectorCardEl
        .querySelector('#btn-fleet-manage-point')
        ?.addEventListener('click', () => {
          if (sel.kind === 'base') {
            close();
            deps.openShopBaseTab();
          } else {
            deps.openGarageUpgradeModal(sel.id);
          }
        });

      if (dom.fleetBaysDrawerEl) {
        const renderBayThumb = (veh: FleetVehicleSpec | undefined): string => {
          if (!veh) return '<div class="fleet-bay-thumb-empty">🅿️</div>';
          return `<div class="fleet-bay-thumb-wrap"><img class="fleet-bay-thumb" src="${veh.imageUrl}" alt="${veh.name}" onerror="this.style.display='none';this.nextElementSibling.style.display='flex'" /><span class="fleet-bay-thumb-fb">🚐</span></div>`;
        };

        if (sel.kind === 'base') {
          const baseInfo = BASE_HQ_LEVELS[state.activeProfile.baseLevel];
          const totalBaseBays = baseInfo.vanSlots + baseInfo.mediumSlots + baseInfo.heavySlots;
          const bayRows: string[] = [];
          for (let i = 0; i < totalBaseBays; i++) {
            const veh = stationedSpecs[i];
            bayRows.push(`
              <div class="fleet-bay-slot${veh ? ' occupied' : ''}">
                ${renderBayThumb(veh)}
                <div class="fleet-bay-info">
                  <strong>Vaga #${i + 1} • ${veh ? veh.name : 'Livre'}</strong>
                  <span>${veh ? `${VEHICLE_IMPLEMENTS[veh.implement].label} • ${veh.slots} cargas (${veh.capacityKg} kg)` : 'Disponível para estacionar veículo'}</span>
                </div>
              </div>
            `);
          }
          dom.fleetBaysDrawerEl.innerHTML = `
            <div class="fleet-bays-header">
              <span>🅿️ Vagas da Sede</span>
              <span>${stationedSpecs.length}/${totalBaseBays} ocupadas</span>
            </div>
            ${bayRows.join('')}
          `;
        } else {
          const gState = state.activeProfile.garages.find((g) => g.id === sel.id);
          const owned = Boolean(gState?.owned);
          const unlockedSlots = gState?.slotsCount ?? 1;
          const maxSlots = getGarageMaxSlots(gState?.sizeLevel ?? 1);
          const bayRows: string[] = [];
          for (let i = 0; i < maxSlots; i++) {
            if (!owned || i >= unlockedSlots) {
              bayRows.push(`
                <div class="fleet-bay-slot locked">
                  <div class="fleet-bay-thumb-empty">🔒</div>
                  <div class="fleet-bay-info">
                    <strong>Vaga #${i + 1} • ${!owned ? 'Garagem não comprada' : 'Bloqueada'}</strong>
                    <span>${!owned ? 'Compre esta garagem para liberar' : 'Libere com +1 Vaga em Upgrades'}</span>
                  </div>
                </div>
              `);
            } else {
              const veh = stationedSpecs[i];
              bayRows.push(`
                <div class="fleet-bay-slot${veh ? ' occupied' : ''}">
                  ${renderBayThumb(veh)}
                  <div class="fleet-bay-info">
                    <strong>Vaga #${i + 1} • ${veh ? veh.name : 'Vaga Livre'}</strong>
                    <span>${veh ? `${VEHICLE_IMPLEMENTS[veh.implement].label} • ${veh.slots} cargas (${veh.capacityKg} kg)` : getGarageSlotTierLabel(gState!.slotTier)}</span>
                  </div>
                </div>
              `);
            }
          }
          dom.fleetBaysDrawerEl.innerHTML = `
            <div class="fleet-bays-header">
              <span>🅿️ Vagas de ${sel.name}</span>
              <span>${owned ? `${stationedSpecs.length}/${unlockedSlots} ocupadas` : 'À venda'}</span>
            </div>
            ${bayRows.join('')}
          `;
        }
      }
    }

    if (dom.fleetPointsListEl) {
      dom.fleetPointsListEl.innerHTML = '';
      for (const pt of points) {
        const row = document.createElement('button');
        row.type = 'button';
        row.className = `fleet-point-row${state.selectedFleetPointId === pt.id ? ' selected' : ''}`;
        row.innerHTML = `
          <span>${pt.kind === 'base' ? '🏢' : pt.owned ? '🏠' : '🔒'} ${pt.name}</span>
          <span>${pt.kind === 'base' ? `Nv. ${state.activeProfile.baseLevel}` : pt.owned ? pt.slotsLabel : `€ ${(pt.purchasePriceEur ?? 0).toLocaleString('pt-BR')}`}</span>
        `;
        row.addEventListener('click', () => {
          state.selectedFleetPointId = pt.id;
          render();
        });
        dom.fleetPointsListEl.appendChild(row);
      }
    }
  };

  const open = (): void => {
    if (state.inMainMenu) return;
    render();
    dom.fleetMapModalEl?.classList.remove('hidden');
    deps.syncBaseLoadCardVisibility();
  };

  dom.btnCloseFleetMap?.addEventListener('click', close);
  dom.fleetMapModalEl?.addEventListener('click', (e) => {
    if (e.target === dom.fleetMapModalEl) close();
  });

  return { render, open, close };
}
