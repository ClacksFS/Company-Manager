export type LocationKind = 'base' | 'house' | 'company' | 'farm';

export interface LocationSeed {
  id: string;
  name: string;
  subtitle: string;
  kind: LocationKind;
  reward: number;
  approxX: number;
  approxZ: number;
}

/**
 * Bounding footprint radius (meters) covering the full diagonal of each building/pad
 * so clearance checks guarantee zero road overlap at any rotation.
 */
export function getBuildingRadius(kind: LocationKind): number {
  switch (kind) {
    case 'base':
      return 26.5; // Reserves full Level 9 HQ footprint (42m x 30m -> half-diagonal = 25.8m) so upgrades never hit roads
    case 'farm':
      return 12.5; // 18m x 14m barn + corral -> half-diagonal = 11.4m
    case 'company':
      return 8.6; // 13m x 10m pad -> half-diagonal = 8.2m
    case 'house':
      return 5.4; // 7.2m x 6.4m house -> half-diagonal = 4.82m
  }
}

export const LOCATION_SEEDS: LocationSeed[] = [
  {
    id: 'base-hq',
    name: 'Sede La Albuera',
    subtitle: 'Garagem & Central de Cargas',
    kind: 'base',
    reward: 0,
    approxX: -195,
    approxZ: 205,
  },
  {
    id: 'house-garcia',
    name: 'Casa Família García',
    subtitle: 'Entrega Residencial • Zona Leste',
    kind: 'house',
    reward: 45,
    approxX: 165,
    approxZ: 10,
  },
  {
    id: 'company-extremadura',
    name: 'Armazém Extremadura',
    subtitle: 'Entrega Comercial • Acesso N-432a',
    kind: 'company',
    reward: 85,
    approxX: -195,
    approxZ: -205,
  },
  {
    id: 'house-lopez',
    name: 'Casa Família López',
    subtitle: 'Entrega Residencial • Bairro Sul',
    kind: 'house',
    reward: 50,
    approxX: 55,
    approxZ: 315,
  },
  {
    id: 'company-mercado',
    name: 'Mercado Central',
    subtitle: 'Entrega Comercial • Acesso EX-363',
    kind: 'company',
    reward: 95,
    approxX: 145,
    approxZ: -180,
  },
  {
    id: 'farm-olivos',
    name: 'Fazenda Los Olivos',
    subtitle: 'Zona Rural Oeste • Acesso BA-006',
    kind: 'farm',
    reward: 110,
    approxX: -610,
    approxZ: 95,
  },
  {
    id: 'farm-san-isidro',
    name: 'Fazenda San Isidro',
    subtitle: 'Zona Rural Nordeste • Acesso EX-363',
    kind: 'farm',
    reward: 120,
    approxX: 460,
    approxZ: -520,
  },
];
