import type { BaseHqLevel, CargoCategory } from '../types/logistics.ts';
import type { DeliveryLocation } from './DeliverySystem.ts';

export interface CargoMetaInfo {
  label: string;
  icon: string;
  category: CargoCategory;
  anim: 'parcel' | 'letter';
  basePay: number;
  baseXp: number;
}

export const CARGO_META: Record<string, CargoMetaInfo> = {
  encomendas: { label: 'Encomendas', icon: '📦', category: 'carga_seca', anim: 'parcel', basePay: 75, baseXp: 34 },
  cartas: { label: 'Cartas & Documentos', icon: '✉️', category: 'carga_seca', anim: 'letter', basePay: 64, baseXp: 30 },
  supermercado: { label: 'Supermercado', icon: '🛒', category: 'carga_seca', anim: 'parcel', basePay: 106, baseXp: 46 },
  padaria: { label: 'Padaria (Pães & Bolos)', icon: '🥖', category: 'carga_seca', anim: 'parcel', basePay: 118, baseXp: 54 },
  trigo_farinha: { label: 'Farinha & Trigo', icon: '🌾', category: 'carga_seca', anim: 'parcel', basePay: 168, baseXp: 70 },
  mudas_frutiferas: { label: 'Plantas & Mudas Frutíferas', icon: '🌱', category: 'carga_seca', anim: 'parcel', basePay: 178, baseXp: 76 },
  eletrodomesticos: { label: 'Eletrodomésticos', icon: '📺', category: 'carga_seca', anim: 'parcel', basePay: 101, baseXp: 44 },
  escritorio: { label: 'Material de Escritório', icon: '🗂️', category: 'carga_seca', anim: 'letter', basePay: 97, baseXp: 42 },
  vestuario: { label: 'Roupas & Calçados', icon: '👕', category: 'carga_seca', anim: 'parcel', basePay: 90, baseXp: 38 },
  ferramentas: { label: 'Ferramentas & Peças', icon: '🔧', category: 'carga_seca', anim: 'parcel', basePay: 94, baseXp: 44 },
  laticinios: { label: 'Laticínios', icon: '🧀', category: 'refrigerado', anim: 'parcel', basePay: 135, baseXp: 58 },
  frutas: { label: 'Frutas Frescas', icon: '🍇', category: 'refrigerado', anim: 'parcel', basePay: 140, baseXp: 60 },
  carnes: { label: 'Carnes Resfriadas', icon: '🥩', category: 'refrigerado', anim: 'parcel', basePay: 158, baseXp: 66 },
  farmaceuticos: { label: 'Fármacos Refrigerados', icon: '🧪', category: 'refrigerado', anim: 'letter', basePay: 175, baseXp: 72 },
  bebidas_frias: { label: 'Bebidas Geladas', icon: '🧊', category: 'refrigerado', anim: 'parcel', basePay: 130, baseXp: 55 },
  pescados: { label: 'Pescados Congelados', icon: '🐟', category: 'refrigerado', anim: 'parcel', basePay: 162, baseXp: 68 },
  graos: { label: 'Grãos a Granel', icon: '🌾', category: 'granel', anim: 'parcel', basePay: 188, baseXp: 74 },
  azeitonas: { label: 'Safra de Azeitonas', icon: '🫒', category: 'granel', anim: 'parcel', basePay: 178, baseXp: 70 },
  racao: { label: 'Ração e Insumos', icon: '🚜', category: 'granel', anim: 'parcel', basePay: 192, baseXp: 76 },
  carga_viva_ovinos: { label: 'Carga Viva (Ovinos)', icon: '🐑', category: 'carga_viva', anim: 'letter', basePay: 238, baseXp: 92 },
  madeira: { label: 'Madeira & Cortiça', icon: '🪵', category: 'granel', anim: 'parcel', basePay: 164, baseXp: 68 },
  materiais_obra: { label: 'Materiais de Obra', icon: '🧱', category: 'granel', anim: 'parcel', basePay: 170, baseXp: 70 },
  diesel: { label: 'Diesel Agrícola', icon: '⛽', category: 'perigosos', anim: 'letter', basePay: 205, baseXp: 84 },
  fertilizante: { label: 'Fertilizante Líquido', icon: '🧪', category: 'perigosos', anim: 'letter', basePay: 195, baseXp: 80 },
  solventes: { label: 'Solventes Industriais', icon: '☣️', category: 'perigosos', anim: 'letter', basePay: 215, baseXp: 88 },
  gas_glp: { label: 'Gás GLP', icon: '🔥', category: 'perigosos', anim: 'letter', basePay: 225, baseXp: 92 },
  lubrificantes: { label: 'Lubrificantes', icon: '🛢️', category: 'perigosos', anim: 'letter', basePay: 190, baseXp: 78 },
  quimicos_agua: { label: 'Químicos de Água', icon: '💧', category: 'perigosos', anim: 'letter', basePay: 200, baseXp: 82 },
  container_logistica: { label: 'Container Logístico', icon: '🚢', category: 'container', anim: 'letter', basePay: 290, baseXp: 115 },
  container_industrial: { label: 'Container Industrial', icon: '🏗️', category: 'container', anim: 'letter', basePay: 315, baseXp: 125 },
};

export interface SpecialCharacterMissionSeed {
  locationId: string;
  cargoId: string;
  minLevel: number;
  characterName: string;
  characterRole: string;
  characterAvatar: string;
  eventTitle: string;
  quote: string;
  extraLoads: number;
}

/**
 * Progressive city awareness schedule:
 * Level 1 starts humble with Houses + Correios Central, then every new level introduces more
 * companies & farms in La Albuera while infinite levels above 15 grant permanent payout/XP/warehouse perks!
 */
export const SPECIAL_CHARACTER_MISSIONS: SpecialCharacterMissionSeed[] = [
  {
    locationId: 'comp-encomendas-1',
    cargoId: 'cartas',
    minLevel: 1,
    characterName: 'Don Mateo',
    characterRole: 'Chefe dos Correios Central',
    characterAvatar: '👨‍✈️',
    eventTitle: 'Mutirão Postal da Prefeitura',
    quote: 'Preciso entregar estes malotes oficiais pelas casas hoje mesmo — pago bônus especial!',
    extraLoads: 2,
  },
  {
    locationId: 'comp-encomendas-1',
    cargoId: 'encomendas',
    minLevel: 1,
    characterName: 'Lucía Navarro',
    characterRole: 'Coordenadora de Encomendas',
    characterAvatar: '👩‍💼',
    eventTitle: 'Dia de Entregas Expressas',
    quote: 'Os moradores fizeram muitos pedidos hoje! Consegue distribuir essas caixas pelos bairros?',
    extraLoads: 2,
  },
  {
    locationId: 'comp-escritorio-1',
    cargoId: 'escritorio',
    minLevel: 2,
    characterName: 'Sr. Carlos',
    characterRole: 'Gerente da Papelaria Real',
    characterAvatar: '🧑‍🏫',
    eventTitle: 'Volta às Aulas em La Albuera',
    quote: 'Chegou a encomenda gigante de cadernos e papelaria — precisamos entregar rápido!',
    extraLoads: 2,
  },
  {
    locationId: 'comp-super-1',
    cargoId: 'supermercado',
    minLevel: 1,
    characterName: 'Legit',
    characterRole: 'Dono do Supermercado do Legit',
    characterAvatar: '🛒',
    eventTitle: 'Mega Reposição do Supermercado do Legit',
    quote: 'O movimento explodiu hoje! Preciso de reforço especial de mantimentos — pago bem mais!',
    extraLoads: 2,
  },
  {
    locationId: 'comp-padaria-muzeka',
    cargoId: 'padaria',
    minLevel: 1,
    characterName: 'Muzeka',
    characterRole: 'Dono da Padaria do Muzeka',
    characterAvatar: '🥖',
    eventTitle: 'Fornada Especial da Padaria do Muzeka',
    quote: 'Acabaram de sair pães e bolos fresquinhos! Preciso entregar nas casas da cidade agora!',
    extraLoads: 2,
  },
  {
    locationId: 'farm-rubens',
    cargoId: 'trigo_farinha',
    minLevel: 1,
    characterName: 'Rubens',
    characterRole: 'Dono da Fazenda do Rubens',
    characterAvatar: '🚜',
    eventTitle: 'Distribuição de Farinha & Trigo — Fazenda do Rubens',
    quote: 'A colheita de trigo foi excelente! Preciso distribuir farinha, trigo e produtos da fazenda pela cidade.',
    extraLoads: 3,
  },
  {
    locationId: 'farm-viveiro-sets',
    cargoId: 'mudas_frutiferas',
    minLevel: 1,
    characterName: 'SETS',
    characterRole: 'Dono do Viveiro Ribeira Verde dos SETS',
    characterAvatar: '🌿',
    eventTitle: 'Paisagismo & Mudas Frutíferas — Viveiro dos SETS',
    quote: 'Preparamos mudas frutíferas e plantas selecionadas nas estufas — prontas para entrega!',
    extraLoads: 3,
  },
  {
    locationId: 'comp-ferramentas-1',
    cargoId: 'ferramentas',
    minLevel: 6,
    characterName: 'Mestre Antonio',
    characterRole: 'Ferragens Guadalupe',
    characterAvatar: '👷',
    eventTitle: 'Reforma da Praça Central',
    quote: 'A obra na praça não pode parar! Leve essas ferramentas e garanta bônus extra.',
    extraLoads: 3,
  },
  {
    locationId: 'comp-laticinios-1',
    cargoId: 'laticinios',
    minLevel: 7,
    characterName: 'Chef Sofía',
    characterRole: 'Queijaria Extremadura',
    characterAvatar: '👩‍🍳',
    eventTitle: 'Festival Gastronômico Regional',
    quote: 'Nossos queijos artesanais são a estrela do festival — transporte refrigerado com prêmio extra!',
    extraLoads: 3,
  },
  {
    locationId: 'comp-farmaco-1',
    cargoId: 'farmaceuticos',
    minLevel: 9,
    characterName: 'Dra. Elena',
    characterRole: 'Farmácia San Lucas',
    characterAvatar: '👩‍⚕️',
    eventTitle: 'Campanha de Saúde Local',
    quote: 'Remessa prioritária de medicamentos termolábeis. Entrega pontual vale ouro!',
    extraLoads: 2,
  },
  {
    locationId: 'farm-olivos',
    cargoId: 'azeitonas',
    minLevel: 11,
    characterName: 'Sr. Javier',
    characterRole: 'Fazenda Los Olivos',
    characterAvatar: '👨‍🌾',
    eventTitle: 'Safra Premiada de Azeitonas',
    quote: 'A colheita deste ano bateu recorde! Precisamos escoar os lotes antes do entardecer.',
    extraLoads: 4,
  },
];

export function getUnlockLevelForLocation(loc: DeliveryLocation): number {
  if (
    loc.kind === 'house' ||
    loc.id === 'comp-encomendas-1' ||
    loc.id === 'comp-padaria-muzeka' ||
    loc.id === 'farm-rubens' ||
    loc.id === 'farm-viveiro-sets'
  ) {
    return 1;
  }
  if (loc.id === 'comp-encomendas-2' || loc.id === 'comp-escritorio-1') return 2;
  if (loc.id === 'comp-vestuario-1' || loc.id === 'comp-escritorio-2') return 3;
  if (loc.id === 'comp-eletro-1' || loc.id === 'comp-vestuario-2') return 4;
  if (loc.id === 'comp-super-1' || loc.id === 'comp-eletro-2') return 5;
  if (loc.id === 'comp-super-2' || loc.id === 'comp-ferramentas-1') return 6;
  if (loc.id === 'comp-ferramentas-2' || loc.id === 'comp-laticinios-1' || loc.id === 'comp-frutas-1') return 7;
  if (loc.id === 'comp-laticinios-2' || loc.id === 'comp-frutas-2' || loc.id === 'comp-bebidas-1') return 8;
  if (loc.id === 'comp-carnes-1' || loc.id === 'comp-carnes-2' || loc.id === 'comp-farmaceuticos-1') return 9;
  if (loc.id === 'comp-farmaceuticos-2' || loc.id === 'comp-bebidas-2' || loc.id === 'comp-pescados-1' || loc.id === 'comp-pescados-2') return 10;
  if (loc.id === 'farm-olivos' || loc.id === 'farm-silos') return 11;
  if (loc.kind === 'farm') return 12;
  if (loc.sector === 'solventes' || loc.sector === 'gas_glp') return 13;
  if (loc.sector === 'lubrificantes' || loc.sector === 'quimicos_agua') return 14;
  return 15; // Container terminals
}

export function getXpRequiredForLevel(level: number): number {
  const n = Math.max(1, Math.floor(level));
  // 30% easier leveling progression across all company levels
  return Math.max(40, Math.round((100 + (n - 1) * 55 + Math.pow(n - 1, 1.32) * 18) * 0.7));
}

export function getWarehouseCapacity(baseLevel: BaseHqLevel, companyLevel: number): number {
  const fromBase = 3 + baseLevel * 2; // Lv1 = 5, Lv2 = 7, ..., Lv9 = 21
  const fromCompany = Math.floor(Math.max(0, companyLevel - 1) / 3);
  return fromBase + fromCompany;
}
