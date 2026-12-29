import * as THREE from 'three';
import './style.css';
import type { MapManifest, RegionMapData } from './types/map';
import { CameraController, type CameraMode } from './world/CameraController';
import { DeliverySystem, type CargoOrder, type DeliverySnapshot } from './world/DeliverySystem';
import { LabelManager } from './world/LabelManager';
import { createRealisticTerrain } from './world/LanduseBuilder';
import { createRoadNetworkMesh } from './world/RoadNetworkBuilder';
import {
  FLEET_COLORS,
  loadCompanyProfile,
  saveCompanyProfile,
  type CompanyProfile,
} from './world/SaveManager';
import { TrafficTester } from './world/TrafficTester';

async function bootstrap(): Promise<void> {
  const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
  const labelsLayer = document.getElementById('labels-layer') as HTMLDivElement;

  // Menu elements
  const mainMenuOverlayEl = document.getElementById('main-menu-overlay') as HTMLDivElement;
  const menuHomeViewEl = document.getElementById('menu-home-view') as HTMLDivElement;
  const menuCreateViewEl = document.getElementById('menu-create-view') as HTMLDivElement;
  const menuSettingsViewEl = document.getElementById('menu-settings-view') as HTMLDivElement;
  const btnNewCompany = document.getElementById('btn-new-company') as HTMLButtonElement;
  const btnContinueCompany = document.getElementById('btn-continue-company') as HTMLButtonElement;
  const continueMetaEl = document.getElementById('continue-meta') as HTMLElement;
  const btnOpenSettings = document.getElementById('btn-open-settings') as HTMLButtonElement;
  const btnBackFromCreate = document.getElementById('btn-back-from-create') as HTMLButtonElement;
  const btnStartCompany = document.getElementById('btn-start-company') as HTMLButtonElement;
  const btnBackFromSettings = document.getElementById('btn-back-from-settings') as HTMLButtonElement;
  const companyNameInput = document.getElementById('company-name-input') as HTMLInputElement;
  const fleetColorPickerEl = document.getElementById('fleet-color-picker') as HTMLDivElement;
  const settingGridToggle = document.getElementById('setting-grid-toggle') as HTMLInputElement;

  // Manual cargo loading modal elements
  const cargoModalEl = document.getElementById('cargo-load-modal') as HTMLDivElement;
  const cargoCounterEl = document.getElementById('cargo-counter') as HTMLDivElement;
  const truckSlotsEl = document.getElementById('truck-slots') as HTMLDivElement;
  const cargoProductsGridEl = document.getElementById('cargo-products-grid') as HTMLDivElement;
  const cargoHintEl = document.getElementById('cargo-hint') as HTMLSpanElement;
  const btnStartRoute = document.getElementById('btn-start-route') as HTMLButtonElement;

  // In-game HUD elements
  const gameHudEl = document.getElementById('game-hud') as HTMLDivElement;
  const hudCompanyNameEl = document.getElementById('hud-company-name') as HTMLHeadingElement;
  const hudCompanyDotEl = document.getElementById('hud-company-dot') as HTMLSpanElement;
  const btnOpenMenu = document.getElementById('btn-open-menu') as HTMLButtonElement;
  const statsEl = document.getElementById('map-stats') as HTMLDivElement;
  const routeStatusEl = document.getElementById('route-status') as HTMLDivElement;
  const walletMoneyEl = document.getElementById('wallet-money') as HTMLSpanElement;
  const walletDeliveriesEl = document.getElementById('wallet-deliveries') as HTMLSpanElement;
  const readoutEl = document.getElementById('camera-readout') as HTMLDivElement;
  const compassEl = document.getElementById('compass') as HTMLDivElement;
  const compassNeedleEl = document.getElementById('compass-needle') as HTMLSpanElement;

  const cabinOverlayEl = document.getElementById('cabin-overlay') as HTMLDivElement;
  const cabinGpsTargetEl = document.getElementById('cabin-gps-target') as HTMLElement;
  const cabinGpsDistEl = document.getElementById('cabin-gps-dist') as HTMLSpanElement;

  const deliveryCardEl = document.getElementById('delivery-card') as HTMLElement;
  const deliveryBadgeEl = document.getElementById('delivery-badge') as HTMLSpanElement;
  const deliveryRewardEl = document.getElementById('delivery-reward') as HTMLSpanElement;
  const deliveryTitleEl = document.getElementById('delivery-title') as HTMLHeadingElement;
  const deliverySubtitleEl = document.getElementById('delivery-subtitle') as HTMLParagraphElement;
  const deliveryProgressWrapEl = document.getElementById('delivery-progress-wrap') as HTMLDivElement;
  const deliveryProgressBarEl = document.getElementById('delivery-progress-bar') as HTMLDivElement;
  const deliveryActionBtn = document.getElementById('delivery-action-btn') as HTMLButtonElement;
  const controlsFooterEl = document.querySelector<HTMLElement>('.hud-bottom-left');

  const camButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('.cam-btn'));
  const speedButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('.speed-btn'));
  const speedOptions = [1, 2, 5, 10];
  let simSpeed = 1;

  // Renderer optimized for crisp, lightweight 3D gameplay
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xcfe0ec);
  scene.fog = new THREE.Fog(0xcfe0ec, 4200, 9500);

  const camera = new THREE.PerspectiveCamera(
    45,
    window.innerWidth / window.innerHeight,
    5,
    15000,
  );

  // Clean daylight lighting
  const hemiLight = new THREE.HemisphereLight(0xffffff, 0xc7c2ae, 1.08);
  scene.add(hemiLight);

  const dirLight = new THREE.DirectionalLight(0xfff8eb, 0.78);
  dirLight.position.set(600, 1200, 450);
  scene.add(dirLight);

  const cameraController = new CameraController(camera, canvas);
  const labelManager = new LabelManager(labelsLayer);

  compassEl.addEventListener('click', () => {
    cameraController.resetNorth();
  });

  // App state
  let inMainMenu = true;
  let activeProfile: CompanyProfile | null = loadCompanyProfile();
  let selectedFleetColor = FLEET_COLORS[0].hex;
  let loadedCargoIds = new Set<string>();
  let cargoModalOpenedForCycle = false;

  // Build fleet color swatches
  for (const colorOpt of FLEET_COLORS) {
    const swatch = document.createElement('button');
    swatch.type = 'button';
    swatch.className = `color-swatch-btn${colorOpt.hex === selectedFleetColor ? ' selected' : ''}`;
    swatch.style.background = colorOpt.hex;
    swatch.title = colorOpt.label;
    swatch.dataset.hex = colorOpt.hex;
    swatch.addEventListener('click', () => {
      selectedFleetColor = colorOpt.hex;
      for (const el of fleetColorPickerEl.querySelectorAll('.color-swatch-btn')) {
        el.classList.toggle('selected', (el as HTMLButtonElement).dataset.hex === colorOpt.hex);
      }
    });
    fleetColorPickerEl.appendChild(swatch);
  }

  const refreshContinueButton = (): void => {
    const saved = loadCompanyProfile();
    if (saved) {
      btnContinueCompany.disabled = false;
      continueMetaEl.textContent = `${saved.name} • € ${saved.money} • ${saved.completedDeliveries} entregas`;
    } else {
      btnContinueCompany.disabled = true;
      continueMetaEl.textContent = 'Nenhum jogo salvo';
    }
  };
  refreshContinueButton();

  // Load expandable world manifest and active regions
  const manifestRes = await fetch('/maps/manifest.json');
  if (!manifestRes.ok) {
    throw new Error(`Falha ao carregar manifest.json (${manifestRes.status})`);
  }
  const manifest: MapManifest = await manifestRes.json();

  let totalRoads = 0;
  let totalNodes = 0;
  let totalEdges = 0;
  const allHighwayRefs = new Set<string>();
  let trafficTester: TrafficTester | null = null;
  let deliverySystem: DeliverySystem | null = null;
  let gridHelper: THREE.GridHelper | null = null;
  let cargoOrders: CargoOrder[] = [];

  const renderCargoModal = (): void => {
    const total = cargoOrders.length;
    const loadedCount = loadedCargoIds.size;
    cargoCounterEl.textContent = `${loadedCount} / ${total}`;

    // Update truck bay slots
    const slots = Array.from(truckSlotsEl.querySelectorAll<HTMLDivElement>('.truck-slot'));
    const loadedList = cargoOrders.filter((o) => loadedCargoIds.has(o.id));
    slots.forEach((slotEl, idx) => {
      const order = loadedList[idx];
      if (order) {
        slotEl.classList.add('filled');
        slotEl.innerHTML = `<span class="slot-icon">${order.icon}</span><span>${order.weightKg}kg</span>`;
      } else {
        slotEl.classList.remove('filled');
        slotEl.innerHTML = `<span>Vazio</span>`;
      }
    });

    // Update 4 clickable product cards
    cargoProductsGridEl.innerHTML = '';
    for (const order of cargoOrders) {
      const isLoaded = loadedCargoIds.has(order.id);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `cargo-product-btn${isLoaded ? ' loaded' : ''}`;
      btn.disabled = isLoaded;
      btn.dataset.cargoId = order.id;
      btn.innerHTML = `
        <span class="cargo-prod-icon">${order.icon}</span>
        <div class="cargo-prod-info">
          <strong>${order.productName}</strong>
          <span>${order.destinationName} • ${order.weightKg} kg</span>
        </div>
        <span class="cargo-prod-reward">${isLoaded ? '✓ No baú' : `+€ ${order.reward}`}</span>
      `;
      btn.addEventListener('click', () => {
        loadedCargoIds.add(order.id);
        renderCargoModal();
      });
      cargoProductsGridEl.appendChild(btn);
    }

    const ready = loadedCount >= total && total > 0;
    btnStartRoute.disabled = !ready;
    btnStartRoute.textContent = ready
      ? '🚚 Iniciar Rota'
      : `🚚 Iniciar Rota (${loadedCount}/${total})`;
    cargoHintEl.textContent = ready
      ? 'Tudo carregado! Pronto para sair da Sede.'
      : `Faltam ${total - loadedCount} produto(s) para encher a van.`;
  };

  const openCargoLoadingModal = (): void => {
    if (!deliverySystem) return;
    cargoOrders = deliverySystem.getCargoOrders();
    loadedCargoIds = new Set<string>();
    renderCargoModal();
    cargoModalEl.classList.remove('hidden');
  };

  const persistActiveProfile = (money: number, completedDeliveries: number): void => {
    if (!activeProfile) return;
    if (
      activeProfile.money === money &&
      activeProfile.completedDeliveries === completedDeliveries
    ) {
      return;
    }
    activeProfile = {
      ...activeProfile,
      money,
      completedDeliveries,
      savedAt: new Date().toISOString(),
    };
    saveCompanyProfile(activeProfile);
    refreshContinueButton();
  };

  const updateDeliveryUi = (snap: DeliverySnapshot): void => {
    walletMoneyEl.textContent = `€ ${snap.money}`;
    walletDeliveriesEl.textContent =
      snap.completedDeliveries === 1 ? '1 entrega' : `${snap.completedDeliveries} entregas`;

    persistActiveProfile(snap.money, snap.completedDeliveries);

    cabinGpsTargetEl.textContent = snap.currentTarget.name;
    cabinGpsDistEl.textContent =
      snap.state === 'driving'
        ? `${snap.remainingMeters} m restantes`
        : snap.state === 'waiting_load_at_base'
          ? 'Na Sede — carregue a van'
          : 'Chegou ao destino!';

    if (snap.state === 'waiting_load_at_base') {
      routeStatusEl.textContent = `📦 Van parada na Sede — carregue os 4 produtos`;
      deliveryCardEl.classList.add('hidden');
      if (!inMainMenu && !cargoModalOpenedForCycle) {
        cargoModalOpenedForCycle = true;
        openCargoLoadingModal();
      }
    } else if (snap.state === 'driving') {
      cargoModalOpenedForCycle = false;
      const stopLabel =
        snap.currentTarget.kind === 'base'
          ? 'Retornando à Sede'
          : `Destino ${snap.stopIndex + 1}/${snap.totalStops}: ${snap.currentTarget.name}`;
      routeStatusEl.textContent = `🚐 ${stopLabel} • ${snap.remainingMeters} m`;
      deliveryCardEl.classList.add('hidden');
    } else if (snap.state === 'arrived_delivery') {
      const isHouse = snap.currentTarget.kind === 'house';
      routeStatusEl.textContent = `📍 Parado em ${snap.currentTarget.name} — aguardando entrega`;
      if (!inMainMenu) deliveryCardEl.classList.remove('hidden');
      deliveryBadgeEl.textContent = isHouse ? 'RESIDÊNCIA' : 'EMPRESA';
      deliveryBadgeEl.classList.toggle('company', !isHouse);
      deliveryRewardEl.textContent = `+€ ${snap.currentTarget.reward}`;
      deliveryTitleEl.textContent = snap.currentTarget.name;
      deliverySubtitleEl.textContent = isHouse
        ? 'A van estacionou na frente da casa. Bata na porta para entregar a carga.'
        : 'A van encostou na doca da empresa. Assine o documento para liberar a carga.';
      deliveryProgressWrapEl.classList.add('hidden');
      deliveryProgressBarEl.style.width = '0%';
      deliveryActionBtn.disabled = false;
      deliveryActionBtn.textContent = isHouse ? '🚪 Bater na porta' : '✍️ Assinar documento';
    } else if (snap.state === 'delivering') {
      const isHouse = snap.currentTarget.kind === 'house';
      routeStatusEl.textContent = isHouse
        ? `🚪 Entregando em ${snap.currentTarget.name}...`
        : `✍️ Assinando guia em ${snap.currentTarget.name}...`;
      if (!inMainMenu) deliveryCardEl.classList.remove('hidden');
      deliveryProgressWrapEl.classList.remove('hidden');
      deliveryProgressBarEl.style.width = `${Math.round(snap.deliveryProgress * 100)}%`;
      deliveryActionBtn.disabled = true;
      deliveryActionBtn.textContent = isHouse
        ? 'Toc, toc... Entrega sendo recebida!'
        : 'Assinando documento de entrega...';
    }
  };

  for (const entry of manifest.regions) {
    if (!entry.unlocked) continue;
    const regionRes = await fetch(entry.file);
    if (!regionRes.ok) {
      throw new Error(`Falha ao carregar região ${entry.id} (${regionRes.status})`);
    }
    const regionData: RegionMapData = await regionRes.json();

    if (entry.id === 'la-albuera') {
      const terrain = createRealisticTerrain(regionData);
      scene.add(terrain.group);
      gridHelper = terrain.gridHelper;

      trafficTester = new TrafficTester(regionData, 5);
      scene.add(trafficTester.group);

      deliverySystem = new DeliverySystem(regionData, updateDeliveryUi);
      scene.add(deliverySystem.group);
      labelManager.addDeliveryLocations(deliverySystem.getLocations());
    }

    const roadMeshGroup = createRoadNetworkMesh(regionData);
    scene.add(roadMeshGroup);
    labelManager.addRegionLabels(regionData);

    totalRoads += regionData.meta.stats.roadSegments;
    totalNodes += regionData.meta.stats.graphNodes;
    totalEdges += regionData.meta.stats.graphEdges;
    for (const ref of regionData.meta.stats.highwayRefs) {
      allHighwayRefs.add(ref);
    }
  }

  statsEl.textContent = `${totalRoads} trechos • ${totalNodes} nós • 1 Sede + 4 entregas • Rodovias: ${Array.from(allHighwayRefs).join(', ')}`;

  const setCameraMode = (mode: CameraMode): void => {
    cameraController.setMode(mode);
    deliverySystem?.setInteriorMode(mode === 'interior');
    cabinOverlayEl.classList.toggle('hidden', mode !== 'interior');
    controlsFooterEl?.classList.toggle('hidden', mode === 'interior');
    for (const btn of camButtons) {
      btn.classList.toggle('active', btn.dataset.cam === mode);
    }
  };

  const enterGameWithProfile = (profile: CompanyProfile): void => {
    activeProfile = profile;
    saveCompanyProfile(profile);
    refreshContinueButton();

    hudCompanyNameEl.textContent = profile.name;
    hudCompanyDotEl.style.background = profile.colorHex;
    hudCompanyDotEl.style.boxShadow = `0 0 10px ${profile.colorHex}`;

    deliverySystem?.setCompanyColor(profile.colorHex);
    deliverySystem?.restoreProgress(profile.money, profile.completedDeliveries);

    inMainMenu = false;
    mainMenuOverlayEl.classList.add('hidden');
    gameHudEl.classList.remove('hidden');

    setCameraMode('overview');
    if (deliverySystem) {
      const [bx, bz] = deliverySystem.getBasePosition();
      cameraController.focusOnPoint(bx, bz, 880, 1.15);
    }

    cargoModalOpenedForCycle = true;
    openCargoLoadingModal();
  };

  const returnToMainMenu = (): void => {
    inMainMenu = true;
    cargoModalEl.classList.add('hidden');
    deliveryCardEl.classList.add('hidden');
    gameHudEl.classList.add('hidden');
    cabinOverlayEl.classList.add('hidden');
    mainMenuOverlayEl.classList.remove('hidden');
    menuHomeViewEl.classList.remove('hidden');
    menuCreateViewEl.classList.add('hidden');
    menuSettingsViewEl.classList.add('hidden');
    refreshContinueButton();
    setCameraMode('menu');
  };

  // Menu navigation
  btnNewCompany.addEventListener('click', () => {
    menuHomeViewEl.classList.add('hidden');
    menuCreateViewEl.classList.remove('hidden');
    companyNameInput.focus();
  });

  btnBackFromCreate.addEventListener('click', () => {
    menuCreateViewEl.classList.add('hidden');
    menuHomeViewEl.classList.remove('hidden');
  });

  btnStartCompany.addEventListener('click', () => {
    const cleanName = companyNameInput.value.trim() || 'Albuera Express';
    enterGameWithProfile({
      name: cleanName,
      colorHex: selectedFleetColor,
      money: 0,
      completedDeliveries: 0,
      savedAt: new Date().toISOString(),
    });
  });

  btnContinueCompany.addEventListener('click', () => {
    const saved = loadCompanyProfile();
    if (saved) enterGameWithProfile(saved);
  });

  btnOpenSettings.addEventListener('click', () => {
    if (gridHelper) settingGridToggle.checked = gridHelper.visible;
    menuHomeViewEl.classList.add('hidden');
    menuSettingsViewEl.classList.remove('hidden');
  });

  btnBackFromSettings.addEventListener('click', () => {
    menuSettingsViewEl.classList.add('hidden');
    menuHomeViewEl.classList.remove('hidden');
  });

  settingGridToggle.addEventListener('change', () => {
    if (gridHelper) gridHelper.visible = settingGridToggle.checked;
  });

  btnOpenMenu.addEventListener('click', () => {
    returnToMainMenu();
  });

  btnStartRoute.addEventListener('click', () => {
    if (loadedCargoIds.size < cargoOrders.length) return;
    cargoModalEl.classList.add('hidden');
    deliverySystem?.startRoute();
  });

  // Speed multiplier controls
  const setSimSpeed = (mult: number): void => {
    simSpeed = mult;
    for (const btn of speedButtons) {
      btn.classList.toggle('active', Number(btn.dataset.speed) === mult);
    }
  };

  for (const btn of speedButtons) {
    btn.addEventListener('click', () => {
      const mult = Number(btn.dataset.speed);
      if (mult > 0) setSimSpeed(mult);
    });
  }

  for (const btn of camButtons) {
    btn.addEventListener('click', () => {
      const mode = btn.dataset.cam as CameraMode;
      if (mode) setCameraMode(mode);
    });
  }

  deliveryActionBtn.addEventListener('click', () => {
    deliverySystem?.triggerDeliveryAction();
  });

  // Keyboard shortcuts (ignored while typing inside inputs or in main menu)
  window.addEventListener('keydown', (e) => {
    if (document.activeElement instanceof HTMLInputElement) return;
    if (inMainMenu) return;

    const key = e.key.toLowerCase();
    if (key === 'g' && gridHelper) {
      gridHelper.visible = !gridHelper.visible;
      settingGridToggle.checked = gridHelper.visible;
    } else if (key === '1') {
      setCameraMode('overview');
    } else if (key === '2') {
      setCameraMode('chase');
    } else if (key === '3') {
      setCameraMode('interior');
    } else if (key === 'c') {
      const order: CameraMode[] = ['overview', 'chase', 'interior'];
      const next = order[(order.indexOf(cameraController.getMode()) + 1) % order.length];
      setCameraMode(next);
    } else if (key === ']' || key === '+' || key === '=') {
      const idx = speedOptions.indexOf(simSpeed);
      if (idx < speedOptions.length - 1) setSimSpeed(speedOptions[idx + 1]);
    } else if (key === '[' || key === '-') {
      const idx = speedOptions.indexOf(simSpeed);
      if (idx > 0) setSimSpeed(speedOptions[idx - 1]);
    }
  });

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  // Start on the live 3D main menu
  setCameraMode('menu');

  let lastTime = performance.now();
  function animate(now: number): void {
    requestAnimationFrame(animate);
    const dt = (now - lastTime) / 1000;
    lastTime = now;

    const simDt = dt * (inMainMenu ? 1 : simSpeed);
    trafficTester?.update(simDt);
    if (!inMainMenu) {
      deliverySystem?.update(simDt);
    }
    cameraController.update(dt, deliverySystem?.getCameraAnchor());
    renderer.render(scene, camera);

    // Hide street/location labels on the cinematic main menu for a clean title screen
    labelsLayer.style.opacity = inMainMenu ? '0' : '1';
    if (!inMainMenu) {
      labelManager.update(camera, cameraController.getDistanceMeters());
    }

    const yawDeg = (-cameraController.getYawRadians() * 180) / Math.PI;
    compassNeedleEl.style.transform = `rotate(${yawDeg.toFixed(1)}deg)`;
    const modeLabel =
      cameraController.getMode() === 'interior'
        ? 'Cabine'
        : cameraController.getMode() === 'chase'
          ? 'Seguir'
          : `Alt: ${cameraController.getAltitudeMeters()} m • Incl: ${cameraController.getPitchDegrees()}°`;
    readoutEl.textContent = modeLabel;
  }

  requestAnimationFrame(animate);
}

bootstrap().catch((err) => {
  console.error(err);
  const statsEl = document.getElementById('map-stats');
  if (statsEl) {
    statsEl.textContent = `Erro ao carregar mapa: ${err instanceof Error ? err.message : String(err)}`;
  }
});
