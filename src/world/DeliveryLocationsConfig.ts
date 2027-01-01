export type LocationKind = 'base' | 'house' | 'company' | 'farm';

export type CompanySector =
  | 'encomendas'
  | 'supermercado'
  | 'eletrodomesticos'
  | 'escritorio'
  | 'vestuario'
  | 'ferramentas'
  | 'laticinios'
  | 'frutas'
  | 'carnes'
  | 'farmaceuticos'
  | 'bebidas_frias'
  | 'pescados'
  | 'solventes'
  | 'gas_glp'
  | 'lubrificantes'
  | 'quimicos_agua'
  | 'container_logistica'
  | 'container_industrial';

export type FarmStyle =
  | 'olivos'
  | 'silos'
  | 'ovinos'
  | 'madeira'
  | 'cortijo'
  | 'rubens'
  | 'viveiro_sets';

export interface LocationSeed {
  id: string;
  name: string;
  subtitle: string;
  kind: LocationKind;
  reward: number;
  approxX: number;
  approxZ: number;
  /** Exact cargo IDs accepted by this specialized company or farm */
  acceptedCargoIds?: string[];
  sector?: CompanySector;
  accentHex?: number;
  farmStyle?: FarmStyle;
}

/**
 * Bounding footprint radius (meters) covering the full diagonal of each building/pad
 * so clearance checks guarantee zero road overlap at any rotation.
 */
export function getBuildingRadius(kind: LocationKind, sector?: CompanySector): number {
  if (kind === 'company' && sector === 'supermercado') {
    return 15.5; // 24m x 18m large supermarket + client parking lot -> half-diagonal = 15.0m
  }
  switch (kind) {
    case 'base':
      return 26.5; // Reserves full Level 9 HQ footprint (40m x 28m)
    case 'farm':
      return 18.2; // 28m x 22m large rural farm with fields, pond, and animated tractor -> half-diagonal = 17.8m
    case 'company':
      return 9.8; // 15m x 11.5m developed company compound with private parking lot -> half-diagonal = 9.45m
    case 'house':
      return 5.4; // 7.2m x 6.4m house
  }
}

export const LOCATION_SEEDS: LocationSeed[] = [
  // === 1. SEDE ===
  {
    id: 'base-hq',
    name: 'Sede La Albuera',
    subtitle: 'Garagem & Central de Cargas',
    kind: 'base',
    reward: 0,
    approxX: -195,
    approxZ: 205,
  },

  // === 2. RESIDÊNCIAS DE ENTREGA (8 CASAS ESPALHADAS POR LA ALBUERA) ===
  {
    id: 'house-garcia',
    name: 'Casa Família García',
    subtitle: 'Entrega Residencial • Zona Leste',
    kind: 'house',
    reward: 50,
    approxX: 165,
    approxZ: 10,
    acceptedCargoIds: ['encomendas', 'cartas', 'eletrodomesticos', 'vestuario'],
  },
  {
    id: 'house-lopez',
    name: 'Casa Família López',
    subtitle: 'Entrega Residencial • Bairro Sul',
    kind: 'house',
    reward: 50,
    approxX: 55,
    approxZ: 315,
    acceptedCargoIds: ['encomendas', 'cartas', 'eletrodomesticos', 'vestuario'],
  },
  {
    id: 'house-martinez',
    name: 'Casa Família Martínez',
    subtitle: 'Entrega Residencial • Centro Norte',
    kind: 'house',
    reward: 50,
    approxX: -45,
    approxZ: -115,
    acceptedCargoIds: ['encomendas', 'cartas', 'eletrodomesticos', 'vestuario'],
  },
  {
    id: 'house-fernandez',
    name: 'Casa Família Fernández',
    subtitle: 'Entrega Residencial • Bairro Oeste',
    kind: 'house',
    reward: 50,
    approxX: -145,
    approxZ: 115,
    acceptedCargoIds: ['encomendas', 'cartas', 'eletrodomesticos', 'vestuario'],
  },
  {
    id: 'house-sanchez',
    name: 'Casa Família Sánchez',
    subtitle: 'Entrega Residencial • Praça Central',
    kind: 'house',
    reward: 50,
    approxX: 35,
    approxZ: -65,
    acceptedCargoIds: ['encomendas', 'cartas', 'eletrodomesticos', 'vestuario'],
  },
  {
    id: 'house-torres',
    name: 'Casa Família Torres',
    subtitle: 'Entrega Residencial • Avenida Leste',
    kind: 'house',
    reward: 50,
    approxX: 145,
    approxZ: 95,
    acceptedCargoIds: ['encomendas', 'cartas', 'eletrodomesticos', 'vestuario'],
  },
  {
    id: 'house-navarro',
    name: 'Casa Família Navarro',
    subtitle: 'Entrega Residencial • Bairro Norte',
    kind: 'house',
    reward: 50,
    approxX: 25,
    approxZ: -155,
    acceptedCargoIds: ['encomendas', 'cartas', 'eletrodomesticos', 'vestuario'],
  },
  {
    id: 'house-morales',
    name: 'Casa Família Morales',
    subtitle: 'Entrega Residencial • Zona Sudoeste',
    kind: 'house',
    reward: 50,
    approxX: -75,
    approxZ: 245,
    acceptedCargoIds: ['encomendas', 'cartas', 'eletrodomesticos', 'vestuario'],
  },

  // === 3. 36 EMPRESAS ESPECIALIZADAS (18 SETORES × 2 EMPRESAS CADA) ===
  // 1) Correios / Encomendas & Cartas (2)
  {
    id: 'comp-encomendas-1',
    name: 'Correios Central',
    subtitle: 'Agência Postal & Encomendas',
    kind: 'company',
    sector: 'encomendas',
    accentHex: 0xf59e0b,
    reward: 65,
    approxX: -35,
    approxZ: -15,
    acceptedCargoIds: ['encomendas', 'cartas'],
  },
  {
    id: 'comp-encomendas-2',
    name: 'Ponto Expresso Sul',
    subtitle: 'Centro de Encomendas & Malotes',
    kind: 'company',
    sector: 'encomendas',
    accentHex: 0xf59e0b,
    reward: 65,
    approxX: 120,
    approxZ: 215,
    acceptedCargoIds: ['encomendas', 'cartas'],
  },

  // 2) Supermercados (2 — grandes com estacionamento e doca)
  {
    id: 'comp-super-1',
    name: 'Supermercado do Legit',
    subtitle: 'Hipermercado & Estacionamento • Norte',
    kind: 'company',
    sector: 'supermercado',
    accentHex: 0x10b981,
    reward: 80,
    approxX: 95,
    approxZ: -175,
    acceptedCargoIds: ['supermercado'],
  },
  {
    id: 'comp-super-2',
    name: 'Mercado Extremadura',
    subtitle: 'Supermercado Regional • Avenida Sul',
    kind: 'company',
    sector: 'supermercado',
    accentHex: 0x10b981,
    reward: 80,
    approxX: -125,
    approxZ: 235,
    acceptedCargoIds: ['supermercado'],
  },
  {
    id: 'comp-padaria-muzeka',
    name: 'Padaria do Muzeka',
    subtitle: 'Padaria Artesanal • Pães & Bolos',
    kind: 'company',
    sector: 'supermercado',
    accentHex: 0xd97706,
    reward: 95,
    approxX: -55,
    approxZ: 65,
    acceptedCargoIds: ['padaria'],
  },

  // 3) Eletrodomésticos (2)
  {
    id: 'comp-eletro-1',
    name: 'EletroHogar Badajoz',
    subtitle: 'Loja de Eletrodomésticos',
    kind: 'company',
    sector: 'eletrodomesticos',
    accentHex: 0x3b82f6,
    reward: 85,
    approxX: -125,
    approxZ: -65,
    acceptedCargoIds: ['eletrodomesticos'],
  },
  {
    id: 'comp-eletro-2',
    name: 'TecnoCasa Ibérica',
    subtitle: 'Centro de Eletrodomésticos',
    kind: 'company',
    sector: 'eletrodomesticos',
    accentHex: 0x3b82f6,
    reward: 85,
    approxX: 110,
    approxZ: 125,
    acceptedCargoIds: ['eletrodomesticos'],
  },

  // 4) Material de Escritório (2)
  {
    id: 'comp-escritorio-1',
    name: 'Papelaria Real',
    subtitle: 'Suprimentos de Escritório',
    kind: 'company',
    sector: 'escritorio',
    accentHex: 0x6366f1,
    reward: 80,
    approxX: 80,
    approxZ: -35,
    acceptedCargoIds: ['escritorio', 'cartas'],
  },
  {
    id: 'comp-escritorio-2',
    name: 'Office Center Plaza',
    subtitle: 'Distribuidora de Papelaria',
    kind: 'company',
    sector: 'escritorio',
    accentHex: 0x6366f1,
    reward: 80,
    approxX: -15,
    approxZ: 195,
    acceptedCargoIds: ['escritorio', 'cartas'],
  },

  // 5) Vestuário & Calçados (2)
  {
    id: 'comp-vestuario-1',
    name: 'Modas La Albuera',
    subtitle: 'Boutique & Calçados',
    kind: 'company',
    sector: 'vestuario',
    accentHex: 0xec4899,
    reward: 75,
    approxX: 15,
    approxZ: 75,
    acceptedCargoIds: ['vestuario'],
  },
  {
    id: 'comp-vestuario-2',
    name: 'Galeria Têxtil Sul',
    subtitle: 'Atacado de Roupas & Calçados',
    kind: 'company',
    sector: 'vestuario',
    accentHex: 0xec4899,
    reward: 75,
    approxX: -115,
    approxZ: 45,
    acceptedCargoIds: ['vestuario'],
  },

  // 6) Ferramentas & Peças (2)
  {
    id: 'comp-ferramentas-1',
    name: 'Ferragens Guadalupe',
    subtitle: 'Ferramentas & Peças Técnicas',
    kind: 'company',
    sector: 'ferramentas',
    accentHex: 0xf97316,
    reward: 85,
    approxX: -175,
    approxZ: -125,
    acceptedCargoIds: ['ferramentas', 'materiais_obra'],
  },
  {
    id: 'comp-ferramentas-2',
    name: 'AutoPeças Extremadura',
    subtitle: 'Peças & Equipamentos',
    kind: 'company',
    sector: 'ferramentas',
    accentHex: 0xf97316,
    reward: 85,
    approxX: 185,
    approxZ: 245,
    acceptedCargoIds: ['ferramentas', 'materiais_obra'],
  },

  // 7) Laticínios (2)
  {
    id: 'comp-laticinios-1',
    name: 'Queijaria Extremadura',
    subtitle: 'Entreposto de Laticínios',
    kind: 'company',
    sector: 'laticinios',
    accentHex: 0x38bdf8,
    reward: 115,
    approxX: -65,
    approxZ: -175,
    acceptedCargoIds: ['laticinios'],
  },
  {
    id: 'comp-laticinios-2',
    name: 'Laticínios Del Valle',
    subtitle: 'Câmara Fria de Laticínios',
    kind: 'company',
    sector: 'laticinios',
    accentHex: 0x38bdf8,
    reward: 115,
    approxX: 225,
    approxZ: 75,
    acceptedCargoIds: ['laticinios'],
  },

  // 8) Frutas Frescas (2)
  {
    id: 'comp-frutas-1',
    name: 'Hortifruti Sol & Campo',
    subtitle: 'Distribuidora de Frutas Frescas',
    kind: 'company',
    sector: 'frutas',
    accentHex: 0x22c55e,
    reward: 120,
    approxX: 125,
    approxZ: -155,
    acceptedCargoIds: ['frutas'],
  },
  {
    id: 'comp-frutas-2',
    name: 'Frutaria Ribera',
    subtitle: 'Mercado de Frutas Refrigeradas',
    kind: 'company',
    sector: 'frutas',
    accentHex: 0x22c55e,
    reward: 120,
    approxX: -25,
    approxZ: 275,
    acceptedCargoIds: ['frutas'],
  },

  // 9) Carnes Resfriadas (2)
  {
    id: 'comp-carnes-1',
    name: 'Frigorífico Ibérico',
    subtitle: 'Câmara Fria de Carnes',
    kind: 'company',
    sector: 'carnes',
    accentHex: 0xef4444,
    reward: 135,
    approxX: -225,
    approxZ: -195,
    acceptedCargoIds: ['carnes'],
  },
  {
    id: 'comp-carnes-2',
    name: 'Açougue Central Badajoz',
    subtitle: 'Distribuidora de Carnes Resfriadas',
    kind: 'company',
    sector: 'carnes',
    accentHex: 0xef4444,
    reward: 135,
    approxX: 215,
    approxZ: -65,
    acceptedCargoIds: ['carnes'],
  },

  // 10) Fármacos Refrigerados (2)
  {
    id: 'comp-farmaco-1',
    name: 'Farmácia San Lucas',
    subtitle: 'Medicamentos Termolábeis',
    kind: 'company',
    sector: 'farmaceuticos',
    accentHex: 0x06b6d4,
    reward: 155,
    approxX: 55,
    approxZ: 15,
    acceptedCargoIds: ['farmaceuticos'],
  },
  {
    id: 'comp-farmaco-2',
    name: 'Clínica & Lab Albuera',
    subtitle: 'Centro de Fármacos Refrigerados',
    kind: 'company',
    sector: 'farmaceuticos',
    accentHex: 0x06b6d4,
    reward: 155,
    approxX: -95,
    approxZ: -115,
    acceptedCargoIds: ['farmaceuticos'],
  },

  // 11) Bebidas Geladas (2)
  {
    id: 'comp-bebidas-1',
    name: 'Bebidas Geladas Norte',
    subtitle: 'Depósito Refrigerado de Bebidas',
    kind: 'company',
    sector: 'bebidas_frias',
    accentHex: 0x0ea5e9,
    reward: 110,
    approxX: 45,
    approxZ: -215,
    acceptedCargoIds: ['bebidas_frias'],
  },
  {
    id: 'comp-bebidas-2',
    name: 'Distribuidora FríoSul',
    subtitle: 'Atacado de Bebidas Geladas',
    kind: 'company',
    sector: 'bebidas_frias',
    accentHex: 0x0ea5e9,
    reward: 110,
    approxX: 165,
    approxZ: 315,
    acceptedCargoIds: ['bebidas_frias'],
  },

  // 12) Pescados Congelados (2)
  {
    id: 'comp-pescados-1',
    name: 'Peixaria Atlântico',
    subtitle: 'Entreposto de Pescados Congelados',
    kind: 'company',
    sector: 'pescados',
    accentHex: 0x2563eb,
    reward: 145,
    approxX: 255,
    approxZ: -185,
    acceptedCargoIds: ['pescados'],
  },
  {
    id: 'comp-pescados-2',
    name: 'Mariscos & Congelados',
    subtitle: 'Câmara Fria de Pescados',
    kind: 'company',
    sector: 'pescados',
    accentHex: 0x2563eb,
    reward: 145,
    approxX: -145,
    approxZ: 295,
    acceptedCargoIds: ['pescados'],
  },

  // 13) Solventes Industriais (2)
  {
    id: 'comp-solventes-1',
    name: 'Química Badajoz Norte',
    subtitle: 'Planta de Solventes Industriais',
    kind: 'company',
    sector: 'solventes',
    accentHex: 0xdc2626,
    reward: 210,
    approxX: -285,
    approxZ: -295,
    acceptedCargoIds: ['solventes'],
  },
  {
    id: 'comp-solventes-2',
    name: 'Solventes Ibérica S.A.',
    subtitle: 'Terminal Químico • Saída Sul',
    kind: 'company',
    sector: 'solventes',
    accentHex: 0xdc2626,
    reward: 210,
    approxX: 315,
    approxZ: 385,
    acceptedCargoIds: ['solventes'],
  },

  // 14) Gás Liquefeito (2)
  {
    id: 'comp-gas-1',
    name: 'PetroGás Albuera',
    subtitle: 'Base de Gás Liquefeito (GLP)',
    kind: 'company',
    sector: 'gas_glp',
    accentHex: 0xea580c,
    reward: 205,
    approxX: -355,
    approxZ: -25,
    acceptedCargoIds: ['gas_glp'],
  },
  {
    id: 'comp-gas-2',
    name: 'Energia GLP Extremadura',
    subtitle: 'Depósito de Gás Liquefeito',
    kind: 'company',
    sector: 'gas_glp',
    accentHex: 0xea580c,
    reward: 205,
    approxX: 285,
    approxZ: 215,
    acceptedCargoIds: ['gas_glp'],
  },

  // 15) Óleos Lubrificantes (2)
  {
    id: 'comp-lubrificantes-1',
    name: 'LubriTech Oficina',
    subtitle: 'Centro de Óleos Lubrificantes',
    kind: 'company',
    sector: 'lubrificantes',
    accentHex: 0xd97706,
    reward: 195,
    approxX: -255,
    approxZ: -115,
    acceptedCargoIds: ['lubrificantes'],
  },
  {
    id: 'comp-lubrificantes-2',
    name: 'Posto & Lubrificantes N-432',
    subtitle: 'Estação Rodoviária de Lubrificantes',
    kind: 'company',
    sector: 'lubrificantes',
    accentHex: 0xd97706,
    reward: 195,
    approxX: 255,
    approxZ: 325,
    acceptedCargoIds: ['lubrificantes'],
  },

  // 16) Químicos de Tratamento (2)
  {
    id: 'comp-quimicos-1',
    name: 'Estação Água Limpa',
    subtitle: 'Tratamento & Reagentes Químicos',
    kind: 'company',
    sector: 'quimicos_agua',
    accentHex: 0x7c3aed,
    reward: 215,
    approxX: 335,
    approxZ: -255,
    acceptedCargoIds: ['quimicos_agua'],
  },
  {
    id: 'comp-quimicos-2',
    name: 'BioQuímica Ribera',
    subtitle: 'Planta de Químicos de Tratamento',
    kind: 'company',
    sector: 'quimicos_agua',
    accentHex: 0x7c3aed,
    reward: 215,
    approxX: 395,
    approxZ: 145,
    acceptedCargoIds: ['quimicos_agua'],
  },

  // 17) Terminais de Container — Logística & Portuário (2)
  {
    id: 'comp-container-log-1',
    name: 'Terminal Intermodal Oeste',
    subtitle: 'Containers Gerais, Portuários & Expressos',
    kind: 'company',
    sector: 'container_logistica',
    accentHex: 0x0284c7,
    reward: 310,
    approxX: -410,
    approxZ: -395,
    acceptedCargoIds: ['container_geral', 'container_portuario', 'container_expresso'],
  },
  {
    id: 'comp-container-log-2',
    name: 'Porto Seco Extremadura',
    subtitle: 'Hub Intermodal de Containers',
    kind: 'company',
    sector: 'container_logistica',
    accentHex: 0x0284c7,
    reward: 310,
    approxX: 435,
    approxZ: 435,
    acceptedCargoIds: ['container_geral', 'container_portuario', 'container_expresso'],
  },

  // 18) Terminais de Container — Industrial & Exportação (2)
  {
    id: 'comp-container-ind-1',
    name: 'Parque Industrial Norte',
    subtitle: 'Containers Industriais & Eletrônicos',
    kind: 'company',
    sector: 'container_industrial',
    accentHex: 0x4f46e5,
    reward: 325,
    approxX: 255,
    approxZ: -345,
    acceptedCargoIds: ['container_industrial', 'container_eletronicos', 'container_agricola'],
  },
  {
    id: 'comp-container-ind-2',
    name: 'Centro Exportação Sul',
    subtitle: 'Containers Industriais & Agro',
    kind: 'company',
    sector: 'container_industrial',
    accentHex: 0x4f46e5,
    reward: 325,
    approxX: 115,
    approxZ: 445,
    acceptedCargoIds: ['container_industrial', 'container_eletronicos', 'container_agricola'],
  },

  // === 4. 5 FAZENDAS RURAIS ÚNICAS (COM ESTRADINHA DE TERRA BATIDA) ===
  {
    id: 'farm-olivos',
    name: 'Fazenda Los Olivos',
    subtitle: 'Olivais & Lagar • Zona Rural Oeste',
    kind: 'farm',
    farmStyle: 'olivos',
    reward: 135,
    approxX: -610,
    approxZ: 95,
    acceptedCargoIds: ['azeitonas', 'diesel', 'fertilizante', 'ferramentas'],
  },
  {
    id: 'farm-san-isidro',
    name: 'Fazenda San Isidro',
    subtitle: 'Silos de Grãos • Zona Rural Nordeste',
    kind: 'farm',
    farmStyle: 'silos',
    reward: 145,
    approxX: 460,
    approxZ: -520,
    acceptedCargoIds: ['graos', 'racao', 'diesel', 'fertilizante'],
  },
  {
    id: 'farm-monte-alto',
    name: 'Fazenda Monte Alto',
    subtitle: 'Criação de Ovinos • Noroeste',
    kind: 'farm',
    farmStyle: 'ovinos',
    reward: 165,
    approxX: -540,
    approxZ: -560,
    acceptedCargoIds: ['carga_viva_ovinos', 'racao', 'diesel'],
  },
  {
    id: 'farm-ribera-verde',
    name: 'Fazenda Ribera Verde',
    subtitle: 'Serraria & Cortiça • Sudeste',
    kind: 'farm',
    farmStyle: 'madeira',
    reward: 150,
    approxX: 545,
    approxZ: 540,
    acceptedCargoIds: ['madeira', 'materiais_obra', 'fertilizante', 'container_agricola'],
  },
  {
    id: 'farm-cortijo-sur',
    name: 'Fazenda Cortijo del Sur',
    subtitle: 'Cortijo Agrícola & Pecuária • Sul',
    kind: 'farm',
    farmStyle: 'cortijo',
    reward: 155,
    approxX: 160,
    approxZ: 640,
    acceptedCargoIds: ['carga_viva_ovinos', 'graos', 'azeitonas', 'madeira'],
  },
  {
    id: 'farm-rubens',
    name: 'Fazenda do Rubens',
    subtitle: 'Grande Propriedade • Trigo, Farinha & Grãos (M10)',
    kind: 'farm',
    farmStyle: 'rubens',
    reward: 175,
    approxX: -150,
    approxZ: -1050,
    acceptedCargoIds: ['trigo_farinha', 'graos', 'racao', 'azeitonas'],
  },
  {
    id: 'farm-viveiro-sets',
    name: 'Viveiro Ribeira Verde dos SETS',
    subtitle: 'Estufas, Paisagismo & Mudas Frutíferas (P14)',
    kind: 'farm',
    farmStyle: 'viveiro_sets',
    reward: 185,
    approxX: 750,
    approxZ: 150,
    acceptedCargoIds: ['mudas_frutiferas', 'frutas', 'azeitonas'],
  },
];
