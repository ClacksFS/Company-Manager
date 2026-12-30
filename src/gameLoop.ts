import * as THREE from 'three';
import type { DomRefs } from './dom';
import type { SceneContext } from './scene';
import type { AppState } from './state';
import { canVehicleCarry } from './types/logistics';
import type { WorldSystems } from './world/mapLoader';
import type { CompanyProfile } from './world/SaveManager';
import type { TutorialManager } from './world/TutorialManager';

export interface GameLoopDeps {
  dom: DomRefs;
  state: AppState;
  sceneCtx: SceneContext;
  world: WorldSystems;
  tutorial: TutorialManager;
  saveCompanyProfile: (profile: CompanyProfile) => void;
  showLevelUpToast: (title: string, desc: string) => void;
  refreshContractsAndLevelHud: () => void;
  renderContractsModal: () => void;
  renderDriversModal: () => void;
  updateFleetMapLiveMarkers: () => void;
  launchContractTrip: (contractId: string, switchToChase: boolean) => boolean;
}

export interface GameLoopController {
  clearDriverPins: () => void;
}

export function startGameLoop(deps: GameLoopDeps): GameLoopController {
  const { dom, state, sceneCtx, world, tutorial } = deps;
  const { renderer, scene, camera, skyDayNight, cameraController, labelManager } = sceneCtx;

  const gpsPinProjectVec = new THREE.Vector3();
  const driverPinMap = new Map<string, HTMLImageElement>();
  const activeDriverIds = new Set<string>();
  const appEl = document.getElementById('app');

  let lastTime = performance.now();
  let fpsFrameCount = 0;
  let fpsAccumTime = 0;
  let smoothedFps = 0;
  let timeUiAccum = 0.5;
  let lastLabelsOpacity = '';
  let lastCompassYaw = '';
  let lastReadoutText = '';
  let lastTimeText = '';
  let lastPinWidth = 0;
  let lastPinVisible = false;
  let lastPinX = -9999;
  let lastPinY = -9999;
  let lastDriverPinW = 0;
  const driverPinLastPos = new Map<string, { x: number; y: number }>();
  let contractUiAccum = 0;

  const clearDriverPins = (): void => {
    for (const el of driverPinMap.values()) {
      el.remove();
    }
    driverPinMap.clear();
    driverPinLastPos.clear();
  };

  function animate(now: number): void {
    requestAnimationFrame(animate);
    const dt = (now - lastTime) / 1000;
    lastTime = now;

    const simDt = dt * (state.inMainMenu ? 1 : state.simSpeed);
    if (state.showFpsCounter && dom.fpsCounterEl) {
      fpsFrameCount += 1;
      fpsAccumTime += dt;
      if (fpsAccumTime >= 0.5) {
        const instantFps = fpsFrameCount / fpsAccumTime;
        smoothedFps = smoothedFps === 0 ? instantFps : smoothedFps * 0.55 + instantFps * 0.45;
        const fps = Math.round(smoothedFps);
        dom.fpsCounterEl.textContent = `${fps} FPS`;
        dom.fpsCounterEl.classList.toggle('fps-mid', fps >= 30 && fps < 50);
        dom.fpsCounterEl.classList.toggle('fps-low', fps < 30);
        fpsFrameCount = 0;
        fpsAccumTime = 0;
      }
    }

    if (!state.inMainMenu) {
      world.deliverySystem?.update(simDt, dt);
      if (world.contractSystem && world.deliverySystem) {
        const listChanged = world.contractSystem.update(dt, world.deliverySystem.getActiveVehicle());
        const driverRes = state.activeProfile
          ? world.driverSystem.update(simDt, world.contractSystem, state.activeProfile.ownedVehicleIds)
          : { changed: false, completedEvents: [] };

        for (const ev of driverRes.completedEvents) {
          world.deliverySystem.addMoney(ev.netProfitEur);
          if (state.activeProfile) {
            state.activeProfile = {
              ...state.activeProfile,
              money: world.deliverySystem.getMoney(),
              companyLevel: world.contractSystem.getCompanyLevel(),
              xp: world.contractSystem.getXp(),
              hiredDrivers: world.driverSystem.getHiredDrivers(),
              savedAt: new Date().toISOString(),
            };
            deps.saveCompanyProfile(state.activeProfile);
          }
          if (ev.leveledUp) {
            const unlockedMsg =
              ev.newlyUnlockedNames.length > 0
                ? `Novos clientes conheceram sua empresa: ${ev.newlyUnlockedNames.join(', ')}!`
                : `Nível ${ev.newLevel} alcançado com ajuda da sua equipe!`;
            deps.showLevelUpToast(`Nível ${ev.newLevel} alcançado!`, unlockedMsg);
          }
        }

        contractUiAccum += dt;
        const modalTick = contractUiAccum >= 1.0;
        if (modalTick) contractUiAccum = 0;
        if (listChanged || driverRes.changed) {
          deps.refreshContractsAndLevelHud();
        }
        if (listChanged || driverRes.changed || modalTick) {
          if (!dom.contractsModalEl.classList.contains('hidden')) {
            deps.renderContractsModal();
          }
          if (
            dom.driversModalEl &&
            !dom.driversModalEl.classList.contains('hidden') &&
            state.driversView === 'team'
          ) {
            deps.renderDriversModal();
          }
          if (dom.fleetMapModalEl && !dom.fleetMapModalEl.classList.contains('hidden')) {
            deps.updateFleetMapLiveMarkers();
          }
        }
      }

      // DEV Auto-Play mode: automatically accepts a contract if warehouse is empty, loads next trip, and delivers
      if (state.devAutoPlay && world.deliverySystem && world.contractSystem && !state.mustEquipFirstVehicle) {
        state.devAutoCooldown -= dt;
        if (state.devAutoCooldown <= 0) {
          if (state.isWaitingLoadAtBase) {
            const vehicle = world.deliverySystem.getActiveVehicle();
            const accepted = world.contractSystem.getAcceptedContracts();
            let readyContract = accepted.find(
              (c) =>
                c.status === 'in_warehouse' &&
                c.remainingLoads > 0 &&
                canVehicleCarry(vehicle, c.cargoCategory),
            );
            // Only accept 1 new contract when the warehouse is completely empty (never hoard!)
            if (!readyContract && accepted.length === 0) {
              const compatibleOffer = world.contractSystem
                .getOffers()
                .find((o) => canVehicleCarry(vehicle, o.cargoCategory));
              if (compatibleOffer) {
                const res = world.contractSystem.acceptOffer(compatibleOffer.id);
                state.devAutoCooldown = 0.6;
                if (res.ok) {
                  readyContract = world.contractSystem
                    .getAcceptedContracts()
                    .find(
                      (c) =>
                        c.status === 'in_warehouse' &&
                        c.remainingLoads > 0 &&
                        canVehicleCarry(vehicle, c.cargoCategory),
                    );
                }
              }
            }
            if (readyContract && deps.launchContractTrip(readyContract.id, false)) {
              state.devAutoCooldown = 0.6;
            }
          } else if (!dom.deliveryCardEl.classList.contains('hidden')) {
            world.deliverySystem.triggerDeliveryAction();
            state.devAutoCooldown = 0.6;
          }
        }
      }
    }

    const vanAnchor = world.deliverySystem?.getCameraAnchor();
    cameraController.update(dt, vanAnchor);
    skyDayNight.update(simDt, camera.position);
    const nightFactor = skyDayNight.getNightFactor();
    world.streetLampSystem?.update(camera.position, nightFactor);
    world.deliverySystem?.setHeadlightsFactor(nightFactor);
    if (dom.btnDevTime) {
      timeUiAccum += dt;
      if (timeUiAccum >= 0.5) {
        timeUiAccum = 0;
        const snap = skyDayNight.getSnapshot();
        const nextTimeText = `${snap.phaseIcon} ${snap.timeLabel}`;
        if (nextTimeText !== lastTimeText) {
          dom.btnDevTime.textContent = nextTimeText;
          dom.btnDevTime.title = `${snap.phaseName} (${snap.timeLabel}) — Clique para alternar horário`;
          lastTimeText = nextTimeText;
        }
      }
    }

    // Dynamic per-object 3D camera-distance LOD, 70m traffic culling, and chase/cabin-only pedestrians
    const camDist = cameraController.getDistanceMeters();
    const camAlt = cameraController.getAltitudeMeters();
    const camMode = cameraController.getMode();
    const showTraffic = !state.inMainMenu && (camDist <= 70 || camAlt <= 70);
    if (world.trafficTester) {
      world.trafficTester.group.visible = showTraffic;
      if (showTraffic) {
        world.trafficTester.update(simDt);
        world.trafficTester.updateVisibilityByCamera(camera.position, 175);
      }
    }
    const showPedestrians = !state.inMainMenu && (camMode === 'chase' || camMode === 'interior');
    world.pedestrianSystem?.update(simDt, showPedestrians, camera.position, 135);
    world.decorativeHousesLod?.updateLod(camera.position);
    world.streetTreesLod?.updateLod(camera.position);
    world.neighborhoodFencesLod?.updateLod(camera.position);
    world.deliverySystem?.updateLod(camera.position);

    renderer.render(scene, camera);

    // Update 2D PNG GPS pin above active vehicle with dynamic zoom scaling
    const showGpsPin =
      !state.inMainMenu &&
      camMode !== 'interior' &&
      Boolean(vanAnchor && world.deliverySystem?.isVehicleVisible());
    if (showGpsPin && vanAnchor) {
      gpsPinProjectVec.set(vanAnchor.position.x, vanAnchor.position.y + 3.2, vanAnchor.position.z);
      gpsPinProjectVec.project(camera);
      if (gpsPinProjectVec.z <= 1) {
        const sx = (gpsPinProjectVec.x * 0.5 + 0.5) * window.innerWidth;
        const sy = (-gpsPinProjectVec.y * 0.5 + 0.5) * window.innerHeight;
        const distFactor = THREE.MathUtils.clamp((camDist - 35) / 1800, 0, 1);
        const pinWidth = Math.round(38 + distFactor * 34);
        if (pinWidth !== lastPinWidth) {
          dom.vehicleGpsPinEl.style.width = `${pinWidth}px`;
          lastPinWidth = pinWidth;
        }
        const pinY = sy - 8;
        if (Math.abs(sx - lastPinX) > 0.4 || Math.abs(pinY - lastPinY) > 0.4) {
          dom.vehicleGpsPinEl.style.transform = `translate3d(${sx.toFixed(1)}px, ${pinY.toFixed(1)}px, 0) translate(-50%, -100%)`;
          lastPinX = sx;
          lastPinY = pinY;
        }
        if (!lastPinVisible) {
          dom.vehicleGpsPinEl.classList.remove('hidden');
          lastPinVisible = true;
        }
      } else if (lastPinVisible) {
        dom.vehicleGpsPinEl.classList.add('hidden');
        lastPinVisible = false;
      }
    } else if (lastPinVisible) {
      dom.vehicleGpsPinEl.classList.add('hidden');
      lastPinVisible = false;
    }

    // Update blue 2D PNG GPS pins above every hired driver
    const showDriverPins = !state.inMainMenu && camMode !== 'interior';
    const driverMarkers = world.driverSystem.getGpsMarkers();
    activeDriverIds.clear();
    const driverPinW = Math.round(36 + Math.min(1, Math.max(0, (camDist - 40) / 860)) * 32);
    const widthChanged = driverPinW !== lastDriverPinW;
    if (widthChanged) lastDriverPinW = driverPinW;

    for (const dm of driverMarkers) {
      activeDriverIds.add(dm.id);
      let imgEl = driverPinMap.get(dm.id);
      if (!imgEl) {
        imgEl = document.createElement('img');
        imgEl.src = '/icons/gps-pin.png';
        imgEl.alt = `Motorista ${dm.name}`;
        imgEl.title = `Motorista ${dm.name}`;
        imgEl.className = 'vehicle-gps-pin driver-gps-pin hidden';
        imgEl.style.width = `${driverPinW}px`;
        imgEl.draggable = false;
        appEl?.appendChild(imgEl);
        driverPinMap.set(dm.id, imgEl);
      }
      if (!showDriverPins) {
        imgEl.classList.add('hidden');
        continue;
      }
      gpsPinProjectVec.set(dm.position.x, dm.position.y + 3.2, dm.position.z).project(camera);
      const inFront =
        gpsPinProjectVec.z < 1 &&
        gpsPinProjectVec.x >= -1.08 &&
        gpsPinProjectVec.x <= 1.08 &&
        gpsPinProjectVec.y >= -1.08 &&
        gpsPinProjectVec.y <= 1.08;
      if (inFront) {
        const sx = (gpsPinProjectVec.x * 0.5 + 0.5) * window.innerWidth;
        const sy = (-gpsPinProjectVec.y * 0.5 + 0.5) * window.innerHeight - 8;
        if (widthChanged) imgEl.style.width = `${driverPinW}px`;
        let prev = driverPinLastPos.get(dm.id);
        if (!prev) {
          prev = { x: -9999, y: -9999 };
          driverPinLastPos.set(dm.id, prev);
        }
        if (Math.abs(sx - prev.x) > 0.4 || Math.abs(sy - prev.y) > 0.4) {
          imgEl.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -100%)`;
          prev.x = sx;
          prev.y = sy;
        }
        imgEl.classList.remove('hidden');
      } else {
        imgEl.classList.add('hidden');
      }
    }
    for (const [id, el] of driverPinMap.entries()) {
      if (!activeDriverIds.has(id)) {
        el.remove();
        driverPinMap.delete(id);
      }
    }

    // Hide street/location labels on the cinematic main menu for a clean title screen
    const nextLabelsOpacity = state.inMainMenu ? '0' : '1';
    if (nextLabelsOpacity !== lastLabelsOpacity) {
      dom.labelsLayer.style.opacity = nextLabelsOpacity;
      lastLabelsOpacity = nextLabelsOpacity;
    }
    if (!state.inMainMenu) {
      labelManager.update(camera, camDist, world.deliverySystem?.getActiveTargetId());
    }
    tutorial.syncArrowPosition(false, now);

    const yawDegStr = ((-cameraController.getYawRadians() * 180) / Math.PI).toFixed(1);
    if (yawDegStr !== lastCompassYaw) {
      dom.compassNeedleEl.style.transform = `rotate(${yawDegStr}deg)`;
      lastCompassYaw = yawDegStr;
    }

    const modeLabel =
      camMode === 'interior'
        ? 'Cabine'
        : camMode === 'chase'
          ? 'Seguir'
          : `Alt: ${camAlt} m • Incl: ${cameraController.getPitchDegrees()}°`;
    if (modeLabel !== lastReadoutText) {
      dom.readoutEl.textContent = modeLabel;
      lastReadoutText = modeLabel;
    }
  }

  requestAnimationFrame(animate);
  return { clearDriverPins };
}
