import * as THREE from 'three';
import './style.css';
import {
  BASE_HQ_LEVELS,
  CARGO_CATEGORIES,
  getRequiredBaseLevelForCategory,
  getSlotLimitForCategory,
  getVehicleSpecById,
  INITIAL_COMPANY_CAPITAL_EUR,
  VEHICLE_CATALOG,
  VEHICLE_CATEGORIES,
  VEHICLE_IMPLEMENTS,
  type BaseHqLevel,
  type FleetVehicleSpec,
  type VehicleCategory,
} from './types/logistics';
import type { MapManifest, RegionMapData } from './types/map';
import { CameraController, type CameraMode } from './world/CameraController';
import { DeliverySystem, type CargoLoadOption, type DeliverySnapshot } from './world/DeliverySystem';
import { LabelManager } from './world/LabelManager';
import { createRealisticTerrain } from './world/LanduseBuilder';
import { createRoadNetworkMesh } from './world/RoadNetworkBuilder';
import { PedestrianSystem } from './world/PedestrianSystem';
import {
  FLEET_COLORS,
  loadCompanyProfile,
  saveCompanyProfile,
  type CompanyProfile,
} from './world/SaveManager';
import { SkyDayNightSystem } from './world/SkyDayNightSystem';
import { StreetLampSystem } from './world/StreetLampSystem';
import { TrafficTester } from './world/TrafficTester';
import { createDecorativeHousesMesh, createStreetTreesMesh } from './world/TownHousesBuilder';
import { TutorialManager } from './world/TutorialManager';

async function bootstrap(): Promise<void> {
  const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
  const labelsLayer = document.getElementById('labels-layer') as HTMLDivElement;
  const vehicleGpsPinEl = document.getElementById('vehicle-gps-pin') as HTMLImageElement;
  const btnDevFps = document.getElementById('btn-dev-fps') as HTMLButtonElement | null;
  const btnDevTime = document.getElementById('btn-dev-time') as HTMLButtonElement | null;
  const btnDevAuto = document.getElementById('btn-dev-auto') as HTMLButtonElement | null;
  const fpsCounterEl = document.getElementById('fps-counter') as HTMLDivElement | null;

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

  // Equipment Shop modal elements
  const shopModalEl = document.getElementById('shop-modal') as HTMLDivElement;
  const shopKickerEl = document.getElementById('shop-kicker') as HTMLSpanElement;
  const shopTitleEl = document.getElementById('shop-title') as HTMLHeadingElement;
  const shopSubtitleEl = document.getElementById('shop-subtitle') as HTMLParagraphElement;
  const shopBalanceEl = document.getElementById('shop-balance') as HTMLDivElement;
  const shopAlertBoxEl = document.getElementById('shop-alert-box') as HTMLDivElement;
  const shopGridEl = document.getElementById('shop-grid') as HTMLDivElement;
  const btnOpenShop = document.getElementById('btn-open-shop') as HTMLButtonElement;
  const btnOpenBaseUpgrade = document.getElementById('btn-open-base-upgrade') as HTMLButtonElement;
  const tabShopBaseEl = document.getElementById('tab-shop-base') as HTMLButtonElement;
  const btnCloseShop = document.getElementById('btn-close-shop') as HTMLButtonElement;
  const shopTabs = Array.from(document.querySelectorAll<HTMLButtonElement>('.shop-tab'));
  const btnDevMoney = document.getElementById('btn-dev-money') as HTMLButtonElement;

  // Manual cargo loading modal elements
  const cargoModalEl = document.getElementById('cargo-load-modal') as HTMLDivElement;
  const cargoKickerEl = document.getElementById('cargo-kicker') as HTMLSpanElement;
  const cargoTitleEl = document.getElementById('cargo-title') as HTMLHeadingElement;
  const cargoSubtitleEl = document.getElementById('cargo-subtitle') as HTMLParagraphElement;
  const cargoCounterEl = document.getElementById('cargo-counter') as HTMLDivElement;
  const truckBayRoofEl = document.getElementById('truck-bay-roof') as HTMLDivElement;
  const truckPlateEl = document.getElementById('truck-plate') as HTMLSpanElement;
  const truckSlotsEl = document.getElementById('truck-slots') as HTMLDivElement;
  const cargoProductsGridEl = document.getElementById('cargo-products-grid') as HTMLDivElement;
  const cargoHintEl = document.getElementById('cargo-hint') as HTMLSpanElement;
  const btnStartRoute = document.getElementById('btn-start-route') as HTMLButtonElement;
  const btnCloseCargo = document.getElementById('btn-close-cargo') as HTMLButtonElement;
  const baseLoadCardEl = document.getElementById('base-load-card') as HTMLElement;
  const baseLoadTitleEl = document.getElementById('base-load-title') as HTMLHeadingElement;
  const baseLoadCapEl = document.getElementById('base-load-cap') as HTMLSpanElement;
  const btnOpenCargoLoad = document.getElementById('btn-open-cargo-load') as HTMLButtonElement;

  // Delivery handover cutscene modal elements
  const deliveryAnimModalEl = document.getElementById('delivery-anim-modal') as HTMLDivElement;
  const animKickerEl = document.getElementById('anim-kicker') as HTMLSpanElement;
  const animTitleEl = document.getElementById('anim-title') as HTMLHeadingElement;
  const animDriverCapEl = document.getElementById('anim-driver-cap') as HTMLDivElement;
  const animDriverTorsoEl = document.getElementById('anim-driver-torso') as HTMLDivElement;
  const animItemParcelEl = document.getElementById('anim-item-parcel') as HTMLDivElement;
  const animItemLetterEl = document.getElementById('anim-item-letter') as HTMLDivElement;
  const animRewardPopEl = document.getElementById('anim-reward-pop') as HTMLDivElement;
  const animProgressBarEl = document.getElementById('anim-progress-bar') as HTMLDivElement;
  const animCaptionEl = document.getElementById('anim-caption') as HTMLParagraphElement;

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
  const speedButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('.speed-btn[data-speed]'));
  const speedOptions = [1, 2, 5, 10, 25, 50];
  let simSpeed = 1;

  // Renderer optimized for crisp, lightweight 3D gameplay
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.04;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xcfe0ec);
  scene.fog = new THREE.Fog(0xcfe0ec, 4200, 9500);

  const camera = new THREE.PerspectiveCamera(
    45,
    window.innerWidth / window.innerHeight,
    5,
    15000,
  );

  // Clean lightweight daylight lighting (no real-time shadows) + dynamic Day/Night Skybox
  const hemiLight = new THREE.HemisphereLight(0xffffff, 0xc7c2ae, 1.08);
  scene.add(hemiLight);

  const dirLight = new THREE.DirectionalLight(0xfff8eb, 0.78);
  dirLight.position.set(600, 1200, 450);
  scene.add(dirLight);

  const skyDayNight = new SkyDayNightSystem(scene, dirLight, hemiLight);
  scene.add(skyDayNight.group);

  btnDevTime?.addEventListener('click', () => {
    skyDayNight.cyclePresetPhase();
  });

  const cameraController = new CameraController(camera, canvas);
  const labelManager = new LabelManager(labelsLayer);

  compassEl.addEventListener('click', () => {
    cameraController.resetNorth();
  });

  // App state
  let inMainMenu = true;
  let activeProfile: CompanyProfile | null = loadCompanyProfile();
  let selectedFleetColor = FLEET_COLORS[0].hex;
  let selectedCargoOption: CargoLoadOption | null = null;
  let activeShopTab: VehicleCategory | 'owned' | 'base' = 'furgao';
  let mustEquipFirstVehicle = false;

  const tutorial = new TutorialManager(() => {
    if (activeProfile && !activeProfile.tutorialCompleted) {
      activeProfile = {
        ...activeProfile,
        tutorialCompleted: true,
        savedAt: new Date().toISOString(),
      };
      saveCompanyProfile(activeProfile);
    }
  });

  const buildVehicleSilhouetteSvg = (spec: FleetVehicleSpec, accentColor: string): string => {
    if (spec.category === 'furgao') {
      const pod =
        spec.implement === 'refrigerado'
          ? '<rect x="64" y="14" width="22" height="7" rx="3" fill="#38bdf8"/>'
          : '';
      return `<svg viewBox="0 0 140 66" fill="none" xmlns="http://www.w3.org/2000/svg">
        ${pod}
        <path d="M24 22 H88 L106 34 H116 V48 H24 Z" fill="#e2e8f0"/>
        <rect x="24" y="34" width="88" height="7" fill="${accentColor}"/>
        <path d="M84 25 H96 L104 34 H84 Z" fill="#1e293b"/>
        <circle cx="42" cy="50" r="7" fill="#0f172a" stroke="#64748b" stroke-width="2"/>
        <circle cx="96" cy="50" r="7" fill="#0f172a" stroke="#64748b" stroke-width="2"/>
      </svg>`;
    }
    if (spec.category === 'caminhao_medio') {
      let body = `<rect x="18" y="18" width="66" height="28" rx="3" fill="#e2e8f0"/><rect x="18" y="31" width="66" height="6" fill="${accentColor}"/>`;
      if (spec.implement === 'tanque') {
        body = `<rect x="18" y="21" width="66" height="24" rx="12" fill="#cbd5e1"/><rect x="44" y="21" width="12" height="24" fill="${accentColor}"/>`;
      } else if (spec.implement === 'carroceria') {
        body = `<rect x="18" y="30" width="66" height="16" rx="2" fill="#92400e"/><rect x="22" y="25" width="58" height="8" rx="2" fill="#d97706"/>`;
      } else if (spec.implement === 'refrigerado') {
        body = `<rect x="18" y="18" width="66" height="28" rx="3" fill="#f0f9ff"/><rect x="18" y="23" width="66" height="5" fill="#38bdf8"/><rect x="76" y="14" width="10" height="8" rx="2" fill="#94a3b8"/>`;
      }
      return `<svg viewBox="0 0 140 66" fill="none" xmlns="http://www.w3.org/2000/svg">
        ${body}
        <path d="M88 22 H112 L119 33 V46 H88 Z" fill="${accentColor}"/>
        <path d="M98 25 H110 L115 33 H98 Z" fill="#1e293b"/>
        <rect x="18" y="45" width="101" height="4" fill="#334155"/>
        <circle cx="36" cy="51" r="7" fill="#0f172a" stroke="#64748b" stroke-width="2"/>
        <circle cx="102" cy="51" r="7" fill="#0f172a" stroke="#64748b" stroke-width="2"/>
      </svg>`;
    }
    let trailer = `<rect x="10" y="16" width="84" height="28" rx="3" fill="#e2e8f0"/><rect x="10" y="30" width="84" height="6" fill="${accentColor}"/>`;
    if (spec.implement === 'container') {
      trailer = `<rect x="10" y="15" width="84" height="29" rx="2" fill="#0284c7"/><line x1="24" y1="15" x2="24" y2="44" stroke="#38bdf8" stroke-width="2"/><line x1="42" y1="15" x2="42" y2="44" stroke="#38bdf8" stroke-width="2"/><line x1="60" y1="15" x2="60" y2="44" stroke="#38bdf8" stroke-width="2"/><line x1="78" y1="15" x2="78" y2="44" stroke="#38bdf8" stroke-width="2"/>`;
    } else if (spec.implement === 'tanque') {
      trailer = `<rect x="10" y="19" width="84" height="24" rx="12" fill="#cbd5e1"/><rect x="44" y="19" width="14" height="24" fill="${accentColor}"/>`;
    } else if (spec.implement === 'carroceria') {
      trailer = `<rect x="10" y="28" width="84" height="16" rx="2" fill="#92400e"/><rect x="14" y="22" width="76" height="9" rx="2" fill="#d97706"/>`;
    } else if (spec.implement === 'refrigerado') {
      trailer = `<rect x="10" y="16" width="84" height="28" rx="3" fill="#f0f9ff"/><rect x="10" y="21" width="84" height="5" fill="#38bdf8"/><rect x="86" y="13" width="10" height="8" rx="2" fill="#94a3b8"/>`;
    }
    return `<svg viewBox="0 0 140 66" fill="none" xmlns="http://www.w3.org/2000/svg">
      ${trailer}
      <path d="M98 20 H122 L129 31 V46 H98 Z" fill="${accentColor}"/>
      <path d="M108 23 H120 L125 31 H108 Z" fill="#1e293b"/>
      <rect x="10" y="44" width="119" height="4" fill="#334155"/>
      <circle cx="24" cy="51" r="6.5" fill="#0f172a" stroke="#64748b" stroke-width="2"/>
      <circle cx="39" cy="51" r="6.5" fill="#0f172a" stroke="#64748b" stroke-width="2"/>
      <circle cx="102" cy="51" r="6.5" fill="#0f172a" stroke="#64748b" stroke-width="2"/>
      <circle cx="118" cy="51" r="6.5" fill="#0f172a" stroke="#64748b" stroke-width="2"/>
    </svg>`;
  };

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
  const allHighwayRefs = new Set<string>();
  let trafficTester: TrafficTester | null = null;
  let pedestrianSystem: PedestrianSystem | null = null;
  let streetLampSystem: StreetLampSystem | null = null;
  let deliverySystem: DeliverySystem | null = null;
  let decorativeHousesLod: { updateLod: (cameraPos: THREE.Vector3) => void } | null = null;
  let streetTreesLod: { updateLod: (cameraPos: THREE.Vector3) => void } | null = null;
  let gridHelper: THREE.GridHelper | null = null;
  let cargoOptions: CargoLoadOption[] = [];

  const getVehicleLabelForLoading = (spec: FleetVehicleSpec): {
    noun: string;
    roofLabel: string;
    plate: string;
  } => {
    const impLabel = VEHICLE_IMPLEMENTS[spec.implement].label.toUpperCase();
    if (spec.category === 'carreta') {
      return {
        noun: 'Carreta Pesada',
        roofLabel: `${spec.name.toUpperCase()} — ${impLabel} (${spec.slots} LOTES)`,
        plate: 'BA-CP-60',
      };
    }
    if (spec.category === 'caminhao_medio') {
      return {
        noun: 'Caminhão Médio',
        roofLabel: `${spec.name.toUpperCase()} — ${impLabel} (${spec.slots} LOTES)`,
        plate: 'BA-CM-10',
      };
    }
    return {
      noun: 'Van',
      roofLabel: `${spec.name.toUpperCase()} — ${impLabel} (${spec.slots} LOTES)`,
      plate: 'BA-VN-01',
    };
  };

  const renderCargoModal = (): void => {
    if (!deliverySystem) return;
    const vehicle = deliverySystem.getActiveVehicle();
    const { noun, roofLabel, plate } = getVehicleLabelForLoading(vehicle);
    const totalSlots = vehicle.slots;

    cargoKickerEl.textContent = `SEDE • CARREGAMENTO (${VEHICLE_CATEGORIES[vehicle.category].label.toUpperCase()})`;
    cargoTitleEl.textContent = `Carregue ${vehicle.category === 'caminhao_medio' ? 'seu' : 'sua'} ${noun} — ${vehicle.name}`;
    cargoSubtitleEl.textContent = `Capacidade: ${vehicle.capacityKg.toLocaleString('pt-BR')} kg • ${VEHICLE_IMPLEMENTS[vehicle.implement].label}. Escolha 1 categoria para carregar de uma só vez (sem misturar cargas).`;
    truckBayRoofEl.textContent = roofLabel;
    truckPlateEl.textContent = plate;

    cargoCounterEl.textContent = selectedCargoOption
      ? `${selectedCargoOption.totalWeightKg.toLocaleString('pt-BR')} kg • € ${selectedCargoOption.totalReward.toLocaleString('pt-BR')}`
      : `0 / ${vehicle.capacityKg.toLocaleString('pt-BR')} kg`;

    // Rebuild bay slots dynamically (4 for Van, 6 for Caminhão Médio, 8 for Carreta)
    truckSlotsEl.className = `truck-slots slots-${totalSlots}`;
    truckSlotsEl.innerHTML = '';
    const perSlotKg = selectedCargoOption
      ? Math.round(selectedCargoOption.totalWeightKg / totalSlots)
      : 0;
    for (let i = 0; i < totalSlots; i++) {
      const slotEl = document.createElement('div');
      slotEl.className = `truck-slot${selectedCargoOption ? ' filled' : ''}`;
      slotEl.innerHTML = selectedCargoOption
        ? `<span class="slot-icon">${selectedCargoOption.icon}</span><span>${perSlotKg}kg</span>`
        : `<span>Vazio</span>`;
      truckSlotsEl.appendChild(slotEl);
    }

    // Render 4 rotated homogeneous cargo options with market price fluctuation badges
    cargoProductsGridEl.innerHTML = '';
    for (const opt of cargoOptions) {
      const isSelected = selectedCargoOption?.id === opt.id;
      const catInfo = CARGO_CATEGORIES[opt.cargoCategory];
      const trendClass = opt.priceDeltaPct >= 5 ? 'up' : opt.priceDeltaPct <= -5 ? 'down' : 'flat';
      const trendText =
        opt.priceDeltaPct >= 5
          ? `▲ +${opt.priceDeltaPct}%`
          : opt.priceDeltaPct <= -5
            ? `▼ ${opt.priceDeltaPct}%`
            : 'Estável';

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `cargo-product-btn${isSelected ? ' loaded' : ''}`;
      btn.dataset.cargoId = opt.id;
      btn.innerHTML = `
        <span class="cargo-prod-icon">${opt.icon}</span>
        <div class="cargo-prod-info">
          <strong>${opt.label}<span class="price-trend ${trendClass}">${trendText}</span></strong>
          <span>${opt.totalWeightKg.toLocaleString('pt-BR')} kg • ${opt.destinationSummary} • <em class="cargo-cat-tag" style="color:${catInfo.color}">${catInfo.label}</em></span>
        </div>
        <span class="cargo-prod-reward">${isSelected ? '✓ Carregado' : `€ ${opt.totalReward.toLocaleString('pt-BR')}`}</span>
      `;
      btn.addEventListener('click', () => {
        selectedCargoOption = opt;
        renderCargoModal();
        if (
          tutorial.isActive() &&
          (tutorial.getStep() === 'select_cargo' || tutorial.getStep() === 'explain_market')
        ) {
          tutorial.setStep('start_route');
        }
      });
      cargoProductsGridEl.appendChild(btn);
    }

    const ready = selectedCargoOption !== null;
    btnStartRoute.disabled = !ready;
    btnStartRoute.textContent = ready
      ? `🚚 Iniciar Rota (+€ ${selectedCargoOption!.totalReward.toLocaleString('pt-BR')})`
      : '🚚 Selecione uma carga';
    cargoHintEl.textContent = ready
      ? `${selectedCargoOption!.label} carregado (${selectedCargoOption!.rewardPerStop} €/parada). Pronto para sair!`
      : `Clique em 1 das ${cargoOptions.length} categorias para carregar ${vehicle.category === 'caminhao_medio' ? 'o caminhão' : 'o veículo'} de uma vez.`;
  };

  let isWaitingLoadAtBase = true;

  const syncBaseLoadCardVisibility = (): void => {
    const modalOpen =
      !cargoModalEl.classList.contains('hidden') || !shopModalEl.classList.contains('hidden');
    const shouldShow = !inMainMenu && !mustEquipFirstVehicle && isWaitingLoadAtBase && !modalOpen;
    baseLoadCardEl.classList.toggle('hidden', !shouldShow);
  };

  const openCargoLoadingModal = (): void => {
    if (!deliverySystem || mustEquipFirstVehicle) return;
    cargoOptions = deliverySystem.getCargoLoadOptions();
    selectedCargoOption = null;
    renderCargoModal();
    cargoModalEl.classList.remove('hidden');
    syncBaseLoadCardVisibility();
    if (tutorial.isActive() && tutorial.getStep() === 'open_load_modal') {
      tutorial.setStep('explain_market');
    }
  };

  const refreshVehicleSubtitle = (): void => {
    const vehicleSubtitleEl = document.getElementById('hud-vehicle-subtitle');
    if (vehicleSubtitleEl && deliverySystem) {
      if (!activeProfile?.activeVehicleId) {
        vehicleSubtitleEl.textContent = 'La Albuera • Nenhum veículo equipado';
        return;
      }
      const v = deliverySystem.getActiveVehicle();
      vehicleSubtitleEl.textContent = `La Albuera • ${v.name} (${VEHICLE_IMPLEMENTS[v.implement].label})`;
    }
  };

  let shopAlertTimer: number | null = null;
  const showShopAlert = (message: string): void => {
    shopAlertBoxEl.textContent = message;
    shopAlertBoxEl.classList.remove('hidden');
    if (shopAlertTimer !== null) window.clearTimeout(shopAlertTimer);
    shopAlertTimer = window.setTimeout(() => {
      shopAlertBoxEl.classList.add('hidden');
    }, 4500);
  };

  const syncOwnedFleetMeshes = (): void => {
    if (!activeProfile || !deliverySystem) return;
    const specs = activeProfile.ownedVehicleIds.map((id) => getVehicleSpecById(id));
    deliverySystem.setOwnedFleet(specs);
  };

  const refreshBaseLevelUi = (): void => {
    const lvl = activeProfile?.baseLevel ?? 1;
    btnOpenBaseUpgrade.textContent = `🏢 Nv. ${lvl}`;
    tabShopBaseEl.textContent = `🏢 Sede (Nv. ${lvl}/9)`;
  };

  const countOwnedInCategory = (category: VehicleCategory): number => {
    if (!activeProfile) return 0;
    return activeProfile.ownedVehicleIds.filter((id) => getVehicleSpecById(id).category === category).length;
  };

  const renderBaseUpgradePanel = (): void => {
    if (!activeProfile || !deliverySystem) return;
    const lvl = activeProfile.baseLevel;
    const info = BASE_HQ_LEVELS[lvl];
    const balance = deliverySystem.getMoney();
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
      if (!activeProfile || !deliverySystem || !nextInfo) return;
      if (!deliverySystem.spendMoney(nextInfo.upgradeCostEur)) return;
      activeProfile = {
        ...activeProfile,
        money: deliverySystem.getMoney(),
        baseLevel: nextInfo.level,
        savedAt: new Date().toISOString(),
      };
      saveCompanyProfile(activeProfile);
      deliverySystem.setBaseLevel(nextInfo.level);
      refreshBaseLevelUi();
      refreshContinueButton();
      renderShopModal();
    });

    shopGridEl.appendChild(panel);
  };

  const renderShopModal = (): void => {
    if (!activeProfile || !deliverySystem) return;
    const balance = deliverySystem.getMoney();
    shopBalanceEl.textContent = `€ ${balance.toLocaleString('pt-BR')}`;
    refreshBaseLevelUi();

    const hasOwned = activeProfile.ownedVehicleIds.length > 0;
    if (mustEquipFirstVehicle) {
      shopKickerEl.textContent = hasOwned ? 'PASSO 2 DE 2 • FROTA INICIAL' : 'PASSO 1 DE 2 • PRIMEIRO VEÍCULO';
      shopTitleEl.textContent = hasOwned ? 'Equipe sua Primeira Van' : 'Compre seu Primeiro Veículo';
      shopSubtitleEl.textContent = hasOwned
        ? 'Agora clique em "Equipar veículo" na sua van para colocá-la na Sede e começar a carregar.'
        : `Você começou com € ${INITIAL_COMPANY_CAPITAL_EUR.toLocaleString('pt-BR')}. Compre a primeira van para iniciar sua transportadora em La Albuera.`;
      btnCloseShop.classList.add('hidden');
    } else {
      shopKickerEl.textContent = 'LOJA DE EQUIPAMENTOS & SEDE';
      shopTitleEl.textContent = activeShopTab === 'base' ? `Evolução da Sede (Nível ${activeProfile.baseLevel}/9)` : 'Concessionária & Frota';
      shopSubtitleEl.textContent =
        activeShopTab === 'base'
          ? 'Evolua sua Sede do Nível 1 ao 9 para abrir novas vagas e desbloquear caminhões médios e carretas.'
          : 'Compre novos veículos e implementos respeitando o nível e as vagas da sua Sede.';
      btnCloseShop.classList.remove('hidden');
    }

    shopGridEl.innerHTML = '';

    if (activeShopTab === 'base') {
      renderBaseUpgradePanel();
      return;
    }

    const items =
      activeShopTab === 'owned'
        ? VEHICLE_CATALOG.filter((v) => activeProfile!.ownedVehicleIds.includes(v.id))
        : VEHICLE_CATALOG.filter((v) => v.category === activeShopTab);

    for (const spec of items) {
      const owned = activeProfile.ownedVehicleIds.includes(spec.id);
      const isActive = activeProfile.activeVehicleId === spec.id;
      const canAfford = balance >= spec.priceEur;
      const reqBaseLevel = getRequiredBaseLevelForCategory(spec.category);
      const levelLocked = activeProfile.baseLevel < reqBaseLevel;
      const slotLimit = getSlotLimitForCategory(activeProfile.baseLevel, spec.category);
      const slotUsed = countOwnedInCategory(spec.category);
      const noSlotLeft = !owned && !levelLocked && slotUsed >= slotLimit;

      const impInfo = VEHICLE_IMPLEMENTS[spec.implement];
      const cargoTags = impInfo.supportedCargos
        .map((c) => `<span class="shop-cargo-chip">${CARGO_CATEGORIES[c].icon} ${CARGO_CATEGORIES[c].label}</span>`)
        .join('');

      const card = document.createElement('div');
      card.className = `shop-card${isActive ? ' is-active' : ''}`;

      const btnClass = isActive
        ? 'shop-card-btn equipped'
        : owned
          ? 'shop-card-btn equip'
          : 'shop-card-btn';
      const btnText = isActive
        ? '✓ Em uso na frota'
        : owned
          ? 'Equipar veículo'
          : levelLocked
            ? `🔒 Requer Sede Nível ${reqBaseLevel}`
            : noSlotLeft
              ? `🔒 Sem vaga (${slotUsed}/${slotLimit}) — Evolua a Sede`
              : `Comprar • € ${spec.priceEur.toLocaleString('pt-BR')}`;

      const isDisabled = isActive || (!owned && (levelLocked || noSlotLeft || !canAfford));

      card.innerHTML = `
        <div class="shop-card-media">
          <span class="shop-card-badge">${spec.badgeText}</span>
          <img src="${spec.imageUrl}" alt="${spec.name}" />
          <div class="shop-card-fallback hidden">
            ${buildVehicleSilhouetteSvg(spec, activeProfile.colorHex)}
            <span>${VEHICLE_CATEGORIES[spec.category].label}</span>
          </div>
        </div>
        <div class="shop-card-body">
          <span class="shop-card-brand">${spec.brand}</span>
          <strong class="shop-card-title">${spec.name}</strong>
          <span class="shop-card-specs">${impInfo.label} • ${spec.capacityKg.toLocaleString('pt-BR')} kg • ${spec.slots} lotes</span>
          <div class="shop-card-tags">${cargoTags}</div>
          <button type="button" class="${btnClass}" data-vehicle-id="${spec.id}" ${isDisabled ? 'disabled' : ''}>${btnText}</button>
        </div>
      `;

      const img = card.querySelector('img')!;
      const fallback = card.querySelector('.shop-card-fallback')!;
      img.addEventListener('error', () => {
        img.classList.add('hidden');
        fallback.classList.remove('hidden');
      });

      const actionBtn = card.querySelector<HTMLButtonElement>('.shop-card-btn')!;
      actionBtn.addEventListener('click', () => {
        if (!activeProfile || !deliverySystem) return;
        if (!owned) {
          if (levelLocked || noSlotLeft) return;
          if (!deliverySystem.spendMoney(spec.priceEur)) return;
          activeProfile = {
            ...activeProfile,
            money: deliverySystem.getMoney(),
            ownedVehicleIds: [...activeProfile.ownedVehicleIds, spec.id],
            savedAt: new Date().toISOString(),
          };
          saveCompanyProfile(activeProfile);
          syncOwnedFleetMeshes();
          refreshContinueButton();
          renderShopModal();
          if (tutorial.isActive() && tutorial.getStep() === 'buy_vehicle') {
            tutorial.setStep('equip_vehicle');
          }
          return;
        }

        // Prevent swapping active vehicle while a route is in progress!
        if (!mustEquipFirstVehicle && deliverySystem.isRouteInProgress()) {
          showShopAlert(
            '⚠️ Você precisa terminar a rota atual e voltar para a Sede antes de trocar de veículo!',
          );
          return;
        }

        // Equip owned vehicle
        activeProfile = {
          ...activeProfile,
          activeVehicleId: spec.id,
          savedAt: new Date().toISOString(),
        };
        saveCompanyProfile(activeProfile);
        deliverySystem.setActiveVehicle(spec);
        deliverySystem.setVehicleVisible(true);
        syncOwnedFleetMeshes();
        refreshVehicleSubtitle();
        refreshContinueButton();

        if (mustEquipFirstVehicle) {
          mustEquipFirstVehicle = false;
          closeShopModal();
          if (tutorial.isActive() && tutorial.getStep() === 'equip_vehicle') {
            tutorial.setStep('open_load_modal');
          }
          return;
        }

        if (!cargoModalEl.classList.contains('hidden')) {
          openCargoLoadingModal();
        }
        renderShopModal();
      });

      shopGridEl.appendChild(card);
    }
  };

  const openShopModal = (): void => {
    if (inMainMenu) return;
    shopAlertBoxEl.classList.add('hidden');
    renderShopModal();
    shopModalEl.classList.remove('hidden');
    syncBaseLoadCardVisibility();
  };

  const closeShopModal = (): void => {
    if (mustEquipFirstVehicle) return;
    shopModalEl.classList.add('hidden');
    syncBaseLoadCardVisibility();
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

    if (snap.completedDeliveries >= 1 && tutorial.isActive() && tutorial.getStep() === 'deliver_first' && snap.state === 'driving') {
      tutorial.setStep('completed');
    }

    cabinGpsTargetEl.textContent = snap.currentTarget.name;
    cabinGpsDistEl.textContent =
      snap.state === 'driving'
        ? `${snap.remainingMeters} m restantes`
        : snap.state === 'waiting_load_at_base'
          ? 'Na Sede — carregue a van'
          : 'Chegou ao destino!';

    if (snap.state === 'waiting_load_at_base') {
      isWaitingLoadAtBase = true;
      const vehicle = deliverySystem?.getActiveVehicle();
      const loadLabel =
        vehicle?.category === 'carreta'
          ? '📦 Carregar Carreta'
          : vehicle?.category === 'caminhao_medio'
            ? '📦 Carregar Caminhão'
            : '📦 Carregar Van';
      if (vehicle) {
        baseLoadTitleEl.textContent = vehicle.name;
        baseLoadCapEl.textContent = `${vehicle.capacityKg.toLocaleString('pt-BR')} kg`;
      }
      btnOpenCargoLoad.textContent = loadLabel;
      routeStatusEl.textContent = mustEquipFirstVehicle
        ? '🏪 Compre e equipe seu primeiro veículo para começar'
        : `🏢 Estacionado na Sede (Vaga #01) — pronto para carregar`;
      deliveryCardEl.classList.add('hidden');
      deliveryAnimModalEl.classList.add('hidden');
      syncBaseLoadCardVisibility();
    } else if (snap.state === 'driving') {
      isWaitingLoadAtBase = false;
      syncBaseLoadCardVisibility();
      const stopLabel =
        snap.currentTarget.kind === 'base'
          ? 'Retornando à Sede'
          : `Destino ${snap.stopIndex + 1}/${snap.totalStops}: ${snap.currentTarget.name}`;
      routeStatusEl.textContent = `🚐 ${stopLabel} • ${snap.remainingMeters} m`;
      deliveryCardEl.classList.add('hidden');
      deliveryAnimModalEl.classList.add('hidden');
    } else if (snap.state === 'arrived_delivery') {
      isWaitingLoadAtBase = false;
      syncBaseLoadCardVisibility();
      deliveryAnimModalEl.classList.add('hidden');
      const kind = snap.currentTarget.kind;
      const isHouse = kind === 'house';
      const isFarm = kind === 'farm';
      routeStatusEl.textContent = `📍 Parado em ${snap.currentTarget.name} — aguardando entrega`;
      if (!inMainMenu) deliveryCardEl.classList.remove('hidden');
      deliveryBadgeEl.textContent = isHouse ? 'RESIDÊNCIA' : isFarm ? 'FAZENDA' : 'EMPRESA';
      deliveryBadgeEl.classList.toggle('company', kind === 'company');
      deliveryBadgeEl.classList.toggle('farm', isFarm);
      deliveryRewardEl.textContent = `+€ ${snap.currentTarget.reward}`;
      deliveryTitleEl.textContent = snap.currentTarget.name;
      deliverySubtitleEl.textContent = isHouse
        ? 'Você estacionou na frente da casa. Bata na porta para entregar a carga.'
        : isFarm
          ? 'Você chegou à fazenda rural. Descarregue o lote agrícola com o responsável.'
          : 'Você encostou na doca da empresa. Assine o documento para liberar a carga.';
      deliveryProgressWrapEl.classList.add('hidden');
      deliveryProgressBarEl.style.width = '0%';
      deliveryActionBtn.disabled = false;
      deliveryActionBtn.textContent = isHouse
        ? '🚪 Bater na porta'
        : isFarm
          ? '🚜 Entregar na Fazenda'
          : '✍️ Assinar documento';

      if (!inMainMenu && tutorial.isActive() && tutorial.getStep() === 'start_route') {
        tutorial.setStep('deliver_first');
      }
    } else if (snap.state === 'delivering') {
      isWaitingLoadAtBase = false;
      syncBaseLoadCardVisibility();
      deliveryCardEl.classList.add('hidden');
      if (tutorial.isActive() && tutorial.getStep() === 'deliver_first') {
        tutorial.pauseDisplay();
      }

      const activeCargo = deliverySystem?.getActiveCargoOption();
      const isLetterAnim =
        snap.currentTarget.kind === 'company' || activeCargo?.animationKind === 'letter';

      routeStatusEl.textContent = isLetterAnim
        ? `✉️ Entregando carta/documento em ${snap.currentTarget.name}...`
        : `📦 Entregando encomenda em ${snap.currentTarget.name}...`;

      if (!inMainMenu) {
        deliveryAnimModalEl.classList.remove('hidden');
        animKickerEl.textContent = isLetterAnim
          ? 'ENTREGA DE CARTA / DOCUMENTO'
          : 'ENTREGA DE ENCOMENDA';
        animTitleEl.textContent = snap.currentTarget.name;
        animItemParcelEl.classList.toggle('hidden', isLetterAnim);
        animItemLetterEl.classList.toggle('hidden', !isLetterAnim);
        animRewardPopEl.textContent = `+€ ${snap.currentTarget.reward}`;
        animProgressBarEl.style.width = `${Math.round(snap.deliveryProgress * 100)}%`;
        animCaptionEl.textContent = isLetterAnim
          ? 'Entregando carta e coletando assinatura na recepção...'
          : 'O morador abriu a porta — entregando a caixa em mãos!';
        const uniformColor = activeProfile?.colorHex ?? '#f59e0b';
        animDriverCapEl.style.background = uniformColor;
        animDriverTorsoEl.style.background = uniformColor;
      }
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

      trafficTester = new TrafficTester(regionData, 30);
      scene.add(trafficTester.group);

      pedestrianSystem = new PedestrianSystem(regionData, 34);
      scene.add(pedestrianSystem.group);

      streetLampSystem = new StreetLampSystem(regionData, 34);
      scene.add(streetLampSystem.group);

      deliverySystem = new DeliverySystem(regionData, updateDeliveryUi);
      scene.add(deliverySystem.group);
      labelManager.addDeliveryLocations(deliverySystem.getLocations());

      const mainFootprints = deliverySystem.getPlacedFootprints();
      const decorative = createDecorativeHousesMesh(regionData, mainFootprints);
      scene.add(decorative.group);
      decorativeHousesLod = decorative;

      const streetTrees = createStreetTreesMesh(regionData, [
        ...mainFootprints,
        ...decorative.footprints,
      ]);
      scene.add(streetTrees.group);
      streetTreesLod = streetTrees;
    }

    const roadMeshGroup = createRoadNetworkMesh(regionData);
    scene.add(roadMeshGroup);
    labelManager.addRegionLabels(regionData);

    totalRoads += regionData.meta.stats.roadSegments;
    for (const ref of regionData.meta.stats.highwayRefs) {
      allHighwayRefs.add(ref);
    }
  }

  refreshVehicleSubtitle();

  statsEl.textContent = `${totalRoads} trechos • 1 Sede • 36 Empresas • 5 Fazendas • 2 Casas • Rodovias: ${Array.from(allHighwayRefs).join(', ')}`;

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
    deliverySystem?.setBaseLevel(profile.baseLevel);
    mustEquipFirstVehicle = !profile.activeVehicleId;
    if (profile.activeVehicleId) {
      deliverySystem?.setActiveVehicle(getVehicleSpecById(profile.activeVehicleId));
      deliverySystem?.setVehicleVisible(true);
    } else {
      deliverySystem?.setVehicleVisible(false);
    }
    syncOwnedFleetMeshes();
    deliverySystem?.restoreProgress(profile.money, profile.completedDeliveries);
    refreshVehicleSubtitle();
    refreshBaseLevelUi();

    inMainMenu = false;
    mainMenuOverlayEl.classList.add('hidden');
    gameHudEl.classList.remove('hidden');

    setCameraMode('overview');
    if (deliverySystem) {
      const [bx, bz] = deliverySystem.getBasePosition();
      cameraController.focusOnPoint(bx, bz, 880, 1.15);
    }

    if (mustEquipFirstVehicle) {
      activeShopTab = 'furgao';
      for (const t of shopTabs) {
        t.classList.toggle('active', t.dataset.shopTab === 'furgao');
      }
      openShopModal();
      if (!profile.tutorialCompleted) {
        tutorial.start(profile.ownedVehicleIds.length > 0 ? 'equip_vehicle' : 'buy_vehicle');
      }
    } else {
      syncBaseLoadCardVisibility();
      if (!profile.tutorialCompleted) {
        tutorial.start('open_load_modal');
      }
    }
    // Never auto-open the cargo loading modal; let the player open it via the centered card when ready
  };

  const returnToMainMenu = (): void => {
    inMainMenu = true;
    shopModalEl.classList.add('hidden');
    cargoModalEl.classList.add('hidden');
    baseLoadCardEl.classList.add('hidden');
    deliveryCardEl.classList.add('hidden');
    deliveryAnimModalEl.classList.add('hidden');
    tutorial.pauseDisplay();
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
    tutorial.start('create_company');
  });

  btnBackFromCreate.addEventListener('click', () => {
    menuCreateViewEl.classList.add('hidden');
    menuHomeViewEl.classList.remove('hidden');
    tutorial.pauseDisplay();
  });

  btnStartCompany.addEventListener('click', () => {
    const cleanName = companyNameInput.value.trim() || 'Albuera Express';
    enterGameWithProfile({
      name: cleanName,
      colorHex: selectedFleetColor,
      money: INITIAL_COMPANY_CAPITAL_EUR,
      completedDeliveries: 0,
      baseLevel: 1,
      ownedVehicleIds: [],
      activeVehicleId: null,
      tutorialCompleted: false,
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

  btnOpenShop.addEventListener('click', () => {
    openShopModal();
  });

  btnOpenBaseUpgrade.addEventListener('click', () => {
    activeShopTab = 'base';
    for (const t of shopTabs) {
      t.classList.toggle('active', t.dataset.shopTab === 'base');
    }
    openShopModal();
  });

  btnCloseShop.addEventListener('click', () => {
    closeShopModal();
  });

  shopModalEl.addEventListener('click', (e) => {
    if (e.target === shopModalEl) closeShopModal();
  });

  for (const tab of shopTabs) {
    tab.addEventListener('click', () => {
      const nextTab = tab.dataset.shopTab as VehicleCategory | 'owned' | 'base';
      if (!nextTab) return;
      activeShopTab = nextTab;
      for (const t of shopTabs) {
        t.classList.toggle('active', t.dataset.shopTab === nextTab);
      }
      renderShopModal();
    });
  }

  btnDevMoney.addEventListener('click', () => {
    deliverySystem?.addMoney(10000);
    if (!shopModalEl.classList.contains('hidden')) {
      renderShopModal();
    }
  });

  btnOpenCargoLoad.addEventListener('click', () => {
    openCargoLoadingModal();
  });

  btnCloseCargo.addEventListener('click', () => {
    cargoModalEl.classList.add('hidden');
    syncBaseLoadCardVisibility();
  });

  cargoModalEl.addEventListener('click', (e) => {
    if (e.target === cargoModalEl) {
      cargoModalEl.classList.add('hidden');
      syncBaseLoadCardVisibility();
    }
  });

  btnStartRoute.addEventListener('click', () => {
    if (!selectedCargoOption) return;
    cargoModalEl.classList.add('hidden');
    syncBaseLoadCardVisibility();
    deliverySystem?.startRoute(selectedCargoOption);
    // Automatically switch camera to Chase/Follow mode when the player starts driving
    setCameraMode('chase');
    if (tutorial.isActive() && tutorial.getStep() === 'start_route') {
      tutorial.pauseDisplay();
    }
  });

  let devAutoPlay = false;
  let devAutoCooldown = 0;
  btnDevAuto?.addEventListener('click', () => {
    devAutoPlay = !devAutoPlay;
    btnDevAuto.classList.toggle('active', devAutoPlay);
    devAutoCooldown = 0;
  });

  let showFpsCounter = false;
  let fpsFrameCount = 0;
  let fpsAccumTime = 0;
  btnDevFps?.addEventListener('click', () => {
    showFpsCounter = !showFpsCounter;
    btnDevFps.classList.toggle('active', showFpsCounter);
    fpsCounterEl?.classList.toggle('hidden', !showFpsCounter);
    fpsFrameCount = 0;
    fpsAccumTime = 0;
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
    if (key === 'escape') {
      if (!shopModalEl.classList.contains('hidden')) closeShopModal();
      else if (!cargoModalEl.classList.contains('hidden')) {
        cargoModalEl.classList.add('hidden');
        syncBaseLoadCardVisibility();
      }
    } else if (key === 'l') {
      if (shopModalEl.classList.contains('hidden')) openShopModal();
      else closeShopModal();
    } else if (key === 'g' && gridHelper) {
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

  const gpsPinProjectVec = new THREE.Vector3();
  let lastTime = performance.now();
  let lastLabelsOpacity = '';
  let lastCompassYaw = '';
  let lastReadoutText = '';
  let lastTimeText = '';
  let lastPinWidth = 0;
  let lastPinVisible = false;

  function animate(now: number): void {
    requestAnimationFrame(animate);
    const dt = (now - lastTime) / 1000;
    lastTime = now;

    const simDt = dt * (inMainMenu ? 1 : simSpeed);
    if (showFpsCounter && fpsCounterEl) {
      fpsFrameCount += 1;
      fpsAccumTime += dt;
      if (fpsAccumTime >= 0.25) {
        const fps = Math.round(fpsFrameCount / fpsAccumTime);
        fpsCounterEl.textContent = `${fps} FPS`;
        fpsCounterEl.classList.toggle('fps-mid', fps >= 30 && fps < 50);
        fpsCounterEl.classList.toggle('fps-low', fps < 30);
        fpsFrameCount = 0;
        fpsAccumTime = 0;
      }
    }

    if (!inMainMenu) {
      deliverySystem?.update(simDt, dt);
      // DEV Auto-Play mode: automatically loads the best cargo at Base HQ and completes deliveries
      if (devAutoPlay && deliverySystem && !mustEquipFirstVehicle) {
        devAutoCooldown -= dt;
        if (devAutoCooldown <= 0) {
          if (isWaitingLoadAtBase) {
            const opts = deliverySystem.getCargoLoadOptions();
            if (opts.length > 0) {
              const best = [...opts].sort((a, b) => b.totalReward - a.totalReward)[0];
              cargoModalEl.classList.add('hidden');
              deliverySystem.startRoute(best);
              devAutoCooldown = 0.6;
            }
          } else if (!deliveryCardEl.classList.contains('hidden')) {
            deliverySystem.triggerDeliveryAction();
            devAutoCooldown = 0.6;
          }
        }
      }
    }

    const vanAnchor = deliverySystem?.getCameraAnchor();
    cameraController.update(dt, vanAnchor);
    skyDayNight.update(simDt, camera.position);
    const nightFactor = skyDayNight.getNightFactor();
    streetLampSystem?.update(camera.position, nightFactor);
    deliverySystem?.setHeadlightsFactor(nightFactor);
    if (btnDevTime) {
      const snap = skyDayNight.getSnapshot();
      const nextTimeText = `${snap.phaseIcon} ${snap.timeLabel}`;
      if (nextTimeText !== lastTimeText) {
        btnDevTime.textContent = nextTimeText;
        btnDevTime.title = `${snap.phaseName} (${snap.timeLabel}) — Clique para alternar horário`;
        lastTimeText = nextTimeText;
      }
    }

    // Dynamic per-object 3D camera-distance LOD, 70m traffic culling, and chase/cabin-only pedestrians
    const camDist = cameraController.getDistanceMeters();
    const camAlt = cameraController.getAltitudeMeters();
    const camMode = cameraController.getMode();
    const showTraffic = !inMainMenu && (camDist <= 70 || camAlt <= 70);
    if (trafficTester) {
      trafficTester.group.visible = showTraffic;
      if (showTraffic) {
        trafficTester.update(simDt);
        trafficTester.updateVisibilityByCamera(camera.position, 175);
      }
    }
    const showPedestrians = !inMainMenu && (camMode === 'chase' || camMode === 'interior');
    pedestrianSystem?.update(simDt, showPedestrians, camera.position, 135);
    decorativeHousesLod?.updateLod(camera.position);
    streetTreesLod?.updateLod(camera.position);
    deliverySystem?.updateLod(camera.position);

    renderer.render(scene, camera);

    // Update 2D PNG GPS pin above active vehicle with dynamic zoom scaling (larger when zoomed out!)
    const showGpsPin =
      !inMainMenu &&
      cameraController.getMode() !== 'interior' &&
      Boolean(vanAnchor && deliverySystem?.isVehicleVisible());
    if (showGpsPin && vanAnchor) {
      gpsPinProjectVec.set(vanAnchor.position.x, vanAnchor.position.y + 3.2, vanAnchor.position.z);
      gpsPinProjectVec.project(camera);
      if (gpsPinProjectVec.z <= 1) {
        const sx = (gpsPinProjectVec.x * 0.5 + 0.5) * window.innerWidth;
        const sy = (-gpsPinProjectVec.y * 0.5 + 0.5) * window.innerHeight;
        const distFactor = THREE.MathUtils.clamp((camDist - 35) / 1800, 0, 1);
        const pinWidth = Math.round(38 + distFactor * 34);
        const bobPx = Math.sin(now * 0.0045) * 4;
        if (pinWidth !== lastPinWidth) {
          vehicleGpsPinEl.style.width = `${pinWidth}px`;
          lastPinWidth = pinWidth;
        }
        vehicleGpsPinEl.style.transform = `translate3d(${sx.toFixed(1)}px, ${(sy - 8 + bobPx).toFixed(1)}px, 0) translate(-50%, -100%)`;
        if (!lastPinVisible) {
          vehicleGpsPinEl.classList.remove('hidden');
          lastPinVisible = true;
        }
      } else if (lastPinVisible) {
        vehicleGpsPinEl.classList.add('hidden');
        lastPinVisible = false;
      }
    } else if (lastPinVisible) {
      vehicleGpsPinEl.classList.add('hidden');
      lastPinVisible = false;
    }

    // Hide street/location labels on the cinematic main menu for a clean title screen
    const nextLabelsOpacity = inMainMenu ? '0' : '1';
    if (nextLabelsOpacity !== lastLabelsOpacity) {
      labelsLayer.style.opacity = nextLabelsOpacity;
      lastLabelsOpacity = nextLabelsOpacity;
    }
    if (!inMainMenu) {
      labelManager.update(camera, camDist, deliverySystem?.getActiveTargetId());
    }
    tutorial.syncArrowPosition(false, now);

    const yawDegStr = ((-cameraController.getYawRadians() * 180) / Math.PI).toFixed(1);
    if (yawDegStr !== lastCompassYaw) {
      compassNeedleEl.style.transform = `rotate(${yawDegStr}deg)`;
      lastCompassYaw = yawDegStr;
    }

    const modeLabel =
      cameraController.getMode() === 'interior'
        ? 'Cabine'
        : cameraController.getMode() === 'chase'
          ? 'Seguir'
          : `Alt: ${camAlt} m • Incl: ${cameraController.getPitchDegrees()}°`;
    if (modeLabel !== lastReadoutText) {
      readoutEl.textContent = modeLabel;
      lastReadoutText = modeLabel;
    }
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
