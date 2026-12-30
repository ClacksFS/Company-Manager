import type { DomRefs } from '../dom';
import type { SceneContext } from '../scene';
import type { AppState } from '../state';
import {
  GARAGE_CONFIGS,
  getGarageMaxSlots,
  getGarageSizeLabel,
  getTotalFleetSlotLimitAll,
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
  updateLiveMarkers: () => void;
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
    }> = [
      {
        id: 'base-hq',
        kind: 'base',
        name: `Sede ${state.activeProfile.name}`,
        subtitle: `Matriz • Nível ${state.activeProfile.baseLevel}/9`,
        x: basePos[0],
        z: basePos[1],
        owned: true,
      },
      ...world.garageSystem.garages.map((g) => {
        const st = state.activeProfile!.garages.find((s) => s.id === g.config.id);
        const owned = Boolean(st?.owned);
        const sizeLvl = st?.sizeLevel ?? 1;
        const slots = st?.slotsCount ?? 1;
        return {
          id: g.config.id,
          kind: 'garage' as const,
          name: g.config.name,
          subtitle: owned
            ? `${getGarageSizeLabel(sizeLvl)} • ${slots}/${getGarageMaxSlots(sizeLvl)} vagas`
            : `À venda • € ${g.config.purchasePriceEur.toLocaleString('pt-BR')}`,
          x: g.buildingPos[0],
          z: g.buildingPos[1],
          owned,
          purchasePriceEur: g.config.purchasePriceEur,
        };
      }),
    ];

    const W = dom.fleetMapCanvasEl.width;
    const H = dom.fleetMapCanvasEl.height;
    const worldSpan = 1080;
    const toPx = (wx: number, wz: number): [number, number] => [
      W * 0.5 + (wx / worldSpan) * W,
      H * 0.5 + (wz / worldSpan) * H,
    ];

    const ctx = dom.fleetMapCanvasEl.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#0f172a';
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
          ctx.strokeStyle = isMajor ? 'rgba(245, 158, 11, 0.55)' : 'rgba(148, 163, 184, 0.28)';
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

    // Place interactive pins with ETS2-style hover popovers right over each point on the map
    dom.fleetMapPinsEl.innerHTML = '';
    for (const pt of points) {
      const [px, py] = toPx(pt.x, pt.z);
      const leftPct = Math.max(8, Math.min(92, (px / W) * 100));
      const topPct = Math.max(12, Math.min(88, (py / H) * 100));

      const wrap = document.createElement('div');
      wrap.className = 'fleet-pin-wrap';
      wrap.style.left = `${leftPct}%`;
      wrap.style.top = `${topPct}%`;

      const pin = document.createElement('button');
      pin.type = 'button';
      pin.className = `fleet-pin-btn ${pt.kind === 'base' ? 'base' : pt.owned ? 'owned' : 'buyable'}`;
      pin.textContent =
        pt.kind === 'base'
          ? '🏢 Sede'
          : pt.owned
            ? `🏠 ${pt.name.replace('Garagem ', '')}`
            : `🔒 ${pt.name.replace('Garagem ', '')}`;

      const popover = document.createElement('div');
      popover.className = 'fleet-pin-popover';
      popover.innerHTML = `
        <div class="fleet-pin-pop-head">
          <strong>${pt.kind === 'base' ? '🏢 ' : '🏠 '}${pt.name}</strong>
          <span>${pt.subtitle}</span>
        </div>
        <button type="button" class="fleet-pin-pop-btn primary" data-pin-action="visit">👁️ Visitar (Mover Câmera)</button>
        <button type="button" class="fleet-pin-pop-btn" data-pin-action="manage">
          ${pt.kind === 'base' ? '⬆️ Evoluir Sede' : pt.owned ? '🔧 Gerenciar Garagem' : `💰 Comprar Garagem`}
        </button>
      `;

      popover.querySelector('[data-pin-action="visit"]')?.addEventListener('click', () => {
        close();
        deps.setCameraMode('overview');
        sceneCtx.cameraController.focusOnPoint(pt.x, pt.z, 95, 0.85);
      });

      popover.querySelector('[data-pin-action="manage"]')?.addEventListener('click', () => {
        if (pt.kind === 'base') {
          close();
          deps.openShopBaseTab();
        } else {
          deps.openGarageUpgradeModal(pt.id);
        }
      });

      wrap.append(popover, pin);
      dom.fleetMapPinsEl.appendChild(wrap);
    }

    // Live dynamic layer (van + hired driver dots) updated independently so hover popovers never flicker!
    updateLiveMarkers();
  };

  const updateLiveMarkers = (): void => {
    if (!world.deliverySystem || !dom.fleetMapCanvasEl || !dom.fleetMapPinsEl) return;
    const W = dom.fleetMapCanvasEl.width;
    const H = dom.fleetMapCanvasEl.height;
    const worldSpan = 1080;
    const toPx = (wx: number, wz: number): [number, number] => [
      W * 0.5 + (wx / worldSpan) * W,
      H * 0.5 + (wz / worldSpan) * H,
    ];

    // Remove previous live dynamic markers without touching static garage pins/popovers
    for (const old of dom.fleetMapPinsEl.querySelectorAll('[data-live-marker="1"]')) {
      old.remove();
    }

    // Active player vehicle live marker
    if (world.deliverySystem.isVehicleVisible()) {
      const vanPos = world.deliverySystem.getCameraAnchor().position;
      const [vx, vy] = toPx(vanPos.x, vanPos.z);
      const vPin = document.createElement('span');
      vPin.className = 'fleet-pin-btn van';
      vPin.dataset.liveMarker = '1';
      vPin.style.left = `${Math.max(5, Math.min(95, (vx / W) * 100))}%`;
      vPin.style.top = `${Math.max(8, Math.min(92, (vy / H) * 100))}%`;
      vPin.textContent = `🚐 ${world.deliverySystem.getActiveVehicle().name}`;
      dom.fleetMapPinsEl.appendChild(vPin);
    }

    // Live blue dots showing every hired driver's real-time position on the map
    const driverMarkers = world.driverSystem.getGpsMarkers();
    for (const dm of driverMarkers) {
      const [dx, dy] = toPx(dm.position.x, dm.position.z);
      const dot = document.createElement('span');
      dot.className = `fleet-driver-dot${dm.working ? ' working' : ''}`;
      dot.dataset.liveMarker = '1';
      dot.style.left = `${Math.max(4, Math.min(96, (dx / W) * 100))}%`;
      dot.style.top = `${Math.max(6, Math.min(94, (dy / H) * 100))}%`;
      dot.title = `${dm.name} (${dm.working ? 'Em rota' : 'Na garagem'})`;
      dot.innerHTML = `<span class="fleet-driver-dot-label">${dm.name.split(' ')[0]}</span>`;
      dom.fleetMapPinsEl.appendChild(dot);
    }
  };

  const open = (): void => {
    if (state.inMainMenu) return;
    render();
    dom.fleetMapModalEl?.classList.remove('hidden');
    deps.syncBaseLoadCardVisibility();
  };

  dom.btnCloseFleetMap?.addEventListener('click', close);
  dom.btnFleetMapBack?.addEventListener('click', close);
  dom.fleetMapModalEl?.addEventListener('click', (e) => {
    if (e.target === dom.fleetMapModalEl) close();
  });

  return { render, updateLiveMarkers, open, close };
}
