export interface DomRefs {
  canvas: HTMLCanvasElement;
  labelsLayer: HTMLDivElement;
  vehicleGpsPinEl: HTMLImageElement;
  btnDevFps: HTMLButtonElement | null;
  btnDevGrid: HTMLButtonElement | null;
  btnDevTime: HTMLButtonElement | null;
  btnDevAuto: HTMLButtonElement | null;
  fpsCounterEl: HTMLDivElement | null;

  // Menu elements
  mainMenuOverlayEl: HTMLDivElement;
  menuHomeViewEl: HTMLDivElement;
  menuCreateViewEl: HTMLDivElement;
  menuSettingsViewEl: HTMLDivElement;
  saveSlotsListEl: HTMLDivElement;
  createSlotKickerEl: HTMLSpanElement;
  btnOpenSettings: HTMLButtonElement;
  btnOpenCargoGuide: HTMLButtonElement | null;
  btnQuitGame: HTMLButtonElement | null;
  btnBackFromCreate: HTMLButtonElement;
  btnStartCompany: HTMLButtonElement;
  btnBackFromSettings: HTMLButtonElement;
  companyNameInput: HTMLInputElement;
  driverNameInput: HTMLInputElement | null;
  fleetColorPickerEl: HTMLDivElement;
  settingGridToggle: HTMLInputElement;
  settingMusicVolume: HTMLInputElement | null;
  settingMusicVolumeValueEl: HTMLSpanElement | null;
  btnSettingMusicMute: HTMLButtonElement | null;
  btnReplayTutorial: HTMLButtonElement | null;

  // Equipment Shop modal elements
  shopModalEl: HTMLDivElement;
  shopKickerEl: HTMLSpanElement;
  shopTitleEl: HTMLHeadingElement;
  shopSubtitleEl: HTMLParagraphElement;
  shopBalanceEl: HTMLDivElement;
  shopAlertBoxEl: HTMLDivElement;
  shopGridEl: HTMLDivElement;
  btnOpenShop: HTMLButtonElement;
  btnOpenBaseUpgrade: HTMLButtonElement;
  tabShopBaseEl: HTMLButtonElement;
  btnCloseShop: HTMLButtonElement;
  shopTabs: HTMLButtonElement[];
  btnDevMoney: HTMLButtonElement;

  // Manual cargo loading modal elements
  cargoModalEl: HTMLDivElement;
  cargoKickerEl: HTMLSpanElement;
  cargoTitleEl: HTMLHeadingElement;
  cargoSubtitleEl: HTMLParagraphElement;
  cargoCounterEl: HTMLDivElement;
  truckBayRoofEl: HTMLDivElement;
  truckPlateEl: HTMLSpanElement;
  truckSlotsEl: HTMLDivElement;
  cargoProductsGridEl: HTMLDivElement;
  cargoHintEl: HTMLSpanElement;
  btnStartRoute: HTMLButtonElement;
  btnCloseCargo: HTMLButtonElement;
  baseLoadCardEl: HTMLElement;
  baseLoadTitleEl: HTMLHeadingElement;
  baseLoadCapEl: HTMLSpanElement;
  btnOpenCargoLoad: HTMLButtonElement;

  // Delivery handover cutscene modal elements
  deliveryAnimModalEl: HTMLDivElement;
  animKickerEl: HTMLSpanElement;
  animTitleEl: HTMLHeadingElement;
  animDriverCapEl: HTMLDivElement;
  animDriverTorsoEl: HTMLDivElement;
  animItemParcelEl: HTMLDivElement;
  animItemLetterEl: HTMLDivElement;
  animRewardPopEl: HTMLDivElement;
  animProgressBarEl: HTMLDivElement;
  animCaptionEl: HTMLParagraphElement;

  // Contracts modal & Level-up HUD elements
  contractsModalEl: HTMLDivElement;
  contractsListEl: HTMLDivElement;
  contractsBalanceEl: HTMLElement | null;
  contractsWarehousePillEl: HTMLElement;
  contractsAlertBoxEl: HTMLDivElement;
  tabContractsOffersEl: HTMLButtonElement;
  tabContractsWarehouseEl: HTMLButtonElement;
  btnOpenContracts: HTMLButtonElement;
  btnCloseContracts: HTMLButtonElement;
  btnContractsBack: HTMLButtonElement | null;
  contractsTabs: HTMLButtonElement[];

  hudLevelLabelEl: HTMLElement;
  hudXpTextEl: HTMLSpanElement;
  hudXpFillEl: HTMLDivElement;
  levelUpToastEl: HTMLDivElement;
  levelUpTitleEl: HTMLElement;
  levelUpDescEl: HTMLParagraphElement;

  // In-game HUD elements
  gameHudEl: HTMLDivElement;
  hudCompanyNameEl: HTMLHeadingElement;
  hudCompanyDotEl: HTMLSpanElement;
  btnOpenMenu: HTMLButtonElement;
  routeStatusEl: HTMLDivElement;
  walletMoneyEl: HTMLSpanElement;
  walletDeliveriesEl: HTMLSpanElement;
  readoutEl: HTMLDivElement;
  compassEl: HTMLDivElement;
  compassNeedleEl: HTMLSpanElement;

  cabinOverlayEl: HTMLDivElement;
  cabinGpsTargetEl: HTMLElement;
  cabinGpsDistEl: HTMLSpanElement;

  deliveryCardEl: HTMLElement;
  deliveryBadgeEl: HTMLSpanElement;
  deliveryRewardEl: HTMLSpanElement;
  deliveryTitleEl: HTMLHeadingElement;
  deliverySubtitleEl: HTMLParagraphElement;
  deliveryProgressWrapEl: HTMLDivElement;
  deliveryProgressBarEl: HTMLDivElement;
  deliveryActionBtn: HTMLButtonElement;
  controlsFooterEl: HTMLElement | null;

  // Player Task Queue Panel (Right Side HUD)
  hudTaskPanelEl: HTMLDivElement | null;
  hudTaskCurrentTitleEl: HTMLElement | null;
  hudTaskCurrentSubEl: HTMLElement | null;
  hudTaskNextBoxEl: HTMLDivElement | null;
  hudEmployeesPanelEl: HTMLDivElement | null;
  hudEmployeesCountEl: HTMLElement | null;
  hudEmployeesListEl: HTMLDivElement | null;
  hudItemsPanelEl: HTMLDivElement | null;
  hudItemsCountEl: HTMLElement | null;
  hudItemsBoostEl: HTMLDivElement | null;
  hudItemsListEl: HTMLDivElement | null;
  hudTaskNextTitleEl: HTMLElement | null;
  hudTaskNextSubEl: HTMLElement | null;
  btnCancelScheduledTask: HTMLButtonElement | null;

  camButtons: HTMLButtonElement[];
  speedButtons: HTMLButtonElement[];

  // Fleet map, Garage upgrades & Assign modals
  btnOpenFleetMap: HTMLButtonElement | null;
  fleetMapModalEl: HTMLDivElement | null;
  btnCloseFleetMap: HTMLButtonElement | null;
  btnFleetMapBack: HTMLButtonElement | null;
  btnOpenGarageUpgradesAll: HTMLButtonElement | null;
  fleetMapSummaryEl: HTMLElement | null;
  fleetMapCanvasEl: HTMLCanvasElement | null;
  fleetMapPinsEl: HTMLDivElement | null;
  garageUpgradeModalEl: HTMLDivElement | null;
  garageUpgTitleEl: HTMLHeadingElement | null;
  garageUpgBalanceEl: HTMLElement | null;
  garageUpgFleetStatEl: HTMLElement | null;
  garageUpgDriversStatEl: HTMLElement | null;
  garageUpgCountStatEl: HTMLElement | null;
  garageMgrListEl: HTMLDivElement | null;
  garageUpgGridEl: HTMLDivElement | null;
  btnBackToFleetMap: HTMLButtonElement | null;
  btnCloseGarageUpg: HTMLButtonElement | null;
  garageAssignModalEl: HTMLDivElement | null;
  assignVehicleTitleEl: HTMLHeadingElement | null;
  assignVehicleSubtitleEl: HTMLParagraphElement | null;
  garageAssignListEl: HTMLDivElement | null;
  btnCloseAssign: HTMLButtonElement | null;

  // Dedicated Base HQ Evolution modal
  baseUpgradeModalEl: HTMLDivElement | null;
  baseModalBalanceEl: HTMLElement | null;
  baseModalLevelStatEl: HTMLElement | null;
  baseModalSlotsStatEl: HTMLElement | null;
  baseModalWhStatEl: HTMLElement | null;
  baseModalLevelsListEl: HTMLDivElement | null;
  baseModalDetailEl: HTMLDivElement | null;
  btnBaseModalBack: HTMLButtonElement | null;
  btnCloseBaseModal: HTMLButtonElement | null;

  // Dedicated Contacts modal
  contactsModalEl: HTMLDivElement | null;
  contactsCountStatEl: HTMLElement | null;
  contactsSchedStatEl: HTMLElement | null;
  contactsModalListEl: HTMLDivElement | null;
  contactsModalDetailEl: HTMLDivElement | null;
  btnContactsModalBack: HTMLButtonElement | null;
  btnCloseContactsModal: HTMLButtonElement | null;

  // Drivers modal
  btnOpenDriversFromFleet: HTMLButtonElement | null;
  driversModalEl: HTMLDivElement | null;
  driversModalTitleEl: HTMLHeadingElement | null;
  driversModalSubtitleEl: HTMLParagraphElement | null;
  driversBalancePillEl: HTMLDivElement | null;
  btnDriversTabToggle: HTMLButtonElement | null;
  btnDriversBackFleet: HTMLButtonElement | null;
  btnCloseDrivers: HTMLButtonElement | null;
  driversAlertBoxEl: HTMLDivElement | null;
  driversBodyEl: HTMLDivElement | null;

  // Bottom ETS2 Dock elements
  hudBottomDockEl: HTMLElement | null;
  dockContractsBadgeEl: HTMLSpanElement | null;
  dockBaseLevelSubEl: HTMLElement | null;
  btnDockContractsOffers: HTMLButtonElement | null;
  btnDockContractsWarehouse: HTMLButtonElement | null;
  btnDockCompany: HTMLButtonElement | null;
  btnDockDrivers: HTMLButtonElement | null;
  btnDockGarages: HTMLButtonElement | null;
  btnDockDealer: HTMLButtonElement | null;
  btnDockShopOwned: HTMLButtonElement | null;
  btnDockContacts: HTMLButtonElement | null;
  btnDockVisitLegit: HTMLButtonElement | null;

  // Character visit dialog
  btnVisitLegit: HTMLButtonElement | null;
  charDialogModalEl: HTMLDivElement | null;
  charDialogImgEl: HTMLImageElement | null;
  charDialogFallbackEl: HTMLDivElement | null;
  charDialogNameEl: HTMLHeadingElement | null;
  charDialogTextEl: HTMLParagraphElement | null;
  charDialogOfferBoxEl: HTMLDivElement | null;
  btnCharAccept: HTMLButtonElement | null;
  btnCharReturn: HTMLButtonElement | null;

  // Skill Tree modal & dock refs
  btnDockSkills: HTMLButtonElement | null;
  dockSkillsSubEl: HTMLElement | null;
  skillTreeModalEl: HTMLDivElement | null;
  btnSkillTreeBack: HTMLButtonElement | null;
  btnCloseSkillTree: HTMLButtonElement | null;
  skillTreeLevelEl: HTMLElement | null;
  skillTreePointsEl: HTMLElement | null;
  skillTreeCargosEl: HTMLElement | null;
  skillTreeCanvasEl: HTMLDivElement | null;
  skillTreeInspectorEl: HTMLElement | null;

  // Cargo Guide modal refs
  cargoGuideModalEl: HTMLDivElement | null;
  btnCargoGuideBack: HTMLButtonElement | null;
  btnCloseCargoGuide: HTMLButtonElement | null;
  cargoGuideTabsEl: HTMLDivElement | null;
  cargoGuideSearchInput: HTMLInputElement | null;
  cargoGuideListEl: HTMLDivElement | null;
}

export function getDomRefs(): DomRefs {
  return {
    canvas: document.getElementById('game-canvas') as HTMLCanvasElement,
    labelsLayer: document.getElementById('labels-layer') as HTMLDivElement,
    vehicleGpsPinEl: document.getElementById('vehicle-gps-pin') as HTMLImageElement,
    btnDevFps: document.getElementById('btn-dev-fps') as HTMLButtonElement | null,
    btnDevGrid: document.getElementById('btn-dev-grid') as HTMLButtonElement | null,
    btnDevTime: document.getElementById('btn-dev-time') as HTMLButtonElement | null,
    btnDevAuto: document.getElementById('btn-dev-auto') as HTMLButtonElement | null,
    fpsCounterEl: document.getElementById('fps-counter') as HTMLDivElement | null,

    // Menu elements
    mainMenuOverlayEl: document.getElementById('main-menu-overlay') as HTMLDivElement,
    menuHomeViewEl: document.getElementById('menu-home-view') as HTMLDivElement,
    menuCreateViewEl: document.getElementById('menu-create-view') as HTMLDivElement,
    menuSettingsViewEl: document.getElementById('menu-settings-view') as HTMLDivElement,
    saveSlotsListEl: document.getElementById('save-slots-list') as HTMLDivElement,
    createSlotKickerEl: document.getElementById('create-slot-kicker') as HTMLSpanElement,
    btnOpenSettings: document.getElementById('btn-open-settings') as HTMLButtonElement,
    btnOpenCargoGuide: document.getElementById('btn-open-cargo-guide') as HTMLButtonElement | null,
    btnQuitGame: document.getElementById('btn-quit-game') as HTMLButtonElement | null,
    btnBackFromCreate: document.getElementById('btn-back-from-create') as HTMLButtonElement,
    btnStartCompany: document.getElementById('btn-start-company') as HTMLButtonElement,
    btnBackFromSettings: document.getElementById('btn-back-from-settings') as HTMLButtonElement,
    companyNameInput: document.getElementById('company-name-input') as HTMLInputElement,
    driverNameInput: document.getElementById('driver-name-input') as HTMLInputElement | null,
    fleetColorPickerEl: document.getElementById('fleet-color-picker') as HTMLDivElement,
    settingGridToggle: document.getElementById('setting-grid-toggle') as HTMLInputElement,
    settingMusicVolume: document.getElementById('setting-music-volume') as HTMLInputElement | null,
    settingMusicVolumeValueEl: document.getElementById(
      'setting-music-volume-value',
    ) as HTMLSpanElement | null,
    btnSettingMusicMute: document.getElementById(
      'btn-setting-music-mute',
    ) as HTMLButtonElement | null,
    btnReplayTutorial: document.getElementById('btn-replay-tutorial') as HTMLButtonElement | null,

    // Equipment Shop modal elements
    shopModalEl: document.getElementById('shop-modal') as HTMLDivElement,
    shopKickerEl: document.getElementById('shop-kicker') as HTMLSpanElement,
    shopTitleEl: document.getElementById('shop-title') as HTMLHeadingElement,
    shopSubtitleEl: document.getElementById('shop-subtitle') as HTMLParagraphElement,
    shopBalanceEl: document.getElementById('shop-balance') as HTMLDivElement,
    shopAlertBoxEl: document.getElementById('shop-alert-box') as HTMLDivElement,
    shopGridEl: document.getElementById('shop-grid') as HTMLDivElement,
    btnOpenShop: document.getElementById('btn-open-shop') as HTMLButtonElement,
    btnOpenBaseUpgrade: document.getElementById('btn-open-base-upgrade') as HTMLButtonElement,
    tabShopBaseEl: document.getElementById('tab-shop-base') as HTMLButtonElement,
    btnCloseShop: document.getElementById('btn-close-shop') as HTMLButtonElement,
    shopTabs: Array.from(document.querySelectorAll<HTMLButtonElement>('.shop-tab')),
    btnDevMoney: document.getElementById('btn-dev-money') as HTMLButtonElement,

    // Manual cargo loading modal elements
    cargoModalEl: document.getElementById('cargo-load-modal') as HTMLDivElement,
    cargoKickerEl: document.getElementById('cargo-kicker') as HTMLSpanElement,
    cargoTitleEl: document.getElementById('cargo-title') as HTMLHeadingElement,
    cargoSubtitleEl: document.getElementById('cargo-subtitle') as HTMLParagraphElement,
    cargoCounterEl: document.getElementById('cargo-counter') as HTMLDivElement,
    truckBayRoofEl: document.getElementById('truck-bay-roof') as HTMLDivElement,
    truckPlateEl: document.getElementById('truck-plate') as HTMLSpanElement,
    truckSlotsEl: document.getElementById('truck-slots') as HTMLDivElement,
    cargoProductsGridEl: document.getElementById('cargo-products-grid') as HTMLDivElement,
    cargoHintEl: document.getElementById('cargo-hint') as HTMLSpanElement,
    btnStartRoute: document.getElementById('btn-start-route') as HTMLButtonElement,
    btnCloseCargo: document.getElementById('btn-close-cargo') as HTMLButtonElement,
    baseLoadCardEl: document.getElementById('base-load-card') as HTMLElement,
    baseLoadTitleEl: document.getElementById('base-load-title') as HTMLHeadingElement,
    baseLoadCapEl: document.getElementById('base-load-cap') as HTMLSpanElement,
    btnOpenCargoLoad: document.getElementById('btn-open-cargo-load') as HTMLButtonElement,

    // Delivery handover cutscene modal elements
    deliveryAnimModalEl: document.getElementById('delivery-anim-modal') as HTMLDivElement,
    animKickerEl: document.getElementById('anim-kicker') as HTMLSpanElement,
    animTitleEl: document.getElementById('anim-title') as HTMLHeadingElement,
    animDriverCapEl: document.getElementById('anim-driver-cap') as HTMLDivElement,
    animDriverTorsoEl: document.getElementById('anim-driver-torso') as HTMLDivElement,
    animItemParcelEl: document.getElementById('anim-item-parcel') as HTMLDivElement,
    animItemLetterEl: document.getElementById('anim-item-letter') as HTMLDivElement,
    animRewardPopEl: document.getElementById('anim-reward-pop') as HTMLDivElement,
    animProgressBarEl: document.getElementById('anim-progress-bar') as HTMLDivElement,
    animCaptionEl: document.getElementById('anim-caption') as HTMLParagraphElement,

    // Contracts modal & Level-up HUD elements
    contractsModalEl: document.getElementById('contracts-modal') as HTMLDivElement,
    contractsListEl: document.getElementById('contracts-list') as HTMLDivElement,
    contractsBalanceEl: document.getElementById('contracts-balance'),
    contractsWarehousePillEl: document.getElementById('contracts-warehouse-pill') as HTMLElement,
    contractsAlertBoxEl: document.getElementById('contracts-alert-box') as HTMLDivElement,
    tabContractsOffersEl: document.getElementById('tab-contracts-offers') as HTMLButtonElement,
    tabContractsWarehouseEl: document.getElementById('tab-contracts-warehouse') as HTMLButtonElement,
    btnOpenContracts: document.getElementById('btn-open-contracts') as HTMLButtonElement,
    btnCloseContracts: document.getElementById('btn-close-contracts') as HTMLButtonElement,
    btnContractsBack: document.getElementById('btn-contracts-back') as HTMLButtonElement | null,
    contractsTabs: Array.from(document.querySelectorAll<HTMLButtonElement>('.contracts-tab')),

    hudLevelLabelEl: document.getElementById('hud-level-label') as HTMLElement,
    hudXpTextEl: document.getElementById('hud-xp-text') as HTMLSpanElement,
    hudXpFillEl: document.getElementById('hud-xp-fill') as HTMLDivElement,
    levelUpToastEl: document.getElementById('level-up-toast') as HTMLDivElement,
    levelUpTitleEl: document.getElementById('level-up-title') as HTMLElement,
    levelUpDescEl: document.getElementById('level-up-desc') as HTMLParagraphElement,

    // In-game HUD elements
    gameHudEl: document.getElementById('game-hud') as HTMLDivElement,
    hudCompanyNameEl: document.getElementById('hud-company-name') as HTMLHeadingElement,
    hudCompanyDotEl: document.getElementById('hud-company-dot') as HTMLSpanElement,
    btnOpenMenu: document.getElementById('btn-open-menu') as HTMLButtonElement,
    routeStatusEl: document.getElementById('route-status') as HTMLDivElement,
    walletMoneyEl: document.getElementById('wallet-money') as HTMLSpanElement,
    walletDeliveriesEl: document.getElementById('wallet-deliveries') as HTMLSpanElement,
    readoutEl: document.getElementById('camera-readout') as HTMLDivElement,
    compassEl: document.getElementById('compass') as HTMLDivElement,
    compassNeedleEl: document.getElementById('compass-needle') as HTMLSpanElement,

    cabinOverlayEl: document.getElementById('cabin-overlay') as HTMLDivElement,
    cabinGpsTargetEl: document.getElementById('cabin-gps-target') as HTMLElement,
    cabinGpsDistEl: document.getElementById('cabin-gps-dist') as HTMLSpanElement,

    deliveryCardEl: document.getElementById('delivery-card') as HTMLElement,
    deliveryBadgeEl: document.getElementById('delivery-badge') as HTMLSpanElement,
    deliveryRewardEl: document.getElementById('delivery-reward') as HTMLSpanElement,
    deliveryTitleEl: document.getElementById('delivery-title') as HTMLHeadingElement,
    deliverySubtitleEl: document.getElementById('delivery-subtitle') as HTMLParagraphElement,
    deliveryProgressWrapEl: document.getElementById('delivery-progress-wrap') as HTMLDivElement,
    deliveryProgressBarEl: document.getElementById('delivery-progress-bar') as HTMLDivElement,
    deliveryActionBtn: document.getElementById('delivery-action-btn') as HTMLButtonElement,
    controlsFooterEl: document.querySelector<HTMLElement>('.hud-bottom-left'),

    // Player Task Queue Panel (Right Side HUD)
    hudTaskPanelEl: document.getElementById('hud-task-panel') as HTMLDivElement | null,
    hudTaskCurrentTitleEl: document.getElementById('hud-task-current-title'),
    hudTaskCurrentSubEl: document.getElementById('hud-task-current-sub'),
    hudTaskNextBoxEl: document.getElementById('hud-task-next-box') as HTMLDivElement | null,
    hudEmployeesPanelEl: document.getElementById('hud-employees-panel') as HTMLDivElement | null,
    hudEmployeesCountEl: document.getElementById('hud-employees-count'),
    hudEmployeesListEl: document.getElementById('hud-employees-list') as HTMLDivElement | null,
    hudItemsPanelEl: document.getElementById('hud-items-panel') as HTMLDivElement | null,
    hudItemsCountEl: document.getElementById('hud-items-count'),
    hudItemsBoostEl: document.getElementById('hud-items-boost') as HTMLDivElement | null,
    hudItemsListEl: document.getElementById('hud-items-list') as HTMLDivElement | null,
    hudTaskNextTitleEl: document.getElementById('hud-task-next-title'),
    hudTaskNextSubEl: document.getElementById('hud-task-next-sub'),
    btnCancelScheduledTask: document.getElementById('btn-cancel-scheduled-task') as HTMLButtonElement | null,

    camButtons: Array.from(document.querySelectorAll<HTMLButtonElement>('.cam-btn')),
    speedButtons: Array.from(document.querySelectorAll<HTMLButtonElement>('.speed-btn[data-speed]')),

    // Fleet map, Garage upgrades & Assign modals
    btnOpenFleetMap: document.getElementById('btn-open-fleet-map') as HTMLButtonElement | null,
    fleetMapModalEl: document.getElementById('fleet-map-modal') as HTMLDivElement | null,
    btnCloseFleetMap: document.getElementById('btn-close-fleet-map') as HTMLButtonElement | null,
    btnFleetMapBack: document.getElementById('btn-fleet-map-back') as HTMLButtonElement | null,
    btnOpenGarageUpgradesAll: document.getElementById('btn-open-garage-upgrades-all') as HTMLButtonElement | null,
    fleetMapSummaryEl: document.getElementById('fleet-map-summary'),
    fleetMapCanvasEl: document.getElementById('fleet-map-canvas') as HTMLCanvasElement | null,
    fleetMapPinsEl: document.getElementById('fleet-map-pins') as HTMLDivElement | null,
    garageUpgradeModalEl: document.getElementById('garage-upgrade-modal') as HTMLDivElement | null,
    garageUpgTitleEl: document.getElementById('garage-upg-title') as HTMLHeadingElement | null,
    garageUpgBalanceEl: document.getElementById('garage-upg-balance'),
    garageUpgFleetStatEl: document.getElementById('garage-upg-fleet-stat'),
    garageUpgDriversStatEl: document.getElementById('garage-upg-drivers-stat'),
    garageUpgCountStatEl: document.getElementById('garage-upg-count-stat'),
    garageMgrListEl: document.getElementById('garage-mgr-list') as HTMLDivElement | null,
    garageUpgGridEl: document.getElementById('garage-upg-grid') as HTMLDivElement | null,
    btnBackToFleetMap: document.getElementById('btn-back-to-fleet-map') as HTMLButtonElement | null,
    btnCloseGarageUpg: document.getElementById('btn-close-garage-upg') as HTMLButtonElement | null,
    garageAssignModalEl: document.getElementById('garage-assign-modal') as HTMLDivElement | null,
    assignVehicleTitleEl: document.getElementById('assign-vehicle-title') as HTMLHeadingElement | null,
    assignVehicleSubtitleEl: document.getElementById('assign-vehicle-subtitle') as HTMLParagraphElement | null,
    garageAssignListEl: document.getElementById('garage-assign-list') as HTMLDivElement | null,
    btnCloseAssign: document.getElementById('btn-close-assign') as HTMLButtonElement | null,

    // Dedicated Base HQ Evolution modal
    baseUpgradeModalEl: document.getElementById('base-upgrade-modal') as HTMLDivElement | null,
    baseModalBalanceEl: document.getElementById('base-modal-balance'),
    baseModalLevelStatEl: document.getElementById('base-modal-level-stat'),
    baseModalSlotsStatEl: document.getElementById('base-modal-slots-stat'),
    baseModalWhStatEl: document.getElementById('base-modal-wh-stat'),
    baseModalLevelsListEl: document.getElementById('base-modal-levels-list') as HTMLDivElement | null,
    baseModalDetailEl: document.getElementById('base-modal-detail') as HTMLDivElement | null,
    btnBaseModalBack: document.getElementById('btn-base-modal-back') as HTMLButtonElement | null,
    btnCloseBaseModal: document.getElementById('btn-close-base-modal') as HTMLButtonElement | null,

    // Dedicated Contacts modal
    contactsModalEl: document.getElementById('contacts-modal') as HTMLDivElement | null,
    contactsCountStatEl: document.getElementById('contacts-count-stat'),
    contactsSchedStatEl: document.getElementById('contacts-sched-stat'),
    contactsModalListEl: document.getElementById('contacts-modal-list') as HTMLDivElement | null,
    contactsModalDetailEl: document.getElementById('contacts-modal-detail') as HTMLDivElement | null,
    btnContactsModalBack: document.getElementById('btn-contacts-modal-back') as HTMLButtonElement | null,
    btnCloseContactsModal: document.getElementById('btn-close-contacts-modal') as HTMLButtonElement | null,

    // Drivers modal
    btnOpenDriversFromFleet: document.getElementById('btn-open-drivers-from-fleet') as HTMLButtonElement | null,
    driversModalEl: document.getElementById('drivers-modal') as HTMLDivElement | null,
    driversModalTitleEl: document.getElementById('drivers-modal-title') as HTMLHeadingElement | null,
    driversModalSubtitleEl: document.getElementById('drivers-modal-subtitle') as HTMLParagraphElement | null,
    driversBalancePillEl: document.getElementById('drivers-balance-pill') as HTMLDivElement | null,
    btnDriversTabToggle: document.getElementById('btn-drivers-tab-toggle') as HTMLButtonElement | null,
    btnDriversBackFleet: document.getElementById('btn-drivers-back-fleet') as HTMLButtonElement | null,
    btnCloseDrivers: document.getElementById('btn-close-drivers') as HTMLButtonElement | null,
    driversAlertBoxEl: document.getElementById('drivers-alert-box') as HTMLDivElement | null,
    driversBodyEl: document.getElementById('drivers-body') as HTMLDivElement | null,

    // Bottom ETS2 Dock elements
    hudBottomDockEl: document.getElementById('hud-bottom-dock'),
    dockContractsBadgeEl: document.getElementById('dock-contracts-badge') as HTMLSpanElement | null,
    dockBaseLevelSubEl: document.getElementById('dock-base-level-sub'),
    btnDockContractsOffers: document.getElementById('btn-dock-contracts-offers') as HTMLButtonElement | null,
    btnDockContractsWarehouse: document.getElementById('btn-dock-contracts-warehouse') as HTMLButtonElement | null,
    btnDockCompany: document.getElementById('btn-dock-company') as HTMLButtonElement | null,
    btnDockDrivers: document.getElementById('btn-dock-drivers') as HTMLButtonElement | null,
    btnDockGarages: document.getElementById('btn-dock-garages') as HTMLButtonElement | null,
    btnDockDealer: document.getElementById('btn-dock-dealer') as HTMLButtonElement | null,
    btnDockShopOwned: document.getElementById('btn-dock-shop-owned') as HTMLButtonElement | null,
    btnDockContacts: document.getElementById('btn-dock-contacts') as HTMLButtonElement | null,
    btnDockVisitLegit: document.getElementById('btn-dock-visit-legit') as HTMLButtonElement | null,

    // Character visit dialog
    btnVisitLegit: document.getElementById('btn-visit-legit') as HTMLButtonElement | null,
    charDialogModalEl: document.getElementById('character-dialog-modal') as HTMLDivElement | null,
    charDialogImgEl: document.getElementById('char-dialog-img') as HTMLImageElement | null,
    charDialogFallbackEl: document.getElementById('char-dialog-fallback') as HTMLDivElement | null,
    charDialogNameEl: document.getElementById('char-dialog-name') as HTMLHeadingElement | null,
    charDialogTextEl: document.getElementById('char-dialog-text') as HTMLParagraphElement | null,
    charDialogOfferBoxEl: document.getElementById('char-dialog-offer-box') as HTMLDivElement | null,
    btnCharAccept: document.getElementById('btn-char-accept') as HTMLButtonElement | null,
    btnCharReturn: document.getElementById('btn-char-return') as HTMLButtonElement | null,

    // Skill Tree modal & dock refs
    btnDockSkills: document.getElementById('btn-dock-skills') as HTMLButtonElement | null,
    dockSkillsSubEl: document.getElementById('dock-skills-sub'),
    skillTreeModalEl: document.getElementById('skill-tree-modal') as HTMLDivElement | null,
    btnSkillTreeBack: document.getElementById('btn-skill-tree-back') as HTMLButtonElement | null,
    btnCloseSkillTree: document.getElementById('btn-close-skill-tree') as HTMLButtonElement | null,
    skillTreeLevelEl: document.getElementById('skill-tree-level-stat'),
    skillTreePointsEl: document.getElementById('skill-tree-points-stat'),
    skillTreeCargosEl: document.getElementById('skill-tree-cargos-stat'),
    skillTreeCanvasEl: document.getElementById('skill-tree-canvas') as HTMLDivElement | null,
    skillTreeInspectorEl: document.getElementById('skill-tree-inspector'),

    // Cargo Guide modal refs
    cargoGuideModalEl: document.getElementById('cargo-guide-modal') as HTMLDivElement | null,
    btnCargoGuideBack: document.getElementById('btn-cargo-guide-back') as HTMLButtonElement | null,
    btnCloseCargoGuide: document.getElementById('btn-close-cargo-guide') as HTMLButtonElement | null,
    cargoGuideTabsEl: document.getElementById('cargo-guide-tabs') as HTMLDivElement | null,
    cargoGuideSearchInput: document.getElementById('cargo-guide-search') as HTMLInputElement | null,
    cargoGuideListEl: document.getElementById('cargo-guide-list') as HTMLDivElement | null,
  };
}
