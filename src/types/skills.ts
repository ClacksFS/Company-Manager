import { CARGO_META } from '../world/ContractConfig';

export type SkillBranchId = 'finance' | 'xp' | 'operations' | 'cargos';

export type SkillCargoStageId =
  | 'starter'
  | 'commerce'
  | 'cold_chain'
  | 'farms'
  | 'industry';

export type SkillNodeKind = 'stat' | 'cargo_license' | 'reserved';

export interface SkillNodeSpec {
  id: string;
  branch: SkillBranchId;
  stage?: SkillCargoStageId;
  kind: SkillNodeKind;
  title: string;
  icon: string;
  shortDesc: string;
  effectLabel: string;
  maxLevel: number;
  /** True for starter cargo licenses that begin unlocked at 0 point cost */
  freeStarter?: boolean;
  /** Percentage bonus per level (e.g. 0.5 = +0.5% per point) */
  pctPerLevel?: number;
  /** Cargo ID in CARGO_META when kind === 'cargo_license' */
  cargoId?: string;
  /** Optional prerequisite node IDs (at least level 1 required) */
  requires?: string[];
}

export interface SkillBranchMeta {
  id: SkillBranchId;
  number: number;
  title: string;
  subtitle: string;
  accent: string;
}

export const SKILL_BRANCHES: SkillBranchMeta[] = [
  {
    id: 'finance',
    number: 1,
    title: 'Finanças & Faturamento',
    subtitle: 'Aumente o lucro em dinheiro das suas entregas e dos seus funcionários (+0,5% por ponto).',
    accent: '#f59e0b',
  },
  {
    id: 'xp',
    number: 2,
    title: 'Experiência & Evolução',
    subtitle: 'Ganhe mais XP nas suas rotas e no XP gerado pelas entregas da equipe (+0,5% por ponto).',
    accent: '#38bdf8',
  },
  {
    id: 'operations',
    number: 3,
    title: 'Operações & Frota (Base Futura)',
    subtitle: 'Espaço reservado na árvore para novas habilidades de frota e gestão adicionadas aos poucos.',
    accent: '#a855f7',
  },
  {
    id: 'cargos',
    number: 4,
    title: 'Licenças de Cargas (27 Tipos)',
    subtitle: 'Desbloqueie cada tipo de carga do jogo aos poucos: Casas → Comércio → Cadeia Fria → Fazendas → Indústria.',
    accent: '#10b981',
  },
];

export interface CargoStageMeta {
  id: SkillCargoStageId;
  title: string;
  subtitle: string;
}

export const CARGO_STAGES: CargoStageMeta[] = [
  { id: 'starter', title: '1. Casas & Correios (Início)', subtitle: 'Liberadas desde o início para começar a operar' },
  { id: 'commerce', title: '2. Comércio & Lojas', subtitle: 'Cargas secas urbanas para supermercados e lojas' },
  { id: 'cold_chain', title: '3. Cadeia Fria', subtitle: 'Cargas refrigeradas de maior valor' },
  { id: 'farms', title: '4. Fazendas & Campo', subtitle: 'Granel agrícola, obras e carga viva' },
  { id: 'industry', title: '5. Indústria, Perigosos & Containers', subtitle: 'Tanques perigosos e containers pesados' },
];

export const STARTER_UNLOCKED_CARGO_IDS = ['encomendas', 'cartas'] as const;

function makeCargoNode(
  cargoId: string,
  stage: SkillCargoStageId,
  requires: string[],
  freeStarter = false,
): SkillNodeSpec {
  const meta = CARGO_META[cargoId];
  const label = meta?.label ?? cargoId;
  const icon = meta?.icon ?? '📦';
  return {
    id: `cargo_${cargoId}`,
    branch: 'cargos',
    stage,
    kind: 'cargo_license',
    title: label,
    icon,
    shortDesc: freeStarter
      ? `Licença inicial já ativa para transportar ${label} em La Albuera.`
      : `Libera contratos de ${label} na Central de Contratos.`,
    effectLabel: freeStarter ? 'Liberada no início' : 'Desbloqueia esta carga (1 pt)',
    maxLevel: 1,
    freeStarter,
    cargoId,
    requires,
  };
}

export const SKILL_TREE_NODES: SkillNodeSpec[] = [
  // Branch 1 — Finance (+0.5% per point)
  {
    id: 'player_money_bonus',
    branch: 'finance',
    kind: 'stat',
    title: 'Margem de Lucro (Você)',
    icon: '💶',
    shortDesc: 'Aumenta o pagamento em dinheiro de todas as entregas concluídas por você.',
    effectLabel: '+0,5% dinheiro por ponto (suas entregas)',
    maxLevel: 20,
    pctPerLevel: 0.5,
  },
  {
    id: 'driver_money_bonus',
    branch: 'finance',
    kind: 'stat',
    title: 'Lucro da Equipe (Funcionários)',
    icon: '🏦',
    shortDesc: 'Aumenta o lucro líquido em dinheiro recebido a cada entrega feita pelos seus motoristas.',
    effectLabel: '+0,5% dinheiro por ponto (funcionários)',
    maxLevel: 20,
    pctPerLevel: 0.5,
    requires: ['player_money_bonus'],
  },
  {
    id: 'reserved_finance_1',
    branch: 'finance',
    kind: 'reserved',
    title: 'Talento Futuro',
    icon: '🔒',
    shortDesc: 'Espaço reservado na linha de Finanças para novas habilidades futuras.',
    effectLabel: 'Em breve',
    maxLevel: 1,
    requires: ['driver_money_bonus'],
  },

  // Branch 2 — XP (+0.5% per point)
  {
    id: 'player_xp_bonus',
    branch: 'xp',
    kind: 'stat',
    title: 'Experiência de Rota (Você)',
    icon: '⭐',
    shortDesc: 'Aumenta a quantidade de XP ganho em cada entrega concluída por você.',
    effectLabel: '+0,5% XP por ponto (suas entregas)',
    maxLevel: 20,
    pctPerLevel: 0.5,
  },
  {
    id: 'driver_xp_bonus',
    branch: 'xp',
    kind: 'stat',
    title: 'XP da Equipe (Funcionários)',
    icon: '📈',
    shortDesc:
      'Aumenta a parcela de XP que você ganha quando um funcionário conclui uma entrega (base: 15% do contrato).',
    effectLabel: '+0,5% XP do funcionário para você por ponto',
    maxLevel: 20,
    pctPerLevel: 0.5,
    requires: ['player_xp_bonus'],
  },
  {
    id: 'reserved_xp_1',
    branch: 'xp',
    kind: 'reserved',
    title: 'Talento Futuro',
    icon: '🔒',
    shortDesc: 'Espaço reservado na linha de Experiência para novas habilidades futuras.',
    effectLabel: 'Em breve',
    maxLevel: 1,
    requires: ['driver_xp_bonus'],
  },

  // Branch 3 — Operations (Empty base ready for future talents)
  {
    id: 'reserved_ops_1',
    branch: 'operations',
    kind: 'reserved',
    title: 'Espaço Reservado I',
    icon: '🧩',
    shortDesc: 'Base pronta para receber novas habilidades de operação, frota ou garagens.',
    effectLabel: 'Em breve',
    maxLevel: 1,
  },
  {
    id: 'reserved_ops_2',
    branch: 'operations',
    kind: 'reserved',
    title: 'Espaço Reservado II',
    icon: '🧩',
    shortDesc: 'Base pronta para expandir a árvore conforme novas mecânicas entrarem no jogo.',
    effectLabel: 'Em breve',
    maxLevel: 1,
    requires: ['reserved_ops_1'],
  },
  {
    id: 'reserved_ops_3',
    branch: 'operations',
    kind: 'reserved',
    title: 'Espaço Reservado III',
    icon: '🧩',
    shortDesc: 'Base pronta para habilidades avançadas de gestão logística.',
    effectLabel: 'Em breve',
    maxLevel: 1,
    requires: ['reserved_ops_2'],
  },

  // Branch 4 — Extensive Cargo Licenses (all 27 cargo types in the game!)
  // Stage 1: Starter (Houses & Post Office — free)
  makeCargoNode('encomendas', 'starter', [], true),
  makeCargoNode('cartas', 'starter', [], true),

  // Stage 2: Commerce & Shops (Dry Cargo)
  makeCargoNode('supermercado', 'commerce', ['cargo_encomendas']),
  makeCargoNode('escritorio', 'commerce', ['cargo_supermercado']),
  makeCargoNode('vestuario', 'commerce', ['cargo_escritorio']),
  makeCargoNode('eletrodomesticos', 'commerce', ['cargo_vestuario']),
  makeCargoNode('ferramentas', 'commerce', ['cargo_eletrodomesticos']),

  // Stage 3: Cold Chain (Refrigerated)
  makeCargoNode('bebidas_frias', 'cold_chain', ['cargo_supermercado']),
  makeCargoNode('laticinios', 'cold_chain', ['cargo_bebidas_frias']),
  makeCargoNode('frutas', 'cold_chain', ['cargo_laticinios']),
  makeCargoNode('carnes', 'cold_chain', ['cargo_frutas']),
  makeCargoNode('pescados', 'cold_chain', ['cargo_carnes']),
  makeCargoNode('farmaceuticos', 'cold_chain', ['cargo_pescados']),

  // Stage 4: Farms & Field (Bulk & Livestock)
  makeCargoNode('graos', 'farms', ['cargo_ferramentas']),
  makeCargoNode('azeitonas', 'farms', ['cargo_graos']),
  makeCargoNode('racao', 'farms', ['cargo_azeitonas']),
  makeCargoNode('madeira', 'farms', ['cargo_racao']),
  makeCargoNode('materiais_obra', 'farms', ['cargo_madeira']),
  makeCargoNode('carga_viva_ovinos', 'farms', ['cargo_materiais_obra']),

  // Stage 5: Industry, Hazmat & Containers
  makeCargoNode('lubrificantes', 'industry', ['cargo_materiais_obra']),
  makeCargoNode('quimicos_agua', 'industry', ['cargo_lubrificantes']),
  makeCargoNode('fertilizante', 'industry', ['cargo_quimicos_agua']),
  makeCargoNode('diesel', 'industry', ['cargo_fertilizante']),
  makeCargoNode('solventes', 'industry', ['cargo_diesel']),
  makeCargoNode('gas_glp', 'industry', ['cargo_solventes']),
  makeCargoNode('container_logistica', 'industry', ['cargo_gas_glp']),
  makeCargoNode('container_industrial', 'industry', ['cargo_container_logistica']),
];

const NODE_MAP = new Map<string, SkillNodeSpec>(SKILL_TREE_NODES.map((n) => [n.id, n]));

export function getSkillNodeById(id: string): SkillNodeSpec | undefined {
  return NODE_MAP.get(id);
}

/** 1 skill point earned per company level (Level 1 = 1 pt, Level 2 = 2 pts, ...) */
export function getTotalSkillPointsEarned(companyLevel: number): number {
  return Math.max(1, Math.floor(companyLevel));
}

export function getNodeLevel(skillLevels: Record<string, number>, nodeId: string): number {
  const spec = NODE_MAP.get(nodeId);
  if (!spec) return 0;
  if (spec.freeStarter) return 1;
  const raw = skillLevels[nodeId] ?? 0;
  return Math.max(0, Math.min(spec.maxLevel, Math.floor(raw)));
}

export function getSpentSkillPoints(skillLevels: Record<string, number>): number {
  let spent = 0;
  for (const spec of SKILL_TREE_NODES) {
    if (spec.freeStarter || spec.kind === 'reserved') continue;
    spent += getNodeLevel(skillLevels, spec.id);
  }
  return spent;
}

export function getAvailableSkillPoints(
  companyLevel: number,
  skillLevels: Record<string, number>,
): number {
  return Math.max(0, getTotalSkillPointsEarned(companyLevel) - getSpentSkillPoints(skillLevels));
}

export function areSkillPrerequisitesMet(
  skillLevels: Record<string, number>,
  nodeId: string,
): boolean {
  const spec = NODE_MAP.get(nodeId);
  if (!spec || !spec.requires || spec.requires.length === 0) return true;
  return spec.requires.every((reqId) => getNodeLevel(skillLevels, reqId) >= 1);
}

export function canUpgradeSkill(
  companyLevel: number,
  skillLevels: Record<string, number>,
  nodeId: string,
): { ok: boolean; reason?: string } {
  const spec = NODE_MAP.get(nodeId);
  if (!spec) return { ok: false, reason: 'Habilidade não encontrada.' };
  if (spec.kind === 'reserved') return { ok: false, reason: 'Espaço reservado para habilidades futuras.' };
  if (spec.freeStarter) return { ok: false, reason: 'Esta licença já vem liberada no início.' };

  const cur = getNodeLevel(skillLevels, nodeId);
  if (cur >= spec.maxLevel) return { ok: false, reason: 'Nível máximo atingido.' };

  if (!areSkillPrerequisitesMet(skillLevels, nodeId)) {
    const reqNames = (spec.requires ?? [])
      .map((id) => NODE_MAP.get(id)?.title ?? id)
      .join(', ');
    return { ok: false, reason: `Requer desbloquear primeiro: ${reqNames}.` };
  }

  const avail = getAvailableSkillPoints(companyLevel, skillLevels);
  if (avail < 1) {
    return { ok: false, reason: 'Sem pontos disponíveis. Suba o nível da empresa para ganhar +1 ponto!' };
  }

  return { ok: true };
}

export interface SkillBonusesSnapshot {
  /** Multiplier for player delivery money (e.g. 1.005 for Lv 1) */
  playerMoneyMult: number;
  /** Multiplier for player delivery XP (e.g. 1.005 for Lv 1) */
  playerXpMult: number;
  /** Multiplier for hired driver net money (e.g. 1.005 for Lv 1) */
  driverMoneyMult: number;
  /** Fraction of contract XP granted to the player when a hired driver completes a contract (base 0.15 + 0.005/lvl) */
  driverXpRatio: number;
  /** Extra percentage points from driver_xp_bonus (0.5 per level) */
  driverXpBonusPct: number;
  /** Set of unlocked cargo IDs */
  unlockedCargoIds: Set<string>;
}

/** Base fraction of contract XP granted to player when an employee finishes a full contract (small by design: 15%) */
export const BASE_DRIVER_XP_RATIO = 0.15;

export function computeSkillBonuses(skillLevels: Record<string, number>): SkillBonusesSnapshot {
  const playerMoneyLvl = getNodeLevel(skillLevels, 'player_money_bonus');
  const playerXpLvl = getNodeLevel(skillLevels, 'player_xp_bonus');
  const driverMoneyLvl = getNodeLevel(skillLevels, 'driver_money_bonus');
  const driverXpLvl = getNodeLevel(skillLevels, 'driver_xp_bonus');

  const unlockedCargoIds = new Set<string>(STARTER_UNLOCKED_CARGO_IDS);
  for (const spec of SKILL_TREE_NODES) {
    if (spec.kind === 'cargo_license' && spec.cargoId && getNodeLevel(skillLevels, spec.id) >= 1) {
      unlockedCargoIds.add(spec.cargoId);
    }
  }

  const driverXpBonusPct = driverXpLvl * 0.5;
  return {
    playerMoneyMult: 1 + (playerMoneyLvl * 0.5) / 100,
    playerXpMult: 1 + (playerXpLvl * 0.5) / 100,
    driverMoneyMult: 1 + (driverMoneyLvl * 0.5) / 100,
    driverXpRatio: BASE_DRIVER_XP_RATIO + driverXpBonusPct / 100,
    driverXpBonusPct,
    unlockedCargoIds,
  };
}
