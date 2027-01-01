import * as THREE from 'three';
import type { DomRefs } from './dom';
import type { SceneContext } from './scene';
import type { AppState } from './state';
import { canVehicleCarry, getVehicleSpecById } from './types/logistics';
import { computeSkillBonuses } from './types/skills';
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
  refreshEmployeesBar: () => void;
  refreshItemsBar: () => void;
  renderContractsModal: () => void;
  renderCargoModal: () => void;
  renderDriversModal: () => void;
  renderShopModal: () => void;
  syncOwnedFleetMeshes: () => void;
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
  let autoDispatcherCooldown = 0;
  const vehicleIdleSeconds = new Map<string, number>();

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

    // Apply active special boost item multiplier (2x or 5x) on top of normal simSpeed
    if (!state.inMainMenu && state.activeBoostTimeLeftSec > 0) {
      const prevSec = Math.ceil(state.activeBoostTimeLeftSec);
      state.activeBoostTimeLeftSec = Math.max(0, state.activeBoostTimeLeftSec - dt);
      const nextSec = Math.ceil(state.activeBoostTimeLeftSec);
      if (state.activeBoostTimeLeftSec <= 0) {
        state.activeBoostMult = 1;
        state.activeBoostItemId = null;
        state.activeBoostLabel = null;
        deps.refreshItemsBar();
      } else if (nextSec !== prevSec) {
        deps.refreshItemsBar();
      }
    }
    const boostMult = !state.inMainMenu && state.activeBoostTimeLeftSec > 0 ? state.activeBoostMult : 1;
    const simDt = dt * (state.inMainMenu ? 1 : state.simSpeed * boostMult);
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
        const expiredPenalties = world.contractSystem.consumeExpiredPenalties();
        for (const pen of expiredPenalties) {
          world.deliverySystem.deductPenalty(pen.penaltyEur);
          if (state.activeProfile) {
            state.activeProfile = {
              ...state.activeProfile,
              money: world.deliverySystem.getMoney(),
              savedAt: new Date().toISOString(),
            };
            deps.saveCompanyProfile(state.activeProfile);
          }
          deps.showLevelUpToast(
            `⚠️ Multa por Contrato Expirado (-€ ${pen.penaltyEur.toLocaleString('pt-BR')})`,
            `O contrato "${pen.contractName}" não foi entregue no prazo (multa de 2x aplicada).`,
          );
        }
        const driverRes = state.activeProfile
          ? world.driverSystem.update(
              simDt,
              world.contractSystem,
              state.activeProfile.ownedVehicleIds,
              state.activeProfile.vehicleUpgrades ?? [],
            )
          : { changed: false, completedEvents: [] };

        // Company Staff Auto-Dispatcher (Skill Tree Branch 5, Lv. 5+):
        // Dispatches compatible offers immediately when available AND guarantees no idle vehicle
        // (player at Base HQ or hired drivers in the yard) waits more than 15 seconds without a load!
        if (state.activeProfile) {
          const staffBonuses = computeSkillBonuses(state.activeProfile.skillLevels ?? {});
          if (staffBonuses.hasAutoDispatcher) {
            const accepted = world.contractSystem.getAcceptedContracts();
            let dispatchedNow = false;

            // Update idle timers for player at Base HQ and each hired driver
            const playerVeh = world.deliverySystem.getActiveVehicle();
            const playerWaitingNoLoad =
              state.isWaitingLoadAtBase &&
              !state.mustEquipFirstVehicle &&
              !accepted.some(
                (c) =>
                  c.status === 'in_warehouse' &&
                  c.remainingLoads > 0 &&
                  canVehicleCarry(playerVeh, c.cargoCategory),
              );
            if (playerWaitingNoLoad) {
              const prev = vehicleIdleSeconds.get('player') ?? 0;
              const next = prev + dt;
              if (next >= 14.0) {
                const playerOffer = world.contractSystem
                  .getOffers()
                  .find((o) => canVehicleCarry(playerVeh, o.cargoCategory));
                const ok =
                  (playerOffer && world.contractSystem.acceptOffer(playerOffer.id, 0.02).ok) ||
                  world.contractSystem.dispatchUrgentContractForVehicle(playerVeh, 0.02);
                vehicleIdleSeconds.set('player', 0);
                if (ok) dispatchedNow = true;
              } else {
                vehicleIdleSeconds.set('player', next);
              }
            } else {
              vehicleIdleSeconds.set('player', 0);
            }

            const hiredList = world.driverSystem.getHiredDrivers();
            for (const drv of hiredList) {
              const drvVeh = getVehicleSpecById(
                state.activeProfile.ownedVehicleIds[drv.vehicleIndex] ?? drv.vehicleSpecId,
              );
              const drvWaitingNoLoad =
                drv.status === 'idle' &&
                !world.contractSystem
                  .getAcceptedContracts()
                  .some(
                    (c) =>
                      c.status === 'in_warehouse' &&
                      c.remainingLoads > 0 &&
                      canVehicleCarry(drvVeh, c.cargoCategory),
                  );
              if (drvWaitingNoLoad) {
                const prev = vehicleIdleSeconds.get(drv.id) ?? 0;
                const next = prev + dt;
                if (next >= 14.0) {
                  const matchOffer = world.contractSystem
                    .getOffers()
                    .find((o) => canVehicleCarry(drvVeh, o.cargoCategory));
                  const ok =
                    (matchOffer && world.contractSystem.acceptOffer(matchOffer.id, 0.02).ok) ||
                    world.contractSystem.dispatchUrgentContractForVehicle(drvVeh, 0.02);
                  vehicleIdleSeconds.set(drv.id, 0);
                  if (ok) dispatchedNow = true;
                } else {
                  vehicleIdleSeconds.set(drv.id, next);
                }
              } else {
                vehicleIdleSeconds.set(drv.id, 0);
              }
            }

            // Regular fast polling (every 1.5s) to accept already-available compatible offers immediately
            autoDispatcherCooldown -= dt;
            if (!dispatchedNow && autoDispatcherCooldown <= 0) {
              autoDispatcherCooldown = 1.5;
              if (playerWaitingNoLoad) {
                const playerOffer = world.contractSystem
                  .getOffers()
                  .find((o) => canVehicleCarry(playerVeh, o.cargoCategory));
                if (playerOffer && world.contractSystem.acceptOffer(playerOffer.id, 0.02).ok) {
                  vehicleIdleSeconds.set('player', 0);
                  dispatchedNow = true;
                }
              }
              if (!dispatchedNow) {
                for (const idleDrv of hiredList) {
                  if (idleDrv.status !== 'idle') continue;
                  const drvVeh = getVehicleSpecById(
                    state.activeProfile.ownedVehicleIds[idleDrv.vehicleIndex] ?? idleDrv.vehicleSpecId,
                  );
                  const alreadyWaiting = world.contractSystem
                    .getAcceptedContracts()
                    .some(
                      (c) =>
                        c.status === 'in_warehouse' &&
                        c.remainingLoads > 0 &&
                        canVehicleCarry(drvVeh, c.cargoCategory),
                    );
                  if (alreadyWaiting) continue;
                  const matchOffer = world.contractSystem
                    .getOffers()
                    .find((o) => canVehicleCarry(drvVeh, o.cargoCategory));
                  if (matchOffer && world.contractSystem.acceptOffer(matchOffer.id, 0.02).ok) {
                    vehicleIdleSeconds.set(idleDrv.id, 0);
                    dispatchedNow = true;
                    break;
                  }
                }
              }
            }

            if (dispatchedNow) {
              deps.refreshContractsAndLevelHud();
            }
          }
        }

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
        if (driverRes.completedEvents.length > 0 && !dom.shopModalEl.classList.contains('hidden')) {
          deps.renderShopModal();
        }
        if (listChanged || driverRes.changed) {
          deps.refreshContractsAndLevelHud();
          deps.refreshEmployeesBar();
        }
        if (driverRes.changed) {
          deps.syncOwnedFleetMeshes();
        }
        if (listChanged || driverRes.changed || modalTick) {
          if (!dom.contractsModalEl.classList.contains('hidden')) {
            deps.renderContractsModal();
          }
          if (!dom.cargoModalEl.classList.contains('hidden')) {
            deps.renderCargoModal();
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
    const followedDriverAnchor = state.followedDriverId
      ? world.driverSystem.getDriverCameraAnchor(state.followedDriverId)
      : null;
    cameraController.update(dt, followedDriverAnchor ?? vanAnchor);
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
