import type { DomRefs } from '../dom';
import {
  canVehicleCarry,
  CARGO_CATEGORIES,
  VEHICLE_CATALOG,
  VEHICLE_IMPLEMENTS,
  type CargoCategory,
} from '../types/logistics';
import { CARGO_META } from '../world/ContractConfig';
import { LOCATION_SEEDS } from '../world/DeliveryLocationsConfig';
import { getRequiredLicenseForCategory } from '../world/DriverSystem';

export interface CargoGuideModalDeps {
  dom: DomRefs;
}

export interface CargoGuideModalController {
  open: () => void;
  close: () => void;
}

const GUIDE_CATEGORIES: Array<{ id: CargoCategory | 'all'; label: string }> = [
  { id: 'all', label: '📋 Todas (27)' },
  { id: 'carga_seca', label: '📦 Carga Seca' },
  { id: 'refrigerado', label: '❄️ Refrigerado' },
  { id: 'granel', label: '🌾 Granel' },
  { id: 'carga_viva', label: '🐑 Carga Viva' },
  { id: 'perigosos', label: '☣️ Perigosos' },
  { id: 'container', label: '🚢 Container' },
];

export function createCargoGuideModal(deps: CargoGuideModalDeps): CargoGuideModalController {
  const { dom } = deps;
  let activeCategory: CargoCategory | 'all' = 'all';
  let searchQuery = '';

  const getDestinationsForCargo = (cargoId: string): string[] => {
    const names: string[] = [];
    for (const seed of LOCATION_SEEDS) {
      if (seed.kind === 'base') continue;
      if (seed.acceptedCargoIds?.includes(cargoId)) {
        names.push(seed.name);
      }
    }
    return names;
  };

  const render = (): void => {
    if (!dom.cargoGuideListEl) return;

    if (dom.cargoGuideTabsEl) {
      for (const btn of dom.cargoGuideTabsEl.querySelectorAll<HTMLButtonElement>('[data-guide-cat]')) {
        btn.classList.toggle('active', btn.dataset.guideCat === activeCategory);
      }
    }

    const q = searchQuery.trim().toLowerCase();
    const entries = Object.entries(CARGO_META).filter(([cargoId, meta]) => {
      if (activeCategory !== 'all' && meta.category !== activeCategory) return false;
      if (!q) return true;
      const dests = getDestinationsForCargo(cargoId).join(' ').toLowerCase();
      const catLabel = CARGO_CATEGORIES[meta.category].label.toLowerCase();
      const vehicles = VEHICLE_CATALOG.filter((v) => canVehicleCarry(v, meta.category))
        .map((v) => `${v.name} ${VEHICLE_IMPLEMENTS[v.implement].label}`)
        .join(' ')
        .toLowerCase();
      return (
        meta.label.toLowerCase().includes(q) ||
        catLabel.includes(q) ||
        dests.includes(q) ||
        vehicles.includes(q)
      );
    });

    dom.cargoGuideListEl.innerHTML = '';
    if (entries.length === 0) {
      dom.cargoGuideListEl.innerHTML =
        '<p class="contract-meta" style="padding:18px;">Nenhuma carga encontrada com esse filtro.</p>';
      return;
    }

    for (const [cargoId, meta] of entries) {
      const catInfo = CARGO_CATEGORIES[meta.category];
      const destinations = getDestinationsForCargo(cargoId);
      const compatibleVehicles = VEHICLE_CATALOG.filter((v) => canVehicleCarry(v, meta.category));
      const requiredImplements = catInfo.requiredImplements
        .map((impId) => VEHICLE_IMPLEMENTS[impId].label)
        .join(' ou ');
      const minLicense = compatibleVehicles.length > 0
        ? getRequiredLicenseForCategory(compatibleVehicles[0].category)
        : 'B';

      const card = document.createElement('div');
      card.className = 'cg-card';
      card.innerHTML = `
        <div class="cg-card-head">
          <div class="cg-card-title">
            <span class="cg-icon">${meta.icon}</span>
            <div>
              <strong>${meta.label}</strong>
              <span class="cg-cat-pill" style="border-color:${catInfo.color}66;color:${catInfo.color}">${catInfo.icon} ${catInfo.label}</span>
            </div>
          </div>
          <div class="cg-meta-pills">
            <span>💶 Base € ${meta.basePay}</span>
            <span>⚡ ${meta.baseXp} XP</span>
            <span>🪪 CNH ${minLicense}+</span>
          </div>
        </div>
        <div class="cg-section">
          <span class="cg-label">📍 Onde entrega (${destinations.length} ${destinations.length === 1 ? 'local' : 'locais'}):</span>
          <div class="cg-chips">${destinations.map((d) => `<span class="cg-chip">${d}</span>`).join('')}</div>
        </div>
        <div class="cg-section">
          <span class="cg-label">🚚 Implemento necessário: <b>${requiredImplements}</b></span>
          <div class="cg-chips">${compatibleVehicles.map((v) => `<span class="cg-chip vehicle">${v.name} (${VEHICLE_IMPLEMENTS[v.implement].label})</span>`).join('')}</div>
        </div>
      `;
      dom.cargoGuideListEl.appendChild(card);
    }
  };

  if (dom.cargoGuideTabsEl) {
    dom.cargoGuideTabsEl.innerHTML = '';
    for (const cat of GUIDE_CATEGORIES) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `shop-tab${cat.id === 'all' ? ' active' : ''}`;
      btn.dataset.guideCat = cat.id;
      btn.textContent = cat.label;
      btn.addEventListener('click', () => {
        activeCategory = cat.id;
        render();
      });
      dom.cargoGuideTabsEl.appendChild(btn);
    }
  }

  dom.cargoGuideSearchInput?.addEventListener('input', () => {
    searchQuery = dom.cargoGuideSearchInput?.value ?? '';
    render();
  });

  const open = (): void => {
    if (!dom.cargoGuideModalEl) return;
    render();
    dom.cargoGuideModalEl.classList.remove('hidden');
  };

  const close = (): void => {
    dom.cargoGuideModalEl?.classList.add('hidden');
  };

  dom.btnCargoGuideBack?.addEventListener('click', close);
  dom.btnCloseCargoGuide?.addEventListener('click', close);
  dom.cargoGuideModalEl?.addEventListener('click', (e) => {
    if (e.target === dom.cargoGuideModalEl) close();
  });

  return { open, close };
}
