import { VEHICLE_IMPLEMENTS, type FleetVehicleSpec } from '../types/logistics';
import type { DriverCandidate } from '../world/DriverSystem';

export const PERSON_SILHOUETTE_SVG = `
  <svg class="driver-silhouette-svg" viewBox="0 0 80 80" fill="none" xmlns="http://www.w3.org/2000/svg">
    <circle cx="40" cy="27" r="15" stroke="#94a3b8" stroke-width="3.2" fill="rgba(148,163,184,0.14)"/>
    <path d="M14 70 C14 53 26 45 40 45 C54 45 66 53 66 70" stroke="#94a3b8" stroke-width="3.2" stroke-linecap="round" fill="rgba(148,163,184,0.14)"/>
  </svg>`;

export function renderDriverPortraitHtml(c: DriverCandidate): string {
  return `
    <div class="driver-portrait-box">
      <img src="${c.avatarUrl}" alt="${c.name}" style="display:none" onload="this.style.display='block';this.nextElementSibling.style.display='none'" onerror="this.style.display='none'" />
      ${PERSON_SILHOUETTE_SVG}
      <div class="driver-level-shield"><span>NÍVEL</span><strong>${c.level}</strong></div>
      <div class="driver-rating-badge">⭐ ${c.rating.toFixed(1)}</div>
    </div>`;
}

export function formatTimer(sec: number): string {
  const s = Math.max(0, Math.ceil(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${String(rem).padStart(2, '0')}`;
}

export function renderPriceTrendBadge(deltaPct: number): string {
  const cls = deltaPct >= 5 ? 'up' : deltaPct <= -5 ? 'down' : 'flat';
  const text = deltaPct >= 5 ? `▲ +${deltaPct}%` : deltaPct <= -5 ? `▼ ${deltaPct}%` : 'Estável';
  return `<span class="price-trend ${cls}" title="Flutuação de preço do mercado">${text}</span>`;
}

export function getVehicleLabelForLoading(spec: FleetVehicleSpec): {
  noun: string;
  roofLabel: string;
  plate: string;
} {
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
}

export function buildVehicleSilhouetteSvg(spec: FleetVehicleSpec, accentColor: string): string {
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
}
