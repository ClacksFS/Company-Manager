import * as THREE from 'three';
import './style.css';
import {
  BASE_HQ_LEVELS,
  canCategoryBeStored,
  canVehicleCarry,
  CARGO_CATEGORIES,
  createInitialGaragesState,
  GARAGE_CONFIGS,
  getGarageAddSlotCost,
  getGarageMaxSlots,
  getGarageSizeLabel,
  getGarageSizeUpgradeCost,
  getGarageSlotTierLabel,
  getGarageSlotTierUpgradeCost,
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
  type GarageSizeLevel,
  type GarageSlotTier,
  type VehicleCategory,
} from './types/logistics';
import type { MapManifest, RegionMapData } from './types/map';
import { CameraController, type CameraMode } from './world/CameraController';
import { ContractSystem, type ContractOffer } from './world/ContractSystem';
import { DeliverySystem, type DeliverySnapshot } from './world/DeliverySystem';
import { DriverSystem, type DriverCandidate } from './world/DriverSystem';
import { GarageSystem } from './world/GarageSystem';
import { LabelManager } from './world/LabelManager';
import { createRealisticTerrain } from './world/LanduseBuilder';
import { createRoadNetworkMesh } from './world/RoadNetworkBuilder';
import { PedestrianSystem } from './world/PedestrianSystem';
import {
  deleteSaveSlot,
  FLEET_COLORS,
  loadAllSaveSlots,
  loadSaveSlot,
  SAVE_SLOT_IDS,
  saveToSlot,
  type CompanyProfile,
  type SaveSlotId,
} from './world/SaveManager';
import { SkyDayNightSystem } from './world/SkyDayNightSystem';
import { StreetLampSystem } from './world/StreetLampSystem';
import { TrafficTester } from './world/TrafficTester';
import {
  createDecorativeHousesMesh,
  createNeighborhoodFencesMesh,
  createStreetTreesMesh,
} from './world/TownHousesBuilder';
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
  const saveSlotsListEl = document.getElementById('save-slots-list') as HTMLDivElement;
  const createSlotKickerEl = document.getElementById('create-slot-kicker') as HTMLSpanElement;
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

  // Contracts modal & Level-up HUD elements
  const contractsModalEl = document.getElementById('contracts-modal') as HTMLDivElement;
  const contractsListEl = document.getElementById('contracts-list') as HTMLDivElement;
  const contractsWarehousePillEl = document.getElementById('contracts-warehouse-pill') as HTMLDivElement;
  const contractsAlertBoxEl = document.getElementById('contracts-alert-box') as HTMLDivElement;
  const tabContractsOffersEl = document.getElementById('tab-contracts-offers') as HTMLButtonElement;
  const tabContractsWarehouseEl = document.getElementById('tab-contracts-warehouse') as HTMLButtonElement;
  const btnOpenContracts = document.getElementById('btn-open-contracts') as HTMLButtonElement;
  const btnCloseContracts = document.getElementById('btn-close-contracts') as HTMLButtonElement;
  const contractsTabs = Array.from(document.querySelectorAll<HTMLButtonElement>('.contracts-tab'));

  const hudLevelLabelEl = document.getElementById('hud-level-label') as HTMLElement;
  const hudXpTextEl = document.getElementById('hud-xp-text') as HTMLSpanElement;
  const hudXpFillEl = document.getElementById('hud-xp-fill') as HTMLDivElement;
  const levelUpToastEl = document.getElementById('level-up-toast') as HTMLDivElement;
  const levelUpTitleEl = document.getElementById('level-up-title') as HTMLElement;
  const levelUpDescEl = document.getElementById('level-up-desc') as HTMLParagraphElement;

  // In-game HUD elements
  const gameHudEl = document.getElementById('game-hud') as HTMLDivElement;
  const hudCompanyNameEl = document.getElementById('hud-company-name') as HTMLHeadingElement;
  const hudCompanyDotEl = document.getElementById('hud-company-dot') as HTMLSpanElement;
  const btnOpenMenu = document.getElementById('btn-open-menu') as HTMLButtonElement;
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
  let activeSaveSlot: SaveSlotId = 1;
  let activeProfile: CompanyProfile | null = null;
  let selectedFleetColor = FLEET_COLORS[0].hex;
  let selectedContractId: string | null = null;
  let activeShopTab: VehicleCategory | 'owned' | 'base' = 'furgao';
  let mustEquipFirstVehicle = false;
  let pendingVisitOffer: ContractOffer | null = null;
  let focusedUpgradeGarageId: string | null = null;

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

  let enterGameWithProfileFn: ((profile: CompanyProfile) => void) | null = null;

  const saveCompanyProfile = (profile: CompanyProfile): void => {
    const withContracts: CompanyProfile = {
      ...profile,
      companyLevel: contractSystem ? contractSystem.getCompanyLevel() : profile.companyLevel,
      xp: contractSystem ? contractSystem.getXp() : profile.xp,
      acceptedContracts: contractSystem
        ? contractSystem.getAcceptedContracts()
        : profile.acceptedContracts ?? [],
      hiredDrivers: driverSystem.getHiredDrivers(),
      savedAt: new Date().toISOString(),
    };
    activeProfile = withContracts;
    saveToSlot(activeSaveSlot, withContracts);
  };

  const refreshContinueButton = (): void => {
    if (!saveSlotsListEl) return;
    const allSlots = loadAllSaveSlots();
    saveSlotsListEl.innerHTML = '';

    for (const slotId of SAVE_SLOT_IDS) {
      const saved = allSlots[slotId];
      const card = document.createElement('div');
      card.className = `save-slot-card${saved ? ' occupied' : ''}`;

      if (saved) {
        const vehCount = saved.ownedVehicleIds.length;
        const drvCount = saved.hiredDrivers.length;
        const ctrCount = saved.acceptedContracts.length;
        card.innerHTML = `
          <div class="save-slot-info">
            <span class="save-slot-tag">SLOT ${slotId} • ⭐ NV. ${saved.companyLevel} (${saved.xp} XP)</span>
            <strong>${saved.name}</strong>
            <span class="save-slot-meta">€ ${saved.money.toLocaleString('pt-BR')} • ${saved.completedDeliveries} entregas • ${vehCount} veículos • ${drvCount} motoristas${ctrCount > 0 ? ` • ${ctrCount} contratos` : ''}</span>
          </div>
          <div class="save-slot-actions">
            <button type="button" class="save-slot-btn play" data-slot-play="${slotId}">▶️ Continuar</button>
            <button type="button" class="save-slot-btn del" data-slot-del="${slotId}" title="Apagar Slot ${slotId}">🗑️</button>
          </div>
        `;
        card.querySelector(`[data-slot-play="${slotId}"]`)!.addEventListener('click', () => {
          activeSaveSlot = slotId;
          const fresh = loadSaveSlot(slotId);
          if (fresh && enterGameWithProfileFn) enterGameWithProfileFn(fresh);
        });
        card.querySelector(`[data-slot-del="${slotId}"]`)!.addEventListener('click', () => {
          deleteSaveSlot(slotId);
          refreshContinueButton();
        });
      } else {
        card.innerHTML = `
          <div class="save-slot-info">
            <span class="save-slot-tag">SLOT ${slotId} • VAZIO</span>
            <strong>Espaço Disponível</strong>
            <span class="save-slot-meta">Inicie uma nova transportadora em La Albuera</span>
          </div>
          <div class="save-slot-actions">
            <button type="button" class="save-slot-btn new" data-slot-new="${slotId}">➕ Novo Jogo</button>
          </div>
        `;
        card.querySelector(`[data-slot-new="${slotId}"]`)!.addEventListener('click', () => {
          activeSaveSlot = slotId;
          if (createSlotKickerEl) {
            createSlotKickerEl.textContent = `NOVA TRANSPORTADORA • SLOT ${slotId}`;
          }
          menuHomeViewEl.classList.add('hidden');
          menuCreateViewEl.classList.remove('hidden');
          companyNameInput.focus();
          tutorial.start('create_company');
        });
      }

      saveSlotsListEl.appendChild(card);
    }
  };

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
  let contractSystem: ContractSystem | null = null;
  let garageSystem: GarageSystem | null = null;
  const driverSystem = new DriverSystem();
  let activeRegionData: RegionMapData | null = null;
  let selectedFleetPointId: string | null = 'base-hq';
  let driversView: 'recruit' | 'pick_garage' | 'pick_vehicle' | 'team' = 'recruit';
  let hiringCandidate: DriverCandidate | null = null;
  let hiringGarageId: string | null = null;
  let decorativeHousesLod: { updateLod: (cameraPos: THREE.Vector3) => void } | null = null;
  let streetTreesLod: { updateLod: (cameraPos: THREE.Vector3) => void } | null = null;
  let neighborhoodFencesLod: { updateLod: (cameraPos: THREE.Vector3) => void } | null = null;
  let gridHelper: THREE.GridHelper | null = null;
  let activeContractsTab: 'offers' | 'warehouse' | 'stocks' = 'offers';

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
    if (!deliverySystem || !contractSystem) return;
    const vehicle = deliverySystem.getActiveVehicle();
    const { noun, roofLabel, plate } = getVehicleLabelForLoading(vehicle);
    const totalSlots = vehicle.slots;

    const warehouseContracts = contractSystem
      .getAcceptedContracts()
      .filter((c) => c.status === 'in_warehouse' && c.remainingLoads > 0);
    const selectedContract =
      warehouseContracts.find((c) => c.id === selectedContractId && canVehicleCarry(vehicle, c.cargoCategory)) ?? null;
    if (!selectedContract) {
      selectedContractId = null;
    }

    const loadsThisTrip = selectedContract
      ? Math.min(selectedContract.remainingLoads, totalSlots)
      : 0;
    const tripWeightKg = selectedContract ? loadsThisTrip * selectedContract.weightPerLoadKg : 0;
    const tripRewardEur = selectedContract ? loadsThisTrip * selectedContract.rewardPerLoadEur : 0;
    const remainingAfterTrip = selectedContract ? selectedContract.remainingLoads - loadsThisTrip : 0;

    cargoKickerEl.textContent = `SEDE • CARREGAMENTO (${VEHICLE_CATEGORIES[vehicle.category].label.toUpperCase()})`;
    cargoTitleEl.textContent = `Carregue ${vehicle.category === 'caminhao_medio' ? 'seu' : 'sua'} ${noun} — ${vehicle.name}`;
    cargoSubtitleEl.textContent = `Capacidade: ${totalSlots} cargas (${vehicle.capacityKg.toLocaleString('pt-BR')} kg) • ${VEHICLE_IMPLEMENTS[vehicle.implement].label}. Carregue exclusivamente contratos aceitos no Armazém da Sede.`;
    truckBayRoofEl.textContent = roofLabel;
    truckPlateEl.textContent = plate;

    cargoCounterEl.textContent = selectedContract
      ? `${loadsThisTrip} / ${totalSlots} cargas • € ${tripRewardEur.toLocaleString('pt-BR')}`
      : `0 / ${totalSlots} cargas`;

    // Rebuild bay slots dynamically (4 for Van, 8 for Caminhão Médio, 12 for Carreta)
    truckSlotsEl.className = `truck-slots slots-${totalSlots}`;
    truckSlotsEl.innerHTML = '';
    for (let i = 0; i < totalSlots; i++) {
      const filled = selectedContract !== null && i < loadsThisTrip;
      const slotEl = document.createElement('div');
      slotEl.className = `truck-slot${filled ? ' filled' : ''}`;
      slotEl.innerHTML = filled
        ? `<span class="slot-icon">${selectedContract!.cargoIcon}</span><span>${selectedContract!.weightPerLoadKg}kg</span>`
        : `<span>Vazio</span>`;
      truckSlotsEl.appendChild(slotEl);
    }

    cargoProductsGridEl.innerHTML = '';
    if (warehouseContracts.length === 0) {
      const emptyBox = document.createElement('div');
      emptyBox.className = 'cargo-empty-warehouse';
      emptyBox.innerHTML = `
        <p><strong>Armazém da Sede vazio!</strong><br/>Para carregar seu veículo, aceite primeiro um ou mais contratos na Central de Contratos.</p>
        <button type="button" class="contract-btn" id="btn-go-contracts-from-load">📋 Abrir Contratos</button>
      `;
      emptyBox.querySelector('button')!.addEventListener('click', () => {
        cargoModalEl.classList.add('hidden');
        activeContractsTab = 'offers';
        for (const t of contractsTabs) {
          t.classList.toggle('active', t.dataset.contractsTab === 'offers');
        }
        openContractsModal();
      });
      cargoProductsGridEl.appendChild(emptyBox);
    } else {
      for (const c of warehouseContracts) {
        const compatible = canVehicleCarry(vehicle, c.cargoCategory);
        const isSelected = selectedContract?.id === c.id;
        const catInfo = CARGO_CATEGORIES[c.cargoCategory];
        const tripsNeeded = Math.ceil(c.remainingLoads / Math.max(1, totalSlots));
        const willLoad = Math.min(c.remainingLoads, totalSlots);
        const thisTripPay = willLoad * c.rewardPerLoadEur;

        const tripsClass = !compatible ? 'locked' : c.deliveredLoads > 0 ? 'partial' : '';
        const tripsLabel = !compatible
          ? `🔒 Requer veículo com ${catInfo.label}`
          : tripsNeeded > 1
            ? `${c.remainingLoads}/${c.totalLoads} cargas restantes • ${tripsNeeded} viagens com ${vehicle.name}`
            : c.deliveredLoads > 0
              ? `Última viagem! (${c.remainingLoads}/${c.totalLoads} cargas restantes)`
              : `${c.remainingLoads} cargas • 1 viagem`;

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `cargo-product-btn${isSelected ? ' loaded' : ''}`;
        btn.disabled = !compatible;
        btn.dataset.contractId = c.id;
        btn.innerHTML = `
          <span class="cargo-prod-icon">${c.specialMission ? c.specialMission.characterAvatar : c.cargoIcon}</span>
          <div class="cargo-prod-info">
            <strong>${c.specialMission ? `⭐ ${c.specialMission.eventTitle}` : `${c.locationName} — ${c.cargoLabel}`}${renderPriceTrendBadge(c.priceDeltaPct)}</strong>
            <span><em class="cargo-load-trips ${tripsClass}">${tripsLabel}</em> • Prazo: ${formatTimer(c.deliveryTimeLeftSec)}</span>
          </div>
          <span class="cargo-prod-reward">${isSelected ? `✓ ${willLoad} cargas` : `+€ ${thisTripPay.toLocaleString('pt-BR')}`}</span>
        `;
        btn.addEventListener('click', () => {
          if (!compatible) return;
          selectedContractId = c.id;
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
    }

    const ready = selectedContract !== null && loadsThisTrip > 0;
    btnStartRoute.disabled = !ready;
    btnStartRoute.textContent = ready
      ? `🚚 Iniciar Viagem (+€ ${tripRewardEur.toLocaleString('pt-BR')})`
      : warehouseContracts.length === 0
        ? '📋 Aceite um contrato primeiro'
        : '🚚 Selecione um contrato';
    cargoHintEl.textContent = ready
      ? remainingAfterTrip > 0
        ? `Carregando ${loadsThisTrip} de ${selectedContract!.remainingLoads} cargas (${tripWeightKg} kg). Restarão ${remainingAfterTrip} na Sede para a próxima viagem!`
        : `Carregando todas as ${loadsThisTrip} cargas (${tripWeightKg} kg) — entrega completa do contrato!`
      : warehouseContracts.length === 0
        ? 'Você só pode carregar a van com contratos aceitos na Central de Contratos.'
        : 'Clique em um contrato aceito acima para preencher o baú do veículo.';
  };

  let isWaitingLoadAtBase = true;

  const syncBaseLoadCardVisibility = (): void => {
    const modalOpen =
      !cargoModalEl.classList.contains('hidden') ||
      !shopModalEl.classList.contains('hidden') ||
      !contractsModalEl.classList.contains('hidden') ||
      Boolean(fleetMapModalEl && !fleetMapModalEl.classList.contains('hidden')) ||
      Boolean(garageUpgradeModalEl && !garageUpgradeModalEl.classList.contains('hidden')) ||
      Boolean(driversModalEl && !driversModalEl.classList.contains('hidden'));
    const shouldShow = !inMainMenu && !mustEquipFirstVehicle && isWaitingLoadAtBase && !modalOpen;
    baseLoadCardEl.classList.toggle('hidden', !shouldShow);
  };

  let levelUpToastTimer: number | null = null;
  const showLevelUpToast = (title: string, desc: string): void => {
    levelUpTitleEl.textContent = title;
    levelUpDescEl.textContent = desc;
    levelUpToastEl.classList.remove('hidden');
    if (levelUpToastTimer !== null) window.clearTimeout(levelUpToastTimer);
    levelUpToastTimer = window.setTimeout(() => {
      levelUpToastEl.classList.add('hidden');
    }, 5200);
  };

  let contractsAlertTimer: number | null = null;
  const showContractsAlert = (msg: string): void => {
    contractsAlertBoxEl.textContent = msg;
    contractsAlertBoxEl.classList.remove('hidden');
    if (contractsAlertTimer !== null) window.clearTimeout(contractsAlertTimer);
    contractsAlertTimer = window.setTimeout(() => {
      contractsAlertBoxEl.classList.add('hidden');
    }, 4200);
  };

  const formatTimer = (sec: number): string => {
    const s = Math.max(0, Math.ceil(sec));
    const m = Math.floor(s / 60);
    const rem = s % 60;
    return `${m}:${String(rem).padStart(2, '0')}`;
  };

  const refreshContractsAndLevelHud = (): void => {
    if (!contractSystem) return;
    const lvl = contractSystem.getCompanyLevel();
    const xp = contractSystem.getXp();
    const xpNeed = contractSystem.getXpToNextLevel();
    const pct = Math.min(100, Math.round((xp / Math.max(1, xpNeed)) * 100));
    const unlocked = contractSystem.getUnlockedCount();
    hudLevelLabelEl.textContent = `⭐ Nv. ${lvl}`;
    hudXpTextEl.textContent = `${xp}/${xpNeed} XP`;
    hudXpFillEl.style.width = `${pct}%`;
    document.getElementById('hud-level-box')!.title =
      `Nível ${lvl} (${xp}/${xpNeed} XP) • ${unlocked.unlocked}/${unlocked.total} clientes em La Albuera conhecem sua empresa`;

    const offersCount = contractSystem.getOffers().length;
    const wh = contractSystem.getWarehouseStats();
    btnOpenContracts.textContent = `📋 Contratos (${offersCount}${wh.used > 0 ? ` • ${wh.used}` : ''})`;
    tabContractsOffersEl.textContent = `📥 Ofertas (${offersCount})`;
    tabContractsWarehouseEl.textContent = `📦 Armazém da Sede (${wh.used}/${wh.capacity})`;
    contractsWarehousePillEl.textContent = `📦 Armazém: ${wh.used}/${wh.capacity}`;
  };

  const renderPriceTrendBadge = (deltaPct: number): string => {
    const cls = deltaPct >= 5 ? 'up' : deltaPct <= -5 ? 'down' : 'flat';
    const text = deltaPct >= 5 ? `▲ +${deltaPct}%` : deltaPct <= -5 ? `▼ ${deltaPct}%` : 'Estável';
    return `<span class="price-trend ${cls}" title="Flutuação de preço do mercado">${text}</span>`;
  };

  const renderContractsModal = (): void => {
    if (!contractSystem || !deliverySystem) return;
    refreshContractsAndLevelHud();
    contractsListEl.innerHTML = '';

    if (activeContractsTab === 'offers') {
      const offers = contractSystem.getOffers();
      if (offers.length === 0) {
        contractsListEl.innerHTML =
          '<p class="contract-meta">Nenhuma oferta no momento. Novas empresas enviarão pedidos em instantes...</p>';
        return;
      }
      const activeVeh = deliverySystem.getActiveVehicle();
      for (const offer of offers) {
        const pct = Math.max(0, Math.min(100, (offer.acceptTimeLeftSec / offer.acceptDurationSec) * 100));
        const tripsEst = Math.ceil(offer.totalLoads / Math.max(1, activeVeh.slots));
        const tripText = tripsEst > 1 ? `${offer.totalLoads} cargas (~${tripsEst} viagens)` : `${offer.totalLoads} cargas (1 viagem)`;
        const sp = offer.specialMission;
        const row = document.createElement('div');
        row.className = `contract-row${sp ? ' special-mission' : ''}`;
        row.innerHTML = `
          <div class="contract-icon${sp ? ' special' : ''}">${sp ? sp.characterAvatar : offer.cargoIcon}</div>
          <div class="contract-info">
            ${sp ? `<div class="special-mission-banner">⭐ MISSÃO ESPECIAL • ${sp.characterName} (${sp.characterRole})</div>` : ''}
            <div class="contract-title-line">
              <strong>${sp ? sp.eventTitle : `${offer.locationName} — ${offer.cargoLabel}`}</strong>
              ${renderPriceTrendBadge(offer.priceDeltaPct)}
              <span class="contract-xp-badge">⚡ +${offer.baseXp} XP (+${offer.bonusXpPct}% no prazo)</span>
            </div>
            ${sp ? `<span class="special-mission-quote">“${sp.quote}”</span>` : ''}
            <span class="contract-meta"><b>${tripText}</b> • ${offer.weightKg} kg • Expira p/ aceitar em <b>${formatTimer(offer.acceptTimeLeftSec)}</b> • Prazo entrega: ${formatTimer(offer.deliveryDurationSec)}</span>
            <div class="contract-timer-bar"><div class="contract-timer-fill${pct < 30 ? ' urgent' : ''}" style="width:${pct.toFixed(0)}%"></div></div>
          </div>
          <div class="contract-actions">
            <span class="contract-pay">+€ ${offer.rewardEur}</span>
            <button type="button" class="contract-btn${sp ? ' special' : ''}">Aceitar</button>
          </div>
        `;
        row.querySelector('button')!.addEventListener('click', () => {
          const res = contractSystem!.acceptOffer(offer.id);
          if (!res.ok && res.error) showContractsAlert(res.error);
          else if (activeProfile) saveCompanyProfile(activeProfile);
          renderContractsModal();
        });
        contractsListEl.appendChild(row);
      }
      return;
    }

    if (activeContractsTab === 'warehouse') {
      const accepted = contractSystem.getAcceptedContracts();
      if (accepted.length === 0) {
        contractsListEl.innerHTML =
          '<p class="contract-meta">Armazém da Sede vazio. Aceite contratos na aba "Ofertas" para poder carregar seu veículo.</p>';
        return;
      }
      const inRoute = deliverySystem.isRouteInProgress();
      const activeVeh = deliverySystem.getActiveVehicle();
      for (const c of accepted) {
        const pct = Math.max(0, Math.min(100, (c.deliveryTimeLeftSec / c.deliveryDurationSec) * 100));
        const isTransit = c.status === 'in_transit';
        const tripsLeft = Math.ceil(c.remainingLoads / Math.max(1, activeVeh.slots));
        const progressText =
          c.deliveredLoads > 0
            ? `Entregues: <b>${c.deliveredLoads}/${c.totalLoads}</b> • Faltam <b>${c.remainingLoads}</b> (${tripsLeft} ${tripsLeft === 1 ? 'viagem' : 'viagens'})`
            : `<b>${c.remainingLoads}/${c.totalLoads} cargas</b> (${tripsLeft} ${tripsLeft === 1 ? 'viagem' : 'viagens'} com ${activeVeh.name})`;
        const sp = c.specialMission;
        const row = document.createElement('div');
        row.className = `contract-row${isTransit ? ' in-transit' : ''}${sp ? ' special-mission' : ''}`;
        row.innerHTML = `
          <div class="contract-icon${sp ? ' special' : ''}">${sp ? sp.characterAvatar : c.cargoIcon}</div>
          <div class="contract-info">
            ${sp ? `<div class="special-mission-banner">⭐ MISSÃO ESPECIAL • ${sp.characterName}</div>` : ''}
            <div class="contract-title-line">
              <strong>${sp ? sp.eventTitle : `${c.locationName} — ${c.cargoLabel}`}</strong>
              ${renderPriceTrendBadge(c.priceDeltaPct)}
              <span class="contract-xp-badge">${isTransit ? `🚚 LEVANDO ${c.inTransitLoads} CARGAS` : c.deliveryTimeLeftSec > 0 ? `⚡ +${c.bonusXpPct}% XP ativo` : 'Sem bônus de tempo'}</span>
            </div>
            <span class="contract-meta">${progressText} • Prazo: <b>${formatTimer(c.deliveryTimeLeftSec)}</b></span>
            <div class="contract-timer-bar"><div class="contract-timer-fill${pct < 25 ? ' urgent' : ''}" style="width:${pct.toFixed(0)}%"></div></div>
          </div>
          <div class="contract-actions">
            <span class="contract-pay">+€ ${c.rewardEur}</span>
            <button type="button" class="contract-btn launch" ${isTransit || inRoute || mustEquipFirstVehicle ? 'disabled' : ''}>
              ${isTransit ? 'Em entrega' : inRoute ? 'Volte à Sede' : '📦 Carregar na Doca'}
            </button>
          </div>
        `;
        row.querySelector('button')!.addEventListener('click', () => {
          closeContractsModal();
          openCargoLoadingModal(c.id);
        });
        contractsListEl.appendChild(row);
      }
      return;
    }

    // Tab 3: Live mini-inventories of unlocked city clients
    const stocks = contractSystem.getCompanyStocks().sort((a, b) => a.stockPct - b.stockPct);
    const grid = document.createElement('div');
    grid.className = 'stock-grid';
    for (const s of stocks) {
      const pct = Math.round(s.stockPct);
      const cls = pct < 30 ? 'low' : pct < 60 ? 'mid' : '';
      const card = document.createElement('div');
      card.className = 'stock-card';
      card.innerHTML = `
        <div class="stock-card-head">
          <strong>${s.name}</strong>
          <span>${pct}%</span>
        </div>
        <div class="stock-bar-track"><div class="stock-bar-fill ${cls}" style="width:${pct}%"></div></div>
        <span class="contract-meta">${pct < 45 ? '⚠️ Precisa de reposição' : 'Estoque estável'}</span>
      `;
      grid.appendChild(card);
    }
    contractsListEl.appendChild(grid);
  };

  const openContractsModal = (): void => {
    if (inMainMenu) return;
    contractsAlertBoxEl.classList.add('hidden');
    renderContractsModal();
    contractsModalEl.classList.remove('hidden');
    syncBaseLoadCardVisibility();
  };

  const closeContractsModal = (): void => {
    contractsModalEl.classList.add('hidden');
    syncBaseLoadCardVisibility();
  };

  const openCargoLoadingModal = (preselectContractId?: string): void => {
    if (!deliverySystem || mustEquipFirstVehicle) return;
    selectedContractId = preselectContractId ?? null;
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
    const baseSpecs: FleetVehicleSpec[] = [];
    for (let i = 0; i < activeProfile.ownedVehicleIds.length; i++) {
      const home = activeProfile.vehicleHomes[i] ?? 'base-hq';
      if (home === 'base-hq') {
        baseSpecs.push(getVehicleSpecById(activeProfile.ownedVehicleIds[i]));
      }
    }
    deliverySystem.setOwnedFleet(baseSpecs);
    garageSystem?.syncParkedVehicles(
      activeProfile.ownedVehicleIds,
      activeProfile.vehicleHomes,
      activeProfile.colorHex,
    );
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

  const btnOpenFleetMap = document.getElementById('btn-open-fleet-map') as HTMLButtonElement | null;
  const fleetMapModalEl = document.getElementById('fleet-map-modal') as HTMLDivElement | null;
  const btnCloseFleetMap = document.getElementById('btn-close-fleet-map') as HTMLButtonElement | null;
  const btnOpenGarageUpgradesAll = document.getElementById('btn-open-garage-upgrades-all') as HTMLButtonElement | null;
  const fleetMapSummaryEl = document.getElementById('fleet-map-summary') as HTMLDivElement | null;
  const fleetMapCanvasEl = document.getElementById('fleet-map-canvas') as HTMLCanvasElement | null;
  const fleetMapPinsEl = document.getElementById('fleet-map-pins') as HTMLDivElement | null;
  const fleetInspectorCardEl = document.getElementById('fleet-inspector-card') as HTMLDivElement | null;
  const fleetBaysDrawerEl = document.getElementById('fleet-bays-drawer') as HTMLDivElement | null;
  const fleetPointsListEl = document.getElementById('fleet-points-list') as HTMLDivElement | null;
  const garageUpgradeModalEl = document.getElementById('garage-upgrade-modal') as HTMLDivElement | null;
  const garageUpgTitleEl = document.getElementById('garage-upg-title') as HTMLHeadingElement | null;
  const garageUpgBalanceEl = document.getElementById('garage-upg-balance') as HTMLDivElement | null;
  const garageUpgGridEl = document.getElementById('garage-upg-grid') as HTMLDivElement | null;
  const btnBackToFleetMap = document.getElementById('btn-back-to-fleet-map') as HTMLButtonElement | null;
  const btnCloseGarageUpg = document.getElementById('btn-close-garage-upg') as HTMLButtonElement | null;
  const btnOpenDriversFromFleet = document.getElementById('btn-open-drivers-from-fleet') as HTMLButtonElement | null;
  const driversModalEl = document.getElementById('drivers-modal') as HTMLDivElement | null;
  const driversModalTitleEl = document.getElementById('drivers-modal-title') as HTMLHeadingElement | null;
  const driversModalSubtitleEl = document.getElementById('drivers-modal-subtitle') as HTMLParagraphElement | null;
  const driversBalancePillEl = document.getElementById('drivers-balance-pill') as HTMLDivElement | null;
  const btnDriversTabToggle = document.getElementById('btn-drivers-tab-toggle') as HTMLButtonElement | null;
  const btnDriversBackFleet = document.getElementById('btn-drivers-back-fleet') as HTMLButtonElement | null;
  const btnCloseDrivers = document.getElementById('btn-close-drivers') as HTMLButtonElement | null;
  const driversAlertBoxEl = document.getElementById('drivers-alert-box') as HTMLDivElement | null;
  const driversBodyEl = document.getElementById('drivers-body') as HTMLDivElement | null;

  const PERSON_SILHOUETTE_SVG = `
    <svg class="driver-silhouette-svg" viewBox="0 0 80 80" fill="none" xmlns="http://www.w3.org/2000/svg">
      <circle cx="40" cy="27" r="15" stroke="#94a3b8" stroke-width="3.2" fill="rgba(148,163,184,0.14)"/>
      <path d="M14 70 C14 53 26 45 40 45 C54 45 66 53 66 70" stroke="#94a3b8" stroke-width="3.2" stroke-linecap="round" fill="rgba(148,163,184,0.14)"/>
    </svg>`;

  const renderDriverPortraitHtml = (c: DriverCandidate): string => `
    <div class="driver-portrait-box">
      <img src="${c.avatarUrl}" alt="${c.name}" style="display:none" onload="this.style.display='block';this.nextElementSibling.style.display='none'" onerror="this.style.display='none'" />
      ${PERSON_SILHOUETTE_SVG}
      <div class="driver-level-shield"><span>NÍVEL</span><strong>${c.level}</strong></div>
      <div class="driver-rating-badge">⭐ ${c.rating.toFixed(1)}</div>
    </div>`;

  let driversAlertTimer: number | null = null;
  const showDriversAlert = (msg: string): void => {
    if (!driversAlertBoxEl) return;
    driversAlertBoxEl.textContent = msg;
    driversAlertBoxEl.classList.remove('hidden');
    if (driversAlertTimer !== null) window.clearTimeout(driversAlertTimer);
    driversAlertTimer = window.setTimeout(() => {
      driversAlertBoxEl.classList.add('hidden');
    }, 4200);
  };

  const getGarageDisplayName = (garageId: string): string => {
    if (garageId === 'base-hq') return `Sede ${activeProfile?.name ?? 'La Albuera'}`;
    return GARAGE_CONFIGS.find((g) => g.id === garageId)?.name ?? garageId;
  };

  const renderDriversModal = (): void => {
    if (!activeProfile || !deliverySystem || !driversBodyEl) return;
    const balance = deliverySystem.getMoney();
    const hired = driverSystem.getHiredDrivers();
    if (driversBalancePillEl) {
      driversBalancePillEl.textContent = `€ ${balance.toLocaleString('pt-BR')}`;
    }
    if (btnDriversTabToggle) {
      btnDriversTabToggle.textContent =
        driversView === 'team' ? '🤝 Contratar Motoristas' : `👥 Minha Equipe (${hired.length})`;
    }
    driversBodyEl.innerHTML = '';

    // === VIEW: MY HIRED DRIVERS TEAM ===
    if (driversView === 'team') {
      if (driversModalTitleEl) driversModalTitleEl.textContent = `MINHA EQUIPE (${hired.length})`;
      if (driversModalSubtitleEl) {
        driversModalSubtitleEl.textContent =
          'OS MOTORISTAS CONTRATADOS PEGAM AUTOMATICAMENTE CONTRATOS ACEITOS NO ARMAZÉM DA SEDE';
      }
      if (hired.length === 0) {
        driversBodyEl.innerHTML =
          '<p class="contract-meta">Você ainda não contratou nenhum motorista. Clique em "🤝 Contratar Motoristas" acima para montar sua equipe!</p>';
        return;
      }
      const list = document.createElement('div');
      list.className = 'driver-team-list';
      for (const drv of hired) {
        const spec = getVehicleSpecById(activeProfile.ownedVehicleIds[drv.vehicleIndex] ?? drv.vehicleSpecId);
        const pct =
          drv.status === 'working' && drv.activeTripTotalSec > 0
            ? Math.round(((drv.activeTripTotalSec - drv.activeTripLeftSec) / drv.activeTripTotalSec) * 100)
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
      driversBodyEl.appendChild(list);
      return;
    }

    // === STEP 1: RECRUIT DRIVERS (No filters, No preferred vehicle, Neutral 0% skills, Silhouette portrait) ===
    if (driversView === 'recruit' || !hiringCandidate) {
      if (driversModalTitleEl) driversModalTitleEl.textContent = 'CONTRATAR MOTORISTAS';
      if (driversModalSubtitleEl) driversModalSubtitleEl.textContent = 'AGÊNCIA DE RECRUTAMENTO DE MOTORISTAS';

      const candidates = driverSystem.getAvailableCandidates();
      if (candidates.length === 0) {
        driversBodyEl.innerHTML = '<p class="contract-meta">Todos os motoristas disponíveis na agência já foram contratados!</p>';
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
          hiringCandidate = c;
          hiringGarageId = null;
          driversView = 'pick_garage';
          renderDriversModal();
        });
        grid.appendChild(card);
      }
      driversBodyEl.appendChild(grid);
      return;
    }

    // === STEP 2: ASSIGN GARAGE TO DRIVER ===
    if (driversView === 'pick_garage') {
      const c = hiringCandidate;
      if (driversModalTitleEl) driversModalTitleEl.textContent = 'ATRIBUIR GARAGEM AO MOTORISTA';
      if (driversModalSubtitleEl) {
        driversModalSubtitleEl.textContent = `SELECIONE A GARAGEM BASE PARA ${c.name.toUpperCase()}`;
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
        driversView = 'recruit';
        hiringCandidate = null;
        renderDriversModal();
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

      // Base HQ
      const baseInfo = BASE_HQ_LEVELS[activeProfile.baseLevel];
      const baseMax = baseInfo.vanSlots + baseInfo.mediumSlots + baseInfo.heavySlots;
      const baseVehIndices = activeProfile.ownedVehicleIds
        .map((_, idx) => idx)
        .filter((idx) => (activeProfile!.vehicleHomes[idx] ?? 'base-hq') === 'base-hq');
      const baseFreeVehs = baseVehIndices.filter((idx) => !driverSystem.isVehicleAssigned(idx)).length;
      ownedLocations.push({
        id: 'base-hq',
        name: `Sede ${activeProfile.name}`,
        subtitle: 'Matriz • La Albuera',
        levelText: `Nível ${activeProfile.baseLevel}/9`,
        slotsText: `${baseVehIndices.length}/${baseMax} ocupadas`,
        freeVehiclesCount: baseFreeVehs,
      });

      // Owned Garages
      for (const g of activeProfile.garages.filter((x) => x.owned)) {
        const cfg = GARAGE_CONFIGS.find((item) => item.id === g.id);
        if (!cfg) continue;
        const gVehIndices = activeProfile.ownedVehicleIds
          .map((_, idx) => idx)
          .filter((idx) => activeProfile!.vehicleHomes[idx] === g.id);
        const gFreeVehs = gVehIndices.filter((idx) => !driverSystem.isVehicleAssigned(idx)).length;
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
          hiringGarageId = loc.id;
          driversView = 'pick_vehicle';
          renderDriversModal();
        });
        grid.appendChild(gCard);
      }

      rightWrap.appendChild(grid);
      layout.append(leftCard, rightWrap);
      driversBodyEl.appendChild(layout);
      return;
    }

    // === STEP 3: ASSIGN VEHICLE IN THAT GARAGE TO DRIVER ===
    if (driversView === 'pick_vehicle' && hiringGarageId) {
      const c = hiringCandidate;
      const gName = getGarageDisplayName(hiringGarageId);
      if (driversModalTitleEl) driversModalTitleEl.textContent = 'ATRIBUIR VEÍCULO AO MOTORISTA';
      if (driversModalSubtitleEl) {
        driversModalSubtitleEl.textContent = `SELECIONE UM VEÍCULO DISPONÍVEL EM ${gName.toUpperCase()} PARA ${c.name.toUpperCase()}`;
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
        driversView = 'pick_garage';
        renderDriversModal();
      });

      const rightWrap = document.createElement('div');
      const grid = document.createElement('div');
      grid.className = 'driver-assign-grid';

      const freeVehicleIndices = activeProfile.ownedVehicleIds
        .map((_, idx) => idx)
        .filter(
          (idx) =>
            (activeProfile!.vehicleHomes[idx] ?? 'base-hq') === hiringGarageId &&
            !driverSystem.isVehicleAssigned(idx),
        );

      for (const vIdx of freeVehicleIndices) {
        const specId = activeProfile.ownedVehicleIds[vIdx];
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
          if (!activeProfile || !deliverySystem || !hiringCandidate || !hiringGarageId) return;
          if (!deliverySystem.spendMoney(hiringCandidate.hireCostEur)) {
            showDriversAlert('Saldo insuficiente para concluir a contratação.');
            return;
          }
          driverSystem.hireDriver(hiringCandidate, hiringGarageId, vIdx, spec.id);
          activeProfile = {
            ...activeProfile,
            money: deliverySystem.getMoney(),
            hiredDrivers: driverSystem.getHiredDrivers(),
            savedAt: new Date().toISOString(),
          };
          saveCompanyProfile(activeProfile);
          refreshContinueButton();
          showLevelUpToast(
            `${hiringCandidate.name} contratado!`,
            `Alocado em ${gName} com ${spec.name}. Ele pegará contratos aceitos automaticamente!`,
          );
          hiringCandidate = null;
          hiringGarageId = null;
          driversView = 'team';
          renderDriversModal();
        });
        grid.appendChild(vCard);
      }

      rightWrap.appendChild(grid);
      layout.append(leftCard, rightWrap);
      driversBodyEl.appendChild(layout);
    }
  };

  const openDriversModal = (initialView: 'recruit' | 'team' = 'recruit'): void => {
    if (inMainMenu) return;
    driversView = initialView;
    hiringCandidate = null;
    hiringGarageId = null;
    closeFleetMapModal();
    driversAlertBoxEl?.classList.add('hidden');
    renderDriversModal();
    driversModalEl?.classList.remove('hidden');
    syncBaseLoadCardVisibility();
  };

  const closeDriversModal = (): void => {
    driversModalEl?.classList.add('hidden');
    syncBaseLoadCardVisibility();
  };

  btnOpenDriversFromFleet?.addEventListener('click', () => openDriversModal('recruit'));
  btnCloseDrivers?.addEventListener('click', closeDriversModal);
  btnDriversBackFleet?.addEventListener('click', () => {
    closeDriversModal();
    openFleetMapModal();
  });
  btnDriversTabToggle?.addEventListener('click', () => {
    driversView = driversView === 'team' ? 'recruit' : 'team';
    hiringCandidate = null;
    hiringGarageId = null;
    renderDriversModal();
  });
  driversModalEl?.addEventListener('click', (e) => {
    if (e.target === driversModalEl) closeDriversModal();
  });
  const garageAssignModalEl = document.getElementById('garage-assign-modal') as HTMLDivElement | null;
  const assignVehicleTitleEl = document.getElementById('assign-vehicle-title') as HTMLHeadingElement | null;
  const assignVehicleSubtitleEl = document.getElementById('assign-vehicle-subtitle') as HTMLParagraphElement | null;
  const garageAssignListEl = document.getElementById('garage-assign-list') as HTMLDivElement | null;
  const btnCloseAssign = document.getElementById('btn-close-assign') as HTMLButtonElement | null;
  const btnVisitLegit = document.getElementById('btn-visit-legit') as HTMLButtonElement | null;

  const closeGarageAssignModal = (): void => {
    garageAssignModalEl?.classList.add('hidden');
  };

  btnCloseAssign?.addEventListener('click', closeGarageAssignModal);
  garageAssignModalEl?.addEventListener('click', (e) => {
    if (e.target === garageAssignModalEl) closeGarageAssignModal();
  });

  const completeVehiclePurchaseAt = (spec: FleetVehicleSpec, homeId: string): void => {
    if (!activeProfile || !deliverySystem) return;
    if (!deliverySystem.spendMoney(spec.priceEur)) return;
    activeProfile = {
      ...activeProfile,
      money: deliverySystem.getMoney(),
      ownedVehicleIds: [...activeProfile.ownedVehicleIds, spec.id],
      vehicleHomes: [...activeProfile.vehicleHomes, homeId],
      savedAt: new Date().toISOString(),
    };
    saveCompanyProfile(activeProfile);
    syncOwnedFleetMeshes();
    refreshContinueButton();
    closeGarageAssignModal();
    renderShopModal();
    if (tutorial.isActive() && tutorial.getStep() === 'buy_vehicle') {
      tutorial.setStep('equip_vehicle');
    }
  };

  const openGarageAssignModal = (spec: FleetVehicleSpec): void => {
    if (!activeProfile || !garageAssignModalEl || !garageAssignListEl) return;
    if (assignVehicleTitleEl) {
      assignVehicleTitleEl.textContent = `Onde estacionar ${spec.name}?`;
    }
    if (assignVehicleSubtitleEl) {
      assignVehicleSubtitleEl.textContent = `Escolha a Sede ou uma das suas garagens (€ ${spec.priceEur.toLocaleString('pt-BR')}). O veículo aparecerá estacionado na vaga 3D escolhida.`;
    }
    garageAssignListEl.innerHTML = '';

    // 1. Base HQ option
    const baseInfo = BASE_HQ_LEVELS[activeProfile.baseLevel];
    const baseCatLimit =
      spec.category === 'furgao'
        ? baseInfo.vanSlots
        : spec.category === 'caminhao_medio'
          ? baseInfo.mediumSlots
          : baseInfo.heavySlots;
    const baseCatUsed = activeProfile.ownedVehicleIds.filter((vid, idx) => {
      const home = activeProfile!.vehicleHomes[idx] ?? 'base-hq';
      return home === 'base-hq' && getVehicleSpecById(vid).category === spec.category;
    }).length;
    const baseOk = baseCatLimit > 0 && baseCatUsed < baseCatLimit;

    const baseBtn = document.createElement('button');
    baseBtn.type = 'button';
    baseBtn.className = 'garage-assign-option';
    baseBtn.disabled = !baseOk;
    baseBtn.innerHTML = `
      <div>
        <strong>🏢 Sede ${activeProfile.name}</strong>
        <span>${baseCatLimit === 0 ? 'Sede ainda não suporta esta categoria' : `${baseCatUsed}/${baseCatLimit} vagas de ${VEHICLE_CATEGORIES[spec.category].label} ocupadas`}</span>
      </div>
      <span class="shop-card-badge">${baseOk ? 'Selecionar' : 'Indisponível'}</span>
    `;
    baseBtn.addEventListener('click', () => completeVehiclePurchaseAt(spec, 'base-hq'));
    garageAssignListEl.appendChild(baseBtn);

    // 2. Owned Garages options
    const minTier: GarageSlotTier =
      spec.category === 'carreta' ? 3 : spec.category === 'caminhao_medio' ? 2 : 1;
    const ownedGarages = activeProfile.garages.filter((g) => g.owned);
    for (const g of ownedGarages) {
      const cfg = GARAGE_CONFIGS.find((c) => c.id === g.id);
      if (!cfg) continue;
      const usedHere = activeProfile.vehicleHomes.filter((h) => h === g.id).length;
      const tierOk = g.slotTier >= minTier;
      const hasSpace = usedHere < g.slotsCount;
      const ok = tierOk && hasSpace;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'garage-assign-option';
      btn.disabled = !ok;
      btn.innerHTML = `
        <div>
          <strong>🏠 ${cfg.name}</strong>
          <span>${!tierOk ? `Requer Upgrade de Vaga Nv. ${minTier} (atual: Nv. ${g.slotTier})` : `${usedHere}/${g.slotsCount} vagas ocupadas • ${getGarageSlotTierLabel(g.slotTier)}`}</span>
        </div>
        <span class="shop-card-badge">${ok ? `Vaga #${usedHere + 1}` : !tierOk ? 'Vaga incompatível' : 'Lotada'}</span>
      `;
      btn.addEventListener('click', () => completeVehiclePurchaseAt(spec, g.id));
      garageAssignListEl.appendChild(btn);
    }

    garageAssignModalEl.classList.remove('hidden');
  };
  const charDialogModalEl = document.getElementById('character-dialog-modal') as HTMLDivElement | null;
  const charDialogImgEl = document.getElementById('char-dialog-img') as HTMLImageElement | null;
  const charDialogFallbackEl = document.getElementById('char-dialog-fallback') as HTMLDivElement | null;
  const charDialogNameEl = document.getElementById('char-dialog-name') as HTMLHeadingElement | null;
  const charDialogTextEl = document.getElementById('char-dialog-text') as HTMLParagraphElement | null;
  const charDialogOfferBoxEl = document.getElementById('char-dialog-offer-box') as HTMLDivElement | null;
  const btnCharAccept = document.getElementById('btn-char-accept') as HTMLButtonElement | null;
  const btnCharReturn = document.getElementById('btn-char-return') as HTMLButtonElement | null;

  charDialogImgEl?.addEventListener('load', () => {
    charDialogImgEl.classList.remove('hidden');
    charDialogFallbackEl?.classList.add('hidden');
  });
  charDialogImgEl?.addEventListener('error', () => {
    charDialogImgEl.classList.add('hidden');
    charDialogFallbackEl?.classList.remove('hidden');
  });

  const refreshGaragesTabLabel = (): void => {
    // Kept as a no-op hook since Garages Upgrades now live in their own dedicated modal under Central de Frota
  };

  const renderDedicatedGarageUpgradeModal = (): void => {
    if (!activeProfile || !deliverySystem || !garageUpgGridEl) return;
    const balance = deliverySystem.getMoney();
    if (garageUpgBalanceEl) {
      garageUpgBalanceEl.textContent = `€ ${balance.toLocaleString('pt-BR')}`;
    }
    const ownedCount = activeProfile.garages.filter((g) => g.owned).length;
    if (garageUpgTitleEl) {
      garageUpgTitleEl.textContent = `Upgrades & Garagens (${ownedCount}/${GARAGE_CONFIGS.length})`;
    }
    garageUpgGridEl.innerHTML = '';

    // Place the selected garage first if opened from a specific garage on the map
    const orderedConfigs = [...GARAGE_CONFIGS].sort((a, b) => {
      if (a.id === focusedUpgradeGarageId) return -1;
      if (b.id === focusedUpgradeGarageId) return 1;
      return 0;
    });

    for (const cfg of orderedConfigs) {
      const st = activeProfile.garages.find((g) => g.id === cfg.id) ?? {
        id: cfg.id,
        owned: false,
        sizeLevel: 1 as GarageSizeLevel,
        slotsCount: 1,
        slotTier: 1 as GarageSlotTier,
      };
      const maxSlots = getGarageMaxSlots(st.sizeLevel);
      const sizeCost = getGarageSizeUpgradeCost(st.sizeLevel);
      const addSlotCost = getGarageAddSlotCost(st.slotsCount);
      const tierCost = getGarageSlotTierUpgradeCost(st.slotTier);
      const stationedCount = activeProfile.vehicleHomes.filter((h) => h === cfg.id).length;
      const isFocused = cfg.id === focusedUpgradeGarageId;

      const card = document.createElement('div');
      card.className = `garage-upgrade-card${st.owned ? ' owned' : ''}${isFocused ? ' highlighted' : ''}`;
      card.innerHTML = `
        <div class="garage-upgrade-head">
          <div>
            <strong>${st.owned ? '✅ ' : '🏠 '}${cfg.name}</strong>
            <span>${cfg.district}</span>
          </div>
          <span class="shop-card-badge">${st.owned ? `${stationedCount}/${st.slotsCount} ocupadas` : `€ ${cfg.purchasePriceEur.toLocaleString('pt-BR')}`}</span>
        </div>
        <div class="garage-upgrade-stats">
          <span>📐 <b>Tamanho:</b> ${getGarageSizeLabel(st.sizeLevel)}</span>
          <span>🅿️ <b>Vagas:</b> ${st.slotsCount} de ${maxSlots} liberadas (${stationedCount} ocupadas)</span>
          <span>🔧 <b>Tipo de Vaga:</b> ${getGarageSlotTierLabel(st.slotTier)}</span>
        </div>
        <div class="garage-upgrade-actions">
          ${
            !st.owned
              ? `<button type="button" class="garage-action-btn buy" data-garage-action="buy" ${balance < cfg.purchasePriceEur ? 'disabled' : ''}>Comprar Garagem • € ${cfg.purchasePriceEur.toLocaleString('pt-BR')}</button>`
              : `
                <button type="button" class="garage-action-btn" data-garage-action="size" ${st.sizeLevel >= 3 || balance < sizeCost ? 'disabled' : ''}>
                  ${st.sizeLevel >= 3 ? '✓ Tamanho Máximo (Grande)' : `📐 Ampliar Tamanho (${st.sizeLevel === 1 ? 'Média • 6 vagas' : 'Grande • 9 vagas'}) • € ${sizeCost.toLocaleString('pt-BR')}`}
                </button>
                <button type="button" class="garage-action-btn" data-garage-action="slot" ${st.slotsCount >= maxSlots || balance < addSlotCost ? 'disabled' : ''}>
                  ${st.slotsCount >= maxSlots ? `✓ Vagas no limite (${maxSlots}/${maxSlots})` : `🅿️ +1 Vaga (${st.slotsCount + 1}/${maxSlots}) • € ${addSlotCost.toLocaleString('pt-BR')}`}
                </button>
                <button type="button" class="garage-action-btn" data-garage-action="tier" ${st.slotTier >= 3 || balance < tierCost ? 'disabled' : ''}>
                  ${st.slotTier >= 3 ? '✓ Vagas Nível Máximo (Carretas)' : `🔧 Upgrade de Vaga (${st.slotTier === 1 ? 'Caminhões Médios' : 'Carretas Pesadas'}) • € ${tierCost.toLocaleString('pt-BR')}`}
                </button>
              `
          }
        </div>
      `;

      const commitGarageUpdate = (cost: number, updater: (cur: typeof st) => typeof st): void => {
        if (!activeProfile || !deliverySystem) return;
        if (!deliverySystem.spendMoney(cost)) return;
        const nextGarages = activeProfile.garages.map((g) => (g.id === cfg.id ? updater(g) : g));
        activeProfile = {
          ...activeProfile,
          money: deliverySystem.getMoney(),
          garages: nextGarages,
          savedAt: new Date().toISOString(),
        };
        saveCompanyProfile(activeProfile);
        garageSystem?.syncStates(activeProfile.garages, activeProfile.colorHex, activeProfile.name);
        syncOwnedFleetMeshes();
        refreshContinueButton();
        renderDedicatedGarageUpgradeModal();
      };

      card.querySelector('[data-garage-action="buy"]')?.addEventListener('click', () => {
        commitGarageUpdate(cfg.purchasePriceEur, (cur) => ({ ...cur, owned: true }));
      });
      card.querySelector('[data-garage-action="size"]')?.addEventListener('click', () => {
        if (st.sizeLevel >= 3) return;
        commitGarageUpdate(sizeCost, (cur) => ({
          ...cur,
          sizeLevel: (cur.sizeLevel + 1) as GarageSizeLevel,
        }));
      });
      card.querySelector('[data-garage-action="slot"]')?.addEventListener('click', () => {
        if (st.slotsCount >= maxSlots) return;
        commitGarageUpdate(addSlotCost, (cur) => ({ ...cur, slotsCount: cur.slotsCount + 1 }));
      });
      card.querySelector('[data-garage-action="tier"]')?.addEventListener('click', () => {
        if (st.slotTier >= 3) return;
        commitGarageUpdate(tierCost, (cur) => ({
          ...cur,
          slotTier: (cur.slotTier + 1) as GarageSlotTier,
        }));
      });

      garageUpgGridEl.appendChild(card);
    }
  };

  const openGarageUpgradeModal = (garageId?: string): void => {
    if (inMainMenu) return;
    focusedUpgradeGarageId = garageId ?? null;
    closeFleetMapModal();
    renderDedicatedGarageUpgradeModal();
    garageUpgradeModalEl?.classList.remove('hidden');
    syncBaseLoadCardVisibility();
  };

  const closeGarageUpgradeModal = (): void => {
    garageUpgradeModalEl?.classList.add('hidden');
    syncBaseLoadCardVisibility();
  };

  btnCloseGarageUpg?.addEventListener('click', closeGarageUpgradeModal);
  btnBackToFleetMap?.addEventListener('click', () => {
    closeGarageUpgradeModal();
    openFleetMapModal();
  });
  garageUpgradeModalEl?.addEventListener('click', (e) => {
    if (e.target === garageUpgradeModalEl) closeGarageUpgradeModal();
  });
  btnOpenGarageUpgradesAll?.addEventListener('click', () => {
    openGarageUpgradeModal(
      selectedFleetPointId && selectedFleetPointId !== 'base-hq' ? selectedFleetPointId : undefined,
    );
  });

  const renderFleetMapModal = (): void => {
    if (!activeProfile || !deliverySystem || !garageSystem || !fleetMapCanvasEl || !fleetMapPinsEl) return;

    const ownedGaragesCount = activeProfile.garages.filter((g) => g.owned).length;
    const totalVehicles = activeProfile.ownedVehicleIds.length;
    const totalSlots = getTotalFleetSlotLimitAll(activeProfile.baseLevel, activeProfile.garages);
    if (fleetMapSummaryEl) {
      fleetMapSummaryEl.textContent = `🚐 ${totalVehicles}/${totalSlots} veículos • 🏠 ${ownedGaragesCount}/${GARAGE_CONFIGS.length} garagens`;
    }

    // Collect all strategic company points: Base HQ + 5 Garages
    const basePos = deliverySystem.getBasePosition();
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
        name: `Sede ${activeProfile.name}`,
        subtitle: `Nível ${activeProfile.baseLevel}/9 • Central de Operações`,
        x: basePos[0],
        z: basePos[1],
        owned: true,
        slotsLabel: `${BASE_HQ_LEVELS[activeProfile.baseLevel].vanSlots} Vans • ${BASE_HQ_LEVELS[activeProfile.baseLevel].mediumSlots} Médios • ${BASE_HQ_LEVELS[activeProfile.baseLevel].heavySlots} Carretas`,
      },
      ...garageSystem.garages.map((g) => {
        const st = activeProfile!.garages.find((s) => s.id === g.config.id);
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

    if (!selectedFleetPointId || !points.some((p) => p.id === selectedFleetPointId)) {
      selectedFleetPointId = 'base-hq';
    }

    // Project world coords (-580..580) to canvas (760x520)
    const W = fleetMapCanvasEl.width;
    const H = fleetMapCanvasEl.height;
    const worldSpan = 1080; // covers -540..540 cleanly
    const toPx = (wx: number, wz: number): [number, number] => [
      W * 0.5 + (wx / worldSpan) * W,
      H * 0.5 + (wz / worldSpan) * H,
    ];

    const ctx = fleetMapCanvasEl.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#111a26';
      ctx.fillRect(0, 0, W, H);

      // Subtle tactical grid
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

      // Draw La Albuera roads
      if (activeRegionData) {
        for (const road of activeRegionData.roads) {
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

    // Place clickable pins over the map
    fleetMapPinsEl.innerHTML = '';
    for (const pt of points) {
      const [px, py] = toPx(pt.x, pt.z);
      const leftPct = Math.max(6, Math.min(94, (px / W) * 100));
      const topPct = Math.max(8, Math.min(90, (py / H) * 100));
      const pin = document.createElement('button');
      pin.type = 'button';
      pin.className = `fleet-pin-btn ${pt.kind === 'base' ? 'base' : pt.owned ? 'owned' : 'buyable'}${selectedFleetPointId === pt.id ? ' selected' : ''}`;
      pin.style.left = `${leftPct}%`;
      pin.style.top = `${topPct}%`;
      pin.textContent = pt.kind === 'base' ? '🏢 Sede' : pt.owned ? `🏠 ${pt.name.replace('Garagem ', '')}` : `🔒 ${pt.name.replace('Garagem ', '')}`;
      pin.addEventListener('click', () => {
        selectedFleetPointId = pt.id;
        renderFleetMapModal();
      });
      fleetMapPinsEl.appendChild(pin);
    }

    // Active vehicle live marker
    if (deliverySystem.isVehicleVisible()) {
      const vanPos = deliverySystem.getCameraAnchor().position;
      const [vx, vy] = toPx(vanPos.x, vanPos.z);
      const vPin = document.createElement('span');
      vPin.className = 'fleet-pin-btn van';
      vPin.style.left = `${Math.max(4, Math.min(96, (vx / W) * 100))}%`;
      vPin.style.top = `${Math.max(6, Math.min(92, (vy / H) * 100))}%`;
      vPin.textContent = `🚐 ${deliverySystem.getActiveVehicle().name}`;
      fleetMapPinsEl.appendChild(vPin);
    }

    // Render Inspector Card + Expanded Right-Side Bays Drawer for the selected point
    const sel = points.find((p) => p.id === selectedFleetPointId) ?? points[0];
    if (fleetInspectorCardEl && sel) {
      const stationedSpecs: FleetVehicleSpec[] = [];
      for (let i = 0; i < activeProfile.ownedVehicleIds.length; i++) {
        if ((activeProfile.vehicleHomes[i] ?? 'base-hq') === sel.id) {
          stationedSpecs.push(getVehicleSpecById(activeProfile.ownedVehicleIds[i]));
        }
      }

      fleetInspectorCardEl.innerHTML = `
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

      fleetInspectorCardEl.querySelector('#btn-fleet-visit-point')?.addEventListener('click', () => {
        closeFleetMapModal();
        setCameraMode('overview');
        cameraController.focusOnPoint(sel.x, sel.z, 95, 0.85);
      });

      fleetInspectorCardEl.querySelector('#btn-fleet-manage-point')?.addEventListener('click', () => {
        if (sel.kind === 'base') {
          closeFleetMapModal();
          activeShopTab = 'base';
          for (const t of shopTabs) {
            t.classList.toggle('active', t.dataset.shopTab === 'base');
          }
          openShopModal();
        } else {
          openGarageUpgradeModal(sel.id);
        }
      });

      // Expand right-side drawer showing EVERY individual parking bay & stationed vehicle (with vehicle photo!)
      if (fleetBaysDrawerEl) {
        const renderBayThumb = (veh: FleetVehicleSpec | undefined): string => {
          if (!veh) return '<div class="fleet-bay-thumb-empty">🅿️</div>';
          return `<div class="fleet-bay-thumb-wrap"><img class="fleet-bay-thumb" src="${veh.imageUrl}" alt="${veh.name}" onerror="this.style.display='none';this.nextElementSibling.style.display='flex'" /><span class="fleet-bay-thumb-fb">🚐</span></div>`;
        };

        if (sel.kind === 'base') {
          const baseInfo = BASE_HQ_LEVELS[activeProfile.baseLevel];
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
          fleetBaysDrawerEl.innerHTML = `
            <div class="fleet-bays-header">
              <span>🅿️ Vagas da Sede</span>
              <span>${stationedSpecs.length}/${totalBaseBays} ocupadas</span>
            </div>
            ${bayRows.join('')}
          `;
        } else {
          const gState = activeProfile.garages.find((g) => g.id === sel.id);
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
          fleetBaysDrawerEl.innerHTML = `
            <div class="fleet-bays-header">
              <span>🅿️ Vagas de ${sel.name}</span>
              <span>${owned ? `${stationedSpecs.length}/${unlockedSlots} ocupadas` : 'À venda'}</span>
            </div>
            ${bayRows.join('')}
          `;
        }
      }
    }

    // Quick clickable list of Base + 5 Garages
    if (fleetPointsListEl) {
      fleetPointsListEl.innerHTML = '';
      for (const pt of points) {
        const row = document.createElement('button');
        row.type = 'button';
        row.className = `fleet-point-row${selectedFleetPointId === pt.id ? ' selected' : ''}`;
        row.innerHTML = `
          <span>${pt.kind === 'base' ? '🏢' : pt.owned ? '🏠' : '🔒'} ${pt.name}</span>
          <span>${pt.kind === 'base' ? `Nv. ${activeProfile.baseLevel}` : pt.owned ? pt.slotsLabel : `€ ${(pt.purchasePriceEur ?? 0).toLocaleString('pt-BR')}`}</span>
        `;
        row.addEventListener('click', () => {
          selectedFleetPointId = pt.id;
          renderFleetMapModal();
        });
        fleetPointsListEl.appendChild(row);
      }
    }
  };

  const openFleetMapModal = (): void => {
    if (inMainMenu) return;
    renderFleetMapModal();
    fleetMapModalEl?.classList.remove('hidden');
    syncBaseLoadCardVisibility();
  };

  const closeFleetMapModal = (): void => {
    fleetMapModalEl?.classList.add('hidden');
    syncBaseLoadCardVisibility();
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
      contractSystem?.setBaseLevel(nextInfo.level);
      refreshBaseLevelUi();
      refreshContractsAndLevelHud();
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
    refreshGaragesTabLabel();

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
      shopTitleEl.textContent =
        activeShopTab === 'base'
          ? `Evolução da Sede (Nível ${activeProfile.baseLevel}/9)`
          : 'Concessionária & Frota';
      shopSubtitleEl.textContent =
        activeShopTab === 'base'
          ? 'Evolua sua Sede do Nível 1 ao 9 para abrir novas vagas e desbloquear caminhões médios e carretas.'
          : 'Compre novos veículos (inclusive múltiplas unidades do mesmo modelo) e escolha em qual garagem ou Sede estacionar.';
      btnCloseShop.classList.remove('hidden');
    }

    shopGridEl.innerHTML = '';

    if (activeShopTab === 'base') {
      renderBaseUpgradePanel();
      return;
    }

    const totalFleetUsed = activeProfile.ownedVehicleIds.length;
    const totalFleetLimit = getTotalFleetSlotLimitAll(activeProfile.baseLevel, activeProfile.garages);

    const items =
      activeShopTab === 'owned'
        ? VEHICLE_CATALOG.filter((v) => activeProfile!.ownedVehicleIds.includes(v.id))
        : VEHICLE_CATALOG.filter((v) => v.category === activeShopTab);

    for (const spec of items) {
      const ownedCount = activeProfile.ownedVehicleIds.filter((id) => id === spec.id).length;
      const owned = ownedCount > 0;
      const isActive = activeProfile.activeVehicleId === spec.id;
      const canAfford = balance >= spec.priceEur;
      const reqBaseLevel = getRequiredBaseLevelForCategory(spec.category);
      const canStoreCat = canCategoryBeStored(activeProfile.baseLevel, activeProfile.garages, spec.category);
      const levelLocked = !canStoreCat;
      const slotLimit = getTotalFleetSlotLimitForCategory(
        activeProfile.baseLevel,
        activeProfile.garages,
        spec.category,
      );
      const slotUsed = countOwnedInCategory(spec.category);
      const noSlotLeft = !levelLocked && (slotUsed >= slotLimit || totalFleetUsed >= totalFleetLimit);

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
        ? `✓ Em uso (${ownedCount}x na frota)`
        : owned
          ? `Equipar veículo (${ownedCount}x na frota)`
          : levelLocked
            ? `🔒 Requer Sede Nv. ${reqBaseLevel} ou Garagem compatível`
            : noSlotLeft
              ? `🔒 Sem vaga (${slotUsed}/${slotLimit}) — Evolua Sede/Garagem`
              : `Comprar • € ${spec.priceEur.toLocaleString('pt-BR')}`;

      const isDisabled = isActive || (!owned && (levelLocked || noSlotLeft || !canAfford));
      const canBuyExtra = owned && !mustEquipFirstVehicle && activeShopTab !== 'owned';
      const extraDisabled = levelLocked || noSlotLeft || !canAfford;

      card.innerHTML = `
        <div class="shop-card-media">
          <span class="shop-card-badge">${ownedCount > 0 ? `${ownedCount}x • ${spec.badgeText}` : spec.badgeText}</span>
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
        if (!activeProfile || !deliverySystem) return;
        if (levelLocked || noSlotLeft || !canAfford) return;
        if (mustEquipFirstVehicle) {
          completeVehiclePurchaseAt(spec, 'base-hq');
          return;
        }
        openGarageAssignModal(spec);
      };

      const extraBtn = card.querySelector<HTMLButtonElement>('[data-buy-extra]');
      extraBtn?.addEventListener('click', buyUnit);

      const actionBtn = card.querySelector<HTMLButtonElement>('.shop-card-btn')!;
      actionBtn.addEventListener('click', () => {
        if (!activeProfile || !deliverySystem) return;
        if (!owned) {
          buyUnit();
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
    // Never overwrite localStorage while still on the Main Menu before a save slot is loaded!
    if (inMainMenu || !activeProfile) return;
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
        baseLoadCapEl.textContent = `${vehicle.slots} cargas • ${vehicle.capacityKg.toLocaleString('pt-BR')} kg`;
      }
      const readyContracts = contractSystem
        ? contractSystem.getAcceptedContracts().filter((c) => c.status === 'in_warehouse' && c.remainingLoads > 0).length
        : 0;
      const baseLoadSubEl = document.getElementById('base-load-subtitle');
      if (baseLoadSubEl) {
        baseLoadSubEl.textContent =
          readyContracts > 0
            ? `${readyContracts} ${readyContracts === 1 ? 'contrato aceito' : 'contratos aceitos'} no Armazém da Sede. Clique para carregar na doca.`
            : 'Armazém vazio — aceite um contrato em 📋 Contratos para poder carregar o veículo.';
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
      const inCharDialog = charDialogModalEl ? !charDialogModalEl.classList.contains('hidden') : false;
      routeStatusEl.textContent = inCharDialog
        ? `🛒 Visitando ${snap.currentTarget.name}`
        : `📍 Parado em ${snap.currentTarget.name} — aguardando entrega`;
      if (!inMainMenu && !inCharDialog) deliveryCardEl.classList.remove('hidden');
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
      activeRegionData = regionData;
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

      contractSystem = new ContractSystem(deliverySystem.getLocations());
      deliverySystem.setOnDeliveryCompleted((deliveredStop) => {
        if (!contractSystem || !deliverySystem) return;
        const result = contractSystem.recordDeliveryCompleted(deliveredStop.id);
        if (result.rewardBonusEur > 0) {
          deliverySystem.addMoney(result.rewardBonusEur);
        }
        if (activeProfile) {
          activeProfile = {
            ...activeProfile,
            companyLevel: contractSystem.getCompanyLevel(),
            xp: contractSystem.getXp(),
            money: deliverySystem.getMoney(),
            savedAt: new Date().toISOString(),
          };
          saveCompanyProfile(activeProfile);
        }
        refreshContractsAndLevelHud();
        if (!contractsModalEl.classList.contains('hidden')) {
          renderContractsModal();
        }
        if (result.leveledUp) {
          const unlockedMsg =
            result.newlyUnlockedNames.length > 0
              ? `Novos clientes conheceram sua empresa: ${result.newlyUnlockedNames.join(', ')}!`
              : `Bônus permanente de pagamento e XP aumentado (+€ ${result.rewardBonusEur})!`;
          showLevelUpToast(`Nível ${result.newLevel} alcançado!`, unlockedMsg);
        } else if (result.tripCompleted && !result.contractCompleted && result.remainingLoads > 0) {
          showLevelUpToast(
            `Viagem concluída (${result.deliveredLoads}/${result.totalLoads} cargas entregues)`,
            `Volte à Sede para carregar as ${result.remainingLoads} cargas restantes de ${result.locationName}!`,
          );
        }
      });

      deliverySystem.setOnVisitArrived((visitedLoc) => {
        if (!contractSystem || !charDialogModalEl) return;
        const check = contractSystem.checkOnSiteRareContract(visitedLoc.id);
        pendingVisitOffer = check.available && check.offer ? check.offer : null;
        if (charDialogNameEl) charDialogNameEl.textContent = 'Legit — Dono do Supermercado do Legit';
        if (check.available && check.offer) {
          if (charDialogTextEl) {
            charDialogTextEl.textContent =
              '“Que bom que você veio até o Supermercado do Legit! Separei um lote raro silencioso aqui na loja — vale mais que os contratos normais!”';
          }
          if (charDialogOfferBoxEl) {
            charDialogOfferBoxEl.innerHTML = `
              <strong>${check.offer.cargoIcon} ${check.offer.cargoLabel} • ${check.offer.totalLoads} cargas (${check.offer.weightKg} kg)</strong>
              <span>Pagamento: <b>+€ ${check.offer.rewardEur}</b> (${renderPriceTrendBadge(check.offer.priceDeltaPct)}) • ⚡ +${check.offer.baseXp} XP (+5% no prazo)</span>
            `;
            charDialogOfferBoxEl.classList.remove('hidden');
          }
          btnCharAccept?.classList.remove('hidden');
        } else {
          if (charDialogTextEl) {
            charDialogTextEl.textContent = check.cooldownRemainingSec
              ? `“Por enquanto não chegou nenhum lote novo aqui no Supermercado do Legit. Dê uma passada novamente daqui a pouco!”`
              : '“Hoje ainda não pintou nenhum contrato raro aqui no Supermercado do Legit. Vale a pena passar outra hora pra conferir!”';
          }
          charDialogOfferBoxEl?.classList.add('hidden');
          btnCharAccept?.classList.add('hidden');
        }
        deliveryCardEl.classList.add('hidden');
        charDialogModalEl.classList.remove('hidden');
      });

      const mainFootprints = deliverySystem.getPlacedFootprints();
      garageSystem = new GarageSystem(regionData, mainFootprints);
      scene.add(garageSystem.group);
      driverSystem.setWorld(regionData, deliverySystem.getLocations(), garageSystem.garages);
      scene.add(driverSystem.group);

      const allMajorFootprints = [...mainFootprints, ...garageSystem.footprints];
      const decorative = createDecorativeHousesMesh(regionData, allMajorFootprints);
      scene.add(decorative.group);
      decorativeHousesLod = decorative;

      const streetTrees = createStreetTreesMesh(regionData, [
        ...allMajorFootprints,
        ...decorative.footprints,
      ]);
      scene.add(streetTrees.group);
      streetTreesLod = streetTrees;

      const deliveryHouseFootprints = mainFootprints.filter((f) => f.id.startsWith('house-'));
      const neighborhoodFences = createNeighborhoodFencesMesh(regionData, [
        ...deliveryHouseFootprints,
        ...decorative.footprints,
      ]);
      scene.add(neighborhoodFences.group);
      neighborhoodFencesLod = neighborhoodFences;
    }

    const roadMeshGroup = createRoadNetworkMesh(regionData);
    scene.add(roadMeshGroup);
    labelManager.addRegionLabels(regionData);

    totalRoads += regionData.meta.stats.roadSegments;
    for (const ref of regionData.meta.stats.highwayRefs) {
      allHighwayRefs.add(ref);
    }
  }

  void totalRoads;
  void allHighwayRefs;
  refreshVehicleSubtitle();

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

    hudCompanyNameEl.textContent = profile.name;
    hudCompanyDotEl.style.background = profile.colorHex;
    hudCompanyDotEl.style.boxShadow = `0 0 10px ${profile.colorHex}`;

    deliverySystem?.setCompanyIdentity(profile.name, profile.colorHex);
    deliverySystem?.setBaseLevel(profile.baseLevel);
    garageSystem?.syncStates(profile.garages, profile.colorHex, profile.name);
    driverSystem.setAccentColor(profile.colorHex);
    driverSystem.restoreDrivers(profile.hiredDrivers ?? []);
    contractSystem?.restoreState(
      profile.companyLevel,
      profile.xp,
      profile.baseLevel,
      profile.acceptedContracts ?? [],
    );
    refreshContractsAndLevelHud();
    refreshGaragesTabLabel();
    mustEquipFirstVehicle = !profile.activeVehicleId;
    if (profile.activeVehicleId) {
      deliverySystem?.setActiveVehicle(getVehicleSpecById(profile.activeVehicleId));
      deliverySystem?.setVehicleVisible(true);
    } else {
      deliverySystem?.setVehicleVisible(false);
    }
    syncOwnedFleetMeshes();
    deliverySystem?.restoreProgress(profile.money, profile.completedDeliveries);
    saveCompanyProfile(profile);
    refreshContinueButton();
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

  enterGameWithProfileFn = enterGameWithProfile;
  refreshContinueButton();

  window.addEventListener('beforeunload', () => {
    if (!inMainMenu && activeProfile && deliverySystem) {
      saveCompanyProfile({
        ...activeProfile,
        money: deliverySystem.getMoney(),
      });
    }
  });

  const returnToMainMenu = (): void => {
    if (!inMainMenu && activeProfile && deliverySystem) {
      saveCompanyProfile({
        ...activeProfile,
        money: deliverySystem.getMoney(),
      });
    }
    inMainMenu = true;
    shopModalEl.classList.add('hidden');
    cargoModalEl.classList.add('hidden');
    contractsModalEl.classList.add('hidden');
    fleetMapModalEl?.classList.add('hidden');
    garageUpgradeModalEl?.classList.add('hidden');
    garageAssignModalEl?.classList.add('hidden');
    driversModalEl?.classList.add('hidden');
    charDialogModalEl?.classList.add('hidden');
    levelUpToastEl.classList.add('hidden');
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
      companyLevel: 1,
      xp: 0,
      baseLevel: 1,
      garages: createInitialGaragesState(),
      ownedVehicleIds: [],
      vehicleHomes: [],
      hiredDrivers: [],
      acceptedContracts: [],
      activeVehicleId: null,
      tutorialCompleted: false,
      savedAt: new Date().toISOString(),
    });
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

  btnOpenContracts.addEventListener('click', () => {
    openContractsModal();
  });

  btnOpenFleetMap?.addEventListener('click', () => {
    openFleetMapModal();
  });

  btnCloseFleetMap?.addEventListener('click', () => {
    closeFleetMapModal();
  });

  fleetMapModalEl?.addEventListener('click', (e) => {
    if (e.target === fleetMapModalEl) closeFleetMapModal();
  });

  btnCloseContracts.addEventListener('click', () => {
    closeContractsModal();
  });

  contractsModalEl.addEventListener('click', (e) => {
    if (e.target === contractsModalEl) closeContractsModal();
  });

  for (const tab of contractsTabs) {
    tab.addEventListener('click', () => {
      activeContractsTab = (tab.dataset.contractsTab as 'offers' | 'warehouse' | 'stocks') ?? 'offers';
      for (const t of contractsTabs) {
        t.classList.toggle('active', t === tab);
      }
      renderContractsModal();
    });
  }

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

  btnVisitLegit?.addEventListener('click', () => {
    if (!deliverySystem || mustEquipFirstVehicle) return;
    if (deliverySystem.isRouteInProgress()) {
      showContractsAlert('⚠️ Termine sua rota atual e volte à Sede antes de visitar o Supermercado do Legit.');
      return;
    }
    const started = deliverySystem.startLocationVisit('comp-super-1');
    if (started) {
      closeContractsModal();
      setCameraMode('chase');
    }
  });

  btnCharAccept?.addEventListener('click', () => {
    if (!pendingVisitOffer || !contractSystem) return;
    const res = contractSystem.acceptDirectOffer(pendingVisitOffer);
    if (!res.ok && res.error) {
      if (charDialogTextEl) charDialogTextEl.textContent = `⚠️ ${res.error}`;
      return;
    }
    pendingVisitOffer = null;
    refreshContractsAndLevelHud();
    charDialogModalEl?.classList.add('hidden');
    deliverySystem?.returnFromVisitToBase();
    showLevelUpToast(
      'Contrato Raro Aceito!',
      'O lote do Supermercado do Legit foi enviado para o seu Armazém da Sede!',
    );
  });

  btnCharReturn?.addEventListener('click', () => {
    pendingVisitOffer = null;
    charDialogModalEl?.classList.add('hidden');
    deliverySystem?.returnFromVisitToBase();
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
    if (activeProfile && deliverySystem) {
      saveCompanyProfile({ ...activeProfile, money: deliverySystem.getMoney() });
    }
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
    if (!selectedContractId || !contractSystem || !deliverySystem) return;
    const vehicle = deliverySystem.getActiveVehicle();
    const check = contractSystem.markContractInTransit(selectedContractId, vehicle);
    if (!check.ok || !check.contract) {
      if (check.error) cargoHintEl.textContent = check.error;
      return;
    }
    const c = check.contract;
    const loadsThisTrip = check.loadsThisTrip ?? Math.min(c.remainingLoads, vehicle.slots);
    const stopIds = check.tripStopIds ?? [c.locationId];
    const rewardPerStopEur = check.rewardPerLoadEur ?? c.rewardPerLoadEur;
    const started = deliverySystem.startContractDelivery(stopIds, rewardPerStopEur, {
      id: c.cargoId,
      label: `${c.cargoLabel} (${loadsThisTrip} paradas)`,
      icon: c.cargoIcon,
      category: c.cargoCategory,
      animationKind: c.animationKind,
      weightKg: loadsThisTrip * c.weightPerLoadKg,
    });
    if (!started) return;
    selectedContractId = null;
    cargoModalEl.classList.add('hidden');
    syncBaseLoadCardVisibility();
    refreshContractsAndLevelHud();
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
      if (garageAssignModalEl && !garageAssignModalEl.classList.contains('hidden')) closeGarageAssignModal();
      else if (driversModalEl && !driversModalEl.classList.contains('hidden')) closeDriversModal();
      else if (garageUpgradeModalEl && !garageUpgradeModalEl.classList.contains('hidden')) closeGarageUpgradeModal();
      else if (!shopModalEl.classList.contains('hidden')) closeShopModal();
      else if (fleetMapModalEl && !fleetMapModalEl.classList.contains('hidden')) closeFleetMapModal();
      else if (!contractsModalEl.classList.contains('hidden')) closeContractsModal();
      else if (!cargoModalEl.classList.contains('hidden')) {
        cargoModalEl.classList.add('hidden');
        syncBaseLoadCardVisibility();
      }
    } else if (key === 'm') {
      if (fleetMapModalEl?.classList.contains('hidden')) openFleetMapModal();
      else closeFleetMapModal();
    } else if (key === 't') {
      if (contractsModalEl.classList.contains('hidden')) openContractsModal();
      else closeContractsModal();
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
  const driverPinMap = new Map<string, HTMLImageElement>();
  let lastTime = performance.now();
  let lastLabelsOpacity = '';
  let lastCompassYaw = '';
  let lastReadoutText = '';
  let lastTimeText = '';
  let lastPinWidth = 0;
  let lastPinVisible = false;
  let contractUiAccum = 0;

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
      if (contractSystem && deliverySystem) {
        const listChanged = contractSystem.update(dt, deliverySystem.getActiveVehicle());
        const driverRes = activeProfile
          ? driverSystem.update(simDt, contractSystem, activeProfile.ownedVehicleIds)
          : { changed: false, completedEvents: [] };

        for (const ev of driverRes.completedEvents) {
          deliverySystem.addMoney(ev.netProfitEur);
          if (activeProfile) {
            activeProfile = {
              ...activeProfile,
              money: deliverySystem.getMoney(),
              companyLevel: contractSystem.getCompanyLevel(),
              xp: contractSystem.getXp(),
              hiredDrivers: driverSystem.getHiredDrivers(),
              savedAt: new Date().toISOString(),
            };
            saveCompanyProfile(activeProfile);
          }
          if (ev.leveledUp) {
            const unlockedMsg =
              ev.newlyUnlockedNames.length > 0
                ? `Novos clientes conheceram sua empresa: ${ev.newlyUnlockedNames.join(', ')}!`
                : `Nível ${ev.newLevel} alcançado com ajuda da sua equipe!`;
            showLevelUpToast(`Nível ${ev.newLevel} alcançado!`, unlockedMsg);
          }
        }

        contractUiAccum += dt;
        if (listChanged || driverRes.changed || contractUiAccum >= 1.0) {
          contractUiAccum = 0;
          refreshContractsAndLevelHud();
          if (!contractsModalEl.classList.contains('hidden')) {
            renderContractsModal();
          }
          if (driversModalEl && !driversModalEl.classList.contains('hidden') && driversView === 'team') {
            renderDriversModal();
          }
        }
      }
      // DEV Auto-Play mode: automatically accepts a contract if warehouse is empty, loads next trip, and delivers
      if (devAutoPlay && deliverySystem && contractSystem && !mustEquipFirstVehicle) {
        devAutoCooldown -= dt;
        if (devAutoCooldown <= 0) {
          if (isWaitingLoadAtBase) {
            const vehicle = deliverySystem.getActiveVehicle();
            let readyContract = contractSystem
              .getAcceptedContracts()
              .find((c) => c.status === 'in_warehouse' && c.remainingLoads > 0 && canVehicleCarry(vehicle, c.cargoCategory));
            if (!readyContract) {
              const compatibleOffer = contractSystem
                .getOffers()
                .find((o) => canVehicleCarry(vehicle, o.cargoCategory));
              if (compatibleOffer) {
                contractSystem.acceptOffer(compatibleOffer.id);
                readyContract = contractSystem
                  .getAcceptedContracts()
                  .find((c) => c.status === 'in_warehouse' && c.remainingLoads > 0 && canVehicleCarry(vehicle, c.cargoCategory));
              }
            }
            if (readyContract) {
              const check = contractSystem.markContractInTransit(readyContract.id, vehicle);
              if (check.ok && check.contract) {
                const c = check.contract;
                const loadsThisTrip = check.loadsThisTrip ?? Math.min(c.remainingLoads, vehicle.slots);
                const stopIds = check.tripStopIds ?? [c.locationId];
                const rewardPerStopEur = check.rewardPerLoadEur ?? c.rewardPerLoadEur;
                cargoModalEl.classList.add('hidden');
                deliverySystem.startContractDelivery(stopIds, rewardPerStopEur, {
                  id: c.cargoId,
                  label: `${c.cargoLabel} (${loadsThisTrip} paradas)`,
                  icon: c.cargoIcon,
                  category: c.cargoCategory,
                  animationKind: c.animationKind,
                  weightKg: loadsThisTrip * c.weightPerLoadKg,
                });
                refreshContractsAndLevelHud();
                devAutoCooldown = 0.6;
              }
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
    neighborhoodFencesLod?.updateLod(camera.position);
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

    // Update blue 2D PNG GPS pins above every hired driver (same dynamic zoom scaling as player pin!)
    const showDriverPins = !inMainMenu && camMode !== 'interior';
    const driverMarkers = driverSystem.getGpsMarkers();
    const activeDriverIds = new Set<string>();
    const driverPinW = Math.round(36 + Math.min(1, Math.max(0, (camDist - 40) / 860)) * 32);
    for (const dm of driverMarkers) {
      activeDriverIds.add(dm.id);
      let imgEl = driverPinMap.get(dm.id);
      if (!imgEl) {
        imgEl = document.createElement('img');
        imgEl.src = '/icons/gps-pin.png';
        imgEl.alt = `Motorista ${dm.name}`;
        imgEl.title = `Motorista ${dm.name}`;
        imgEl.className = 'vehicle-gps-pin driver-gps-pin hidden';
        imgEl.draggable = false;
        document.getElementById('app')?.appendChild(imgEl);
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
        const sy = (-gpsPinProjectVec.y * 0.5 + 0.5) * window.innerHeight;
        const bobPx = Math.sin(now * 0.0045 + dm.id.length) * 3.5;
        imgEl.style.width = `${driverPinW}px`;
        imgEl.style.transform = `translate3d(${sx.toFixed(1)}px, ${(sy - 8 + bobPx).toFixed(1)}px, 0) translate(-50%, -100%)`;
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
