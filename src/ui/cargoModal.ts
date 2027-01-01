import type { DomRefs } from '../dom';
import type { AppState } from '../state';
import {
  canVehicleCarry,
  CARGO_CATEGORIES,
  VEHICLE_CATEGORIES,
  VEHICLE_IMPLEMENTS,
} from '../types/logistics';
import {
  formatTimer,
  getVehicleLabelForLoading,
  renderPriceTrendBadge,
} from '../utils/vehicleSilhouette';
import type { CameraMode } from '../world/CameraController';
import type { WorldSystems } from '../world/mapLoader';
import type { TutorialManager } from '../world/TutorialManager';

export interface CargoModalDeps {
  dom: DomRefs;
  state: AppState;
  world: WorldSystems;
  tutorial: TutorialManager;
  syncBaseLoadCardVisibility: () => void;
  syncOwnedFleetMeshes: () => void;
  refreshContractsAndLevelHud: () => void;
  setCameraMode: (mode: CameraMode) => void;
  openContractsOffers: () => void;
}

export interface CargoModalController {
  render: () => void;
  open: (preselectContractId?: string) => void;
  close: () => void;
  launchContractTrip: (contractId: string, switchToChase: boolean) => boolean;
}

export function createCargoModal(deps: CargoModalDeps): CargoModalController {
  const { dom, state, world, tutorial } = deps;

  const close = (): void => {
    dom.cargoModalEl.classList.add('hidden');
    deps.syncBaseLoadCardVisibility();
  };

  const render = (): void => {
    if (!world.deliverySystem || !world.contractSystem) return;
    const vehicle = world.deliverySystem.getActiveVehicle();
    const { noun, roofLabel, plate } = getVehicleLabelForLoading(vehicle);
    const totalSlots = vehicle.slots;

    const warehouseContracts = world.contractSystem
      .getAcceptedContracts()
      .filter((c) => c.status === 'in_warehouse' && c.remainingLoads > 0);
    const selectedContract =
      warehouseContracts.find(
        (c) => c.id === state.selectedContractId && canVehicleCarry(vehicle, c.cargoCategory),
      ) ?? null;
    if (!selectedContract) {
      state.selectedContractId = null;
    }

    const loadsThisTrip = selectedContract
      ? Math.min(selectedContract.remainingLoads, totalSlots)
      : 0;
    const tripWeightKg = selectedContract ? loadsThisTrip * selectedContract.weightPerLoadKg : 0;
    const tripRewardEur = selectedContract ? loadsThisTrip * selectedContract.rewardPerLoadEur : 0;
    const remainingTotalPayEur = selectedContract
      ? selectedContract.remainingLoads * selectedContract.rewardPerLoadEur
      : 0;
    const selectedTripsNeeded = selectedContract
      ? Math.ceil(selectedContract.remainingLoads / Math.max(1, totalSlots))
      : 0;
    const remainingAfterTrip = selectedContract ? selectedContract.remainingLoads - loadsThisTrip : 0;

    dom.cargoKickerEl.textContent = `SEDE • CARREGAMENTO (${VEHICLE_CATEGORIES[vehicle.category].label.toUpperCase()})`;
    dom.cargoTitleEl.textContent = `Carregue ${vehicle.category === 'caminhao_medio' ? 'seu' : 'sua'} ${noun} — ${vehicle.name}`;
    dom.cargoSubtitleEl.textContent = `Capacidade: ${totalSlots} cargas (${vehicle.capacityKg.toLocaleString('pt-BR')} kg) • ${VEHICLE_IMPLEMENTS[vehicle.implement].label}. Carregue exclusivamente contratos aceitos no Armazém da Sede.`;
    dom.truckBayRoofEl.textContent = roofLabel;
    dom.truckPlateEl.textContent = plate;

    dom.cargoCounterEl.textContent = selectedContract
      ? `${loadsThisTrip} / ${totalSlots} cargas • € ${tripRewardEur.toLocaleString('pt-BR')}`
      : `0 / ${totalSlots} cargas`;

    // Rebuild bay slots dynamically (4 for Van, 8 for Caminhão Médio, 12 for Carreta)
    dom.truckSlotsEl.className = `truck-slots slots-${totalSlots}`;
    dom.truckSlotsEl.innerHTML = '';
    for (let i = 0; i < totalSlots; i++) {
      const filled = selectedContract !== null && i < loadsThisTrip;
      const slotEl = document.createElement('div');
      slotEl.className = `truck-slot${filled ? ' filled' : ''}`;
      slotEl.innerHTML = filled
        ? `<span class="slot-icon">${selectedContract!.cargoIcon}</span><span>${selectedContract!.weightPerLoadKg}kg</span>`
        : `<span>Vazio</span>`;
      dom.truckSlotsEl.appendChild(slotEl);
    }

    dom.cargoProductsGridEl.innerHTML = '';
    if (warehouseContracts.length === 0) {
      const emptyBox = document.createElement('div');
      emptyBox.className = 'cargo-empty-warehouse';
      emptyBox.innerHTML = `
        <p><strong>Armazém da Sede vazio!</strong><br/>Para carregar seu veículo, aceite primeiro um ou mais contratos na Central de Contratos.</p>
        <button type="button" class="contract-btn" id="btn-go-contracts-from-load">📋 Abrir Contratos</button>
      `;
      emptyBox.querySelector('button')!.addEventListener('click', () => {
        dom.cargoModalEl.classList.add('hidden');
        deps.openContractsOffers();
      });
      dom.cargoProductsGridEl.appendChild(emptyBox);
    } else {
      for (const c of warehouseContracts) {
        const compatible = canVehicleCarry(vehicle, c.cargoCategory);
        const isSelected = selectedContract?.id === c.id;
        const catInfo = CARGO_CATEGORIES[c.cargoCategory];
        const tripsNeeded = Math.ceil(c.remainingLoads / Math.max(1, totalSlots));
        const willLoad = Math.min(c.remainingLoads, totalSlots);
        const thisTripPay = willLoad * c.rewardPerLoadEur;
        const remainingTotalPay = c.remainingLoads * c.rewardPerLoadEur;

        const tripsClass = !compatible ? 'locked' : c.deliveredLoads > 0 ? 'partial' : '';
        const tripsLabel = !compatible
          ? `🔒 Requer veículo com ${catInfo.label}`
          : tripsNeeded > 1
            ? `${tripsNeeded} viagens necessárias (${c.remainingLoads}/${c.totalLoads} cargas) • € ${thisTripPay.toLocaleString('pt-BR')}/viagem`
            : c.deliveredLoads > 0
              ? `Última viagem! (1 viagem restante • ${c.remainingLoads}/${c.totalLoads} cargas)`
              : `1 viagem necessária (${c.remainingLoads} cargas)`;

        const rewardBadgeHtml = isSelected
          ? `✓ ${willLoad} cargas<br/><small style="opacity:0.82;font-weight:600;">€ ${thisTripPay.toLocaleString('pt-BR')}/viagem</small>`
          : tripsNeeded > 1
            ? `+€ ${thisTripPay.toLocaleString('pt-BR')}/viagem<br/><small style="opacity:0.78;font-weight:600;">Total: € ${remainingTotalPay.toLocaleString('pt-BR')} (${tripsNeeded}x)</small>`
            : `+€ ${thisTripPay.toLocaleString('pt-BR')}<br/><small style="opacity:0.78;font-weight:600;">1 viagem</small>`;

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
          <span class="cargo-prod-reward" style="text-align:right;line-height:1.2;">${rewardBadgeHtml}</span>
        `;
        btn.addEventListener('click', () => {
          if (!compatible) return;
          state.selectedContractId = c.id;
          render();
          if (tutorial.isActive() && tutorial.getStep() === 'select_cargo') {
            tutorial.setStep('start_route');
          }
        });
        dom.cargoProductsGridEl.appendChild(btn);
      }
    }

    const ready = selectedContract !== null && loadsThisTrip > 0;
    dom.btnStartRoute.disabled = !ready;
    dom.btnStartRoute.textContent = ready
      ? `🚚 Iniciar Viagem (+€ ${tripRewardEur.toLocaleString('pt-BR')})`
      : warehouseContracts.length === 0
        ? '📋 Aceite um contrato primeiro'
        : '🚚 Selecione um contrato';
    dom.cargoHintEl.textContent = ready
      ? remainingAfterTrip > 0
        ? `Viagem 1 de ${selectedTripsNeeded}: levando ${loadsThisTrip} de ${selectedContract!.remainingLoads} cargas (${tripWeightKg} kg) por € ${tripRewardEur.toLocaleString('pt-BR')} esta viagem (de € ${remainingTotalPayEur.toLocaleString('pt-BR')} restantes).`
        : `Viagem única: levando todas as ${loadsThisTrip} cargas (${tripWeightKg} kg) por € ${tripRewardEur.toLocaleString('pt-BR')} — entrega completa do contrato!`
      : warehouseContracts.length === 0
        ? 'Você só pode carregar a van com contratos aceitos na Central de Contratos.'
        : 'Clique em um contrato aceito acima para preencher o baú do veículo.';
  };

  const open = (preselectContractId?: string): void => {
    if (!world.deliverySystem || state.mustEquipFirstVehicle) return;
    state.selectedContractId = preselectContractId ?? null;
    render();
    dom.cargoModalEl.classList.remove('hidden');
    deps.syncBaseLoadCardVisibility();
    if (tutorial.isActive() && tutorial.getStep() === 'open_load_modal') {
      tutorial.setStep('select_cargo');
    }
  };

  const launchContractTrip = (contractId: string, switchToChase: boolean): boolean => {
    if (!world.contractSystem || !world.deliverySystem) return false;
    const vehicle = world.deliverySystem.getActiveVehicle();
    const check = world.contractSystem.markContractInTransit(contractId, vehicle);
    if (!check.ok || !check.contract) {
      if (check.error) dom.cargoHintEl.textContent = check.error;
      return false;
    }
    const c = check.contract;
    const loadsThisTrip = check.loadsThisTrip ?? Math.min(c.remainingLoads, vehicle.slots);
    const stopIds = check.tripStopIds ?? [c.locationId];
    const rewardPerStopEur = check.rewardPerLoadEur ?? c.rewardPerLoadEur;
    const started = world.deliverySystem.startContractDelivery(stopIds, rewardPerStopEur, {
      id: c.cargoId,
      label: `${c.cargoLabel} (${loadsThisTrip} paradas)`,
      icon: c.cargoIcon,
      category: c.cargoCategory,
      animationKind: c.animationKind,
      weightKg: loadsThisTrip * c.weightPerLoadKg,
    });
    if (!started) return false;

    state.selectedContractId = null;
    dom.cargoModalEl.classList.add('hidden');
    deps.syncBaseLoadCardVisibility();
    deps.syncOwnedFleetMeshes();
    deps.refreshContractsAndLevelHud();
    if (switchToChase) {
      deps.setCameraMode('chase');
    }
    if (tutorial.isActive() && tutorial.getStep() === 'start_route') {
      tutorial.pauseDisplay();
    }
    return true;
  };

  dom.btnCloseCargo.addEventListener('click', close);
  dom.cargoModalEl.addEventListener('click', (e) => {
    if (e.target === dom.cargoModalEl) close();
  });
  dom.btnStartRoute.addEventListener('click', () => {
    if (!state.selectedContractId) return;
    launchContractTrip(state.selectedContractId, true);
  });

  return { render, open, close, launchContractTrip };
}
