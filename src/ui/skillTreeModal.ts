import type { DomRefs } from '../dom';
import type { AppState } from '../state';
import {
  canVehicleCarry,
  CARGO_CATEGORIES,
  getVehicleSpecById,
  VEHICLE_IMPLEMENTS,
} from '../types/logistics';
import {
  areSkillPrerequisitesMet,
  BASE_DRIVER_XP_RATIO,
  canUpgradeSkill,
  CARGO_STAGES,
  computeSkillBonuses,
  getAvailableSkillPoints,
  getNodeLevel,
  getSkillNodeById,
  getSpentSkillPoints,
  getTotalSkillPointsEarned,
  SKILL_BRANCHES,
  SKILL_TREE_NODES,
  type SkillNodeSpec,
} from '../types/skills';
import { CARGO_META } from '../world/ContractConfig';
import type { WorldSystems } from '../world/mapLoader';
import type { CompanyProfile } from '../world/SaveManager';

export interface SkillTreeModalDeps {
  dom: DomRefs;
  state: AppState;
  world: WorldSystems;
  saveCompanyProfile: (profile: CompanyProfile) => void;
  refreshContractsAndLevelHud: () => void;
  refreshSkillPointsHud: () => void;
  syncBaseLoadCardVisibility: () => void;
  showLevelUpToast: (title: string, desc: string) => void;
}

export interface SkillTreeModalController {
  open: () => void;
  close: () => void;
  render: () => void;
}

export function createSkillTreeModal(deps: SkillTreeModalDeps): SkillTreeModalController {
  const { dom, state, world } = deps;
  let selectedNodeId = 'player_money_bonus';
  let justUnlockedNodeId: string | null = null;
  let treeZoom = 1.0;

  const btnZoomOut = document.getElementById('btn-skill-zoom-out') as HTMLButtonElement | null;
  const btnZoomIn = document.getElementById('btn-skill-zoom-in') as HTMLButtonElement | null;
  const zoomLabelEl = document.getElementById('skill-tree-zoom-label');

  const applyTreeZoom = (): void => {
    const wrap = dom.skillTreeCanvasEl?.querySelector<HTMLElement>('.sk-columns-wrap');
    if (wrap) {
      (wrap.style as unknown as { zoom: string }).zoom = String(treeZoom);
    }
    if (zoomLabelEl) {
      zoomLabelEl.textContent = `${Math.round(treeZoom * 100)}%`;
    }
  };

  btnZoomOut?.addEventListener('click', () => {
    treeZoom = Math.max(0.6, Math.round((treeZoom - 0.1) * 10) / 10);
    applyTreeZoom();
  });
  btnZoomIn?.addEventListener('click', () => {
    treeZoom = Math.min(1.15, Math.round((treeZoom + 0.1) * 10) / 10);
    applyTreeZoom();
  });

  const getCompanyLevel = (): number =>
    world.contractSystem?.getCompanyLevel() ?? state.activeProfile?.companyLevel ?? 1;

  const getSkillLevels = (): Record<string, number> => state.activeProfile?.skillLevels ?? {};

  const checkVehicleRequirementForSkill = (
    spec: SkillNodeSpec,
  ): { ok: boolean; reason?: string } => {
    if (spec.kind !== 'cargo_license' || spec.freeStarter || !spec.cargoId) {
      return { ok: true };
    }
    const meta = CARGO_META[spec.cargoId];
    if (!meta) return { ok: true };
    const ownedIds = state.activeProfile?.ownedVehicleIds ?? [];
    const hasCompatible = ownedIds.some((vid) =>
      canVehicleCarry(getVehicleSpecById(vid), meta.category),
    );
    if (hasCompatible) return { ok: true };
    const catInfo = CARGO_CATEGORIES[meta.category];
    const reqImp = catInfo.requiredImplements
      .map((id) => VEHICLE_IMPLEMENTS[id].label)
      .join(' ou ');
    return {
      ok: false,
      reason: `Requer possuir um veículo compatível (${reqImp}) na sua frota antes de liberar ${spec.title}.`,
    };
  };

  const evaluateUpgrade = (
    companyLevel: number,
    skillLevels: Record<string, number>,
    spec: SkillNodeSpec,
  ): { ok: boolean; reason?: string } => {
    const balanceEur = world.deliverySystem?.getMoney() ?? state.activeProfile?.money ?? 0;
    const base = canUpgradeSkill(companyLevel, skillLevels, spec.id, balanceEur);
    if (!base.ok) return base;
    return checkVehicleRequirementForSkill(spec);
  };

  const applySkillsToWorld = (): void => {
    const bonuses = computeSkillBonuses(getSkillLevels());
    world.contractSystem?.setSkillBonuses(bonuses);
    world.driverSystem.setSkillBonuses(bonuses);
    deps.refreshSkillPointsHud();
    deps.refreshContractsAndLevelHud();
  };

  const renderNodeButton = (
    spec: SkillNodeSpec,
    companyLevel: number,
    skillLevels: Record<string, number>,
  ): HTMLDivElement => {
    const lvl = getNodeLevel(skillLevels, spec.id);
    const reqMet = areSkillPrerequisitesMet(skillLevels, spec.id);
    const vehCheck = checkVehicleRequirementForSkill(spec);
    const canBuy = evaluateUpgrade(companyLevel, skillLevels, spec).ok;
    const isLocked =
      spec.kind === 'reserved' || (lvl === 0 && (!reqMet || !vehCheck.ok));

    const wrap = document.createElement('div');
    wrap.className = 'sk-medallion-wrap';
    if (lvl > 0 && spec.kind === 'cargo_license') wrap.classList.add('cargo-lit');
    if (isLocked) wrap.classList.add('is-locked');

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'sk-node';
    if (spec.id === selectedNodeId) btn.classList.add('selected');
    if (spec.id === justUnlockedNodeId) btn.classList.add('just-unlocked');

    if (spec.kind === 'reserved') {
      btn.classList.add('reserved');
    } else if (lvl > 0) {
      btn.classList.add(spec.kind === 'cargo_license' ? 'cargo-unlocked' : 'unlocked');
    } else if (canBuy) {
      btn.classList.add('available');
    } else if (!reqMet || !vehCheck.ok) {
      btn.classList.add('locked');
    }

    let levelText = 'Em breve';
    if (spec.kind === 'stat') {
      if (spec.id === 'staff_dispatcher') {
        levelText =
          lvl >= 1
            ? 'Ativo ✓'
            : spec.minCompanyLevel && companyLevel < spec.minCompanyLevel
              ? `🔒 Nv. ${spec.minCompanyLevel}`
              : `€ ${(spec.costEur ?? 5000).toLocaleString('pt-BR')}`;
      } else {
        const bonusPct = (lvl * (spec.pctPerLevel ?? 0.5)).toFixed(1).replace('.', ',');
        levelText = `Nv. ${lvl}/${spec.maxLevel} (+${bonusPct}%)`;
      }
    } else if (spec.kind === 'driver_license') {
      levelText = spec.freeStarter
        ? 'Inicial ✓'
        : lvl >= 1
          ? 'Habilitado ✓'
          : reqMet
            ? `€ ${(spec.costEur ?? 0).toLocaleString('pt-BR')}`
            : 'Bloqueada';
    } else if (spec.kind === 'cargo_license') {
      levelText = spec.freeStarter
        ? 'Inicial ✓'
        : lvl >= 1
          ? 'Liberada ✓'
          : !vehCheck.ok
            ? '🔒 Sem veículo'
            : reqMet
              ? '1 pt'
              : 'Bloqueada';
    }

    btn.innerHTML = `
      <span class="sk-node-icon">${spec.icon}</span>
      ${isLocked ? '<span class="sk-node-lock-badge">🔒</span>' : ''}
    `;

    btn.addEventListener('click', () => {
      selectedNodeId = spec.id;
      justUnlockedNodeId = null;
      render();
    });

    const titleEl = document.createElement('span');
    titleEl.className = 'sk-node-title';
    titleEl.textContent = spec.title;

    const lvlEl = document.createElement('span');
    lvlEl.className = 'sk-node-level';
    lvlEl.textContent = levelText;

    wrap.append(btn, titleEl, lvlEl);
    return wrap;
  };

  const renderInspector = (
    companyLevel: number,
    skillLevels: Record<string, number>,
  ): void => {
    if (!dom.skillTreeInspectorEl) return;
    const spec = getSkillNodeById(selectedNodeId) ?? SKILL_TREE_NODES[0];
    const lvl = getNodeLevel(skillLevels, spec.id);
    const check = evaluateUpgrade(companyLevel, skillLevels, spec);
    const bonuses = computeSkillBonuses(skillLevels);
    const spent = getSpentSkillPoints(skillLevels);

    let levelBadge = 'Espaço reservado';
    let currentEffect = '—';
    let nextEffect = 'Em breve';
    let buttonLabel = 'Em breve';

    if (spec.kind === 'stat') {
      if (spec.id === 'staff_dispatcher') {
        levelBadge = lvl >= 1 ? 'Ativo ✓' : `Nv. ${spec.minCompanyLevel ?? 5}+ • € ${(spec.costEur ?? 5000).toLocaleString('pt-BR')}`;
        currentEffect = lvl >= 1 ? 'Despacho automático ativo' : 'Inativo';
        nextEffect = lvl >= 1 ? 'Ativo' : 'Aceita 1 carga p/ você e equipe';
        buttonLabel =
          lvl >= 1
            ? '✓ Contratado'
            : `📋 Contratar Despachante • € ${(spec.costEur ?? 5000).toLocaleString('pt-BR')}`;
      } else {
        const pct = spec.pctPerLevel ?? 0.5;
        const curPct = (lvl * pct).toFixed(1).replace('.', ',');
        const nxtPct = ((lvl + 1) * pct).toFixed(1).replace('.', ',');
        levelBadge = `Nível ${lvl} / ${spec.maxLevel}`;
        currentEffect = `+${curPct}%`;
        nextEffect = lvl >= spec.maxLevel ? 'Máximo atingido' : `+${nxtPct}%`;
        buttonLabel = lvl >= spec.maxLevel ? '✓ Nível Máximo' : '✨ Investir 1 Ponto (+0,5%)';
      }
    } else if (spec.kind === 'driver_license') {
      levelBadge = lvl >= 1 ? 'CNH Ativa ✓' : `€ ${(spec.costEur ?? 0).toLocaleString('pt-BR')}`;
      currentEffect = lvl >= 1 ? 'Habilitado para dirigir' : 'Não habilitado';
      nextEffect = lvl >= 1 ? 'Já conquistada' : 'Libera equipar esta categoria de veículo';
      buttonLabel = spec.freeStarter
        ? '✓ Habilitação Inicial'
        : lvl >= 1
          ? '✓ CNH Conquistada'
          : `🪪 Tirar CNH • € ${(spec.costEur ?? 0).toLocaleString('pt-BR')}`;
    } else if (spec.kind === 'cargo_license') {
      levelBadge = lvl >= 1 ? 'Licença Ativa ✓' : 'Licença Bloqueada';
      currentEffect = lvl >= 1 ? 'Contratos liberados' : 'Bloqueada';
      nextEffect = lvl >= 1 ? 'Já desbloqueada' : 'Libera novos contratos desta carga';
      buttonLabel = spec.freeStarter
        ? '✓ Liberada no Início'
        : lvl >= 1
          ? '✓ Carga Desbloqueada'
          : '🔓 Desbloquear Carga (1 Ponto)';
    }

    const reqText =
      spec.requires && spec.requires.length > 0
        ? spec.requires.map((id) => getSkillNodeById(id)?.title ?? id).join(', ')
        : 'Nenhum';

    dom.skillTreeInspectorEl.innerHTML = `
      <div class="sk-inspector-card">
        <div class="sk-inspector-head">
          <div class="sk-inspector-icon">${spec.icon}</div>
          <div>
            <h3 class="sk-inspector-title">${spec.title}</h3>
            <div class="sk-inspector-level">${levelBadge}</div>
          </div>
        </div>
        <p class="sk-inspector-desc">${spec.shortDesc}</p>
        <div class="sk-stat-rows">
          <div class="sk-stat-row"><span>Efeito atual</span><strong>${currentEffect}</strong></div>
          <div class="sk-stat-row"><span>Próximo nível</span><strong class="accent">${nextEffect}</strong></div>
          <div class="sk-stat-row"><span>Pré-requisito</span><strong>${reqText}</strong></div>
        </div>
        <button type="button" class="sk-upgrade-btn" id="btn-skill-invest" ${check.ok ? '' : 'disabled'}>
          ${buttonLabel}
        </button>
        ${!check.ok && check.reason ? `<p class="sk-inspector-desc" style="color:#fbbf24;font-size:11.5px;">${check.reason}</p>` : ''}
      </div>

      <div class="sk-summary-box">
        <h4>Resumo dos seus Bônus Ativos</h4>
        <div class="sk-stat-row"><span>💶 Dinheiro (Suas entregas)</span><strong class="accent">+${((bonuses.playerMoneyMult - 1) * 100).toFixed(1).replace('.', ',')}%</strong></div>
        <div class="sk-stat-row"><span>⭐ XP (Suas entregas)</span><strong class="accent">+${((bonuses.playerXpMult - 1) * 100).toFixed(1).replace('.', ',')}%</strong></div>
        <div class="sk-stat-row"><span>🏦 Dinheiro (Funcionários)</span><strong class="accent">+${((bonuses.driverMoneyMult - 1) * 100).toFixed(1).replace('.', ',')}%</strong></div>
        <div class="sk-stat-row"><span>📈 XP gerado por Funcionários</span><strong class="accent">${(bonuses.driverXpRatio * 100).toFixed(1).replace('.', ',')}% (base ${(BASE_DRIVER_XP_RATIO * 100).toFixed(0)}%)</strong></div>
        <div class="sk-stat-row"><span>🪪 Sua CNH</span><strong class="accent">${bonuses.playerLicense}</strong></div>
        <div class="sk-stat-row"><span>📦 Cargas Liberadas</span><strong class="accent">${bonuses.unlockedCargoIds.size} / 27</strong></div>
      </div>

      <button type="button" class="sk-reset-btn" id="btn-skill-reset" ${spent > 0 ? '' : 'disabled'}>
        ↺ Redistribuir Pontos (${spent} gastos)
      </button>
    `;

    dom.skillTreeInspectorEl.querySelector('#btn-skill-invest')?.addEventListener('click', () => {
      if (!state.activeProfile || !world.deliverySystem) return;
      const curSkills = { ...(state.activeProfile.skillLevels ?? {}) };
      const valid = evaluateUpgrade(getCompanyLevel(), curSkills, spec);
      if (!valid.ok) return;

      if (typeof spec.costEur === 'number' && spec.costEur > 0) {
        if (!world.deliverySystem.spendMoney(spec.costEur)) return;
      }

      curSkills[spec.id] = getNodeLevel(curSkills, spec.id) + 1;
      state.activeProfile = {
        ...state.activeProfile,
        money: world.deliverySystem.getMoney(),
        skillLevels: curSkills,
      };
      justUnlockedNodeId = spec.id;
      applySkillsToWorld();
      deps.saveCompanyProfile(state.activeProfile);

      if (spec.kind === 'cargo_license') {
        deps.showLevelUpToast(
          `Nova Carga Liberada: ${spec.icon} ${spec.title}!`,
          'Novos contratos dessa carga já podem aparecer na Central de Contratos.',
        );
      } else if (spec.kind === 'driver_license') {
        deps.showLevelUpToast(
          `Nova Habilitação: ${spec.icon} ${spec.title}!`,
          'Você já pode equipar e dirigir esta categoria de veículo na sua frota.',
        );
      }
      render();
    });

    dom.skillTreeInspectorEl.querySelector('#btn-skill-reset')?.addEventListener('click', () => {
      if (!state.activeProfile) return;
      // Preserve money-purchased unlocks (CNH & Company Staff) when resetting skill points!
      const keptMoneyUnlocks: Record<string, number> = {};
      for (const node of SKILL_TREE_NODES) {
        if (typeof node.costEur === 'number' && getNodeLevel(state.activeProfile.skillLevels ?? {}, node.id) >= 1) {
          keptMoneyUnlocks[node.id] = getNodeLevel(state.activeProfile.skillLevels ?? {}, node.id);
        }
      }
      state.activeProfile = {
        ...state.activeProfile,
        skillLevels: keptMoneyUnlocks,
      };
      justUnlockedNodeId = null;
      applySkillsToWorld();
      deps.saveCompanyProfile(state.activeProfile);
      render();
    });
  };

  const render = (): void => {
    if (!dom.skillTreeCanvasEl) return;
    const companyLevel = getCompanyLevel();
    const skillLevels = getSkillLevels();
    const earned = getTotalSkillPointsEarned(companyLevel);
    const avail = getAvailableSkillPoints(companyLevel, skillLevels);
    const bonuses = computeSkillBonuses(skillLevels);

    if (dom.skillTreePointsEl) {
      dom.skillTreePointsEl.textContent = `✨ ${avail} ${avail === 1 ? 'ponto disponível' : 'pontos disponíveis'} (Total: ${earned})`;
    }
    if (dom.skillTreeLevelEl) {
      dom.skillTreeLevelEl.textContent = `⭐ Nv. ${companyLevel}`;
    }
    if (dom.skillTreeCargosEl) {
      dom.skillTreeCargosEl.textContent = `📦 Cargas: ${bonuses.unlockedCargoIds.size}/27`;
    }

    dom.skillTreeCanvasEl.innerHTML = '';

    const branchIcons: Record<string, string> = {
      finance: '💶',
      xp: '⭐',
      operations: '🪪',
      company_staff: '💼',
      cargo_mastery: '🏆',
      cargos: '📦',
    };

    const columnsWrap = document.createElement('div');
    columnsWrap.className = 'sk-columns-wrap';

    for (const branch of SKILL_BRANCHES) {
      const col = document.createElement('section');
      col.className = `sk-branch-col${branch.id === 'cargos' ? ' wide' : ''}`;

      const badge = document.createElement('div');
      badge.className = 'sk-pillar-badge';
      badge.style.borderColor = `${branch.accent}77`;
      badge.innerHTML = `
        <span class="sk-pillar-icon" style="border-color:${branch.accent}66;background:${branch.accent}22;">${branchIcons[branch.id] ?? '🚚'}</span>
        <div>
          <h3 class="sk-pillar-title">${branch.title}</h3>
          <p class="sk-pillar-sub">Linha ${branch.number}</p>
        </div>
      `;
      col.appendChild(badge);

      if (branch.id === 'cargos') {
        const starterNodes = SKILL_TREE_NODES.filter(
          (n) => n.branch === 'cargos' && n.stage === 'starter',
        );
        const startArrow = document.createElement('span');
        startArrow.className = 'sk-arrow-down lit';
        col.appendChild(startArrow);

        const starterRow = document.createElement('div');
        starterRow.className = 'sk-starter-pair';
        for (const sn of starterNodes) {
          starterRow.appendChild(renderNodeButton(sn, companyLevel, skillLevels));
        }
        col.appendChild(starterRow);

        const subColsWrap = document.createElement('div');
        subColsWrap.className = 'sk-cargo-subtrees';

        for (const stage of CARGO_STAGES.filter((s) => s.id !== 'starter')) {
          const stageNodes = SKILL_TREE_NODES.filter(
            (n) => n.branch === 'cargos' && n.stage === stage.id,
          );
          const subCol = document.createElement('div');
          subCol.className = 'sk-cargo-subcol';
          const shortTitle = stage.title.replace(/^\d+\.\s*/, '');
          subCol.innerHTML = `<div class="sk-cargo-subcol-title">${shortTitle}</div>`;
          stageNodes.forEach((node, idx) => {
            if (idx > 0) {
              const arrow = document.createElement('span');
              arrow.className = 'sk-arrow-down';
              if (getNodeLevel(skillLevels, stageNodes[idx - 1].id) >= 1) {
                arrow.classList.add('lit');
              }
              subCol.appendChild(arrow);
            }
            subCol.appendChild(renderNodeButton(node, companyLevel, skillLevels));
          });
          subColsWrap.appendChild(subCol);
        }

        col.appendChild(subColsWrap);
      } else {
        const branchNodes = SKILL_TREE_NODES.filter((n) => n.branch === branch.id);
        branchNodes.forEach((node, idx) => {
          const arrow = document.createElement('span');
          arrow.className = 'sk-arrow-down';
          if (idx === 0 || getNodeLevel(skillLevels, branchNodes[idx - 1].id) >= 1) {
            arrow.classList.add('lit');
          }
          col.appendChild(arrow);
          col.appendChild(renderNodeButton(node, companyLevel, skillLevels));
        });
      }

      columnsWrap.appendChild(col);
    }

    dom.skillTreeCanvasEl.appendChild(columnsWrap);
    applyTreeZoom();
    renderInspector(companyLevel, skillLevels);
  };

  const open = (): void => {
    if (!dom.skillTreeModalEl) return;
    justUnlockedNodeId = null;
    dom.skillTreeModalEl.classList.remove('hidden');
    render();
    deps.syncBaseLoadCardVisibility();
  };

  const close = (): void => {
    if (!dom.skillTreeModalEl) return;
    dom.skillTreeModalEl.classList.add('hidden');
    deps.syncBaseLoadCardVisibility();
  };

  dom.btnSkillTreeBack?.addEventListener('click', close);
  dom.btnCloseSkillTree?.addEventListener('click', close);
  dom.skillTreeModalEl?.addEventListener('click', (e) => {
    if (e.target === dom.skillTreeModalEl) close();
  });

  return { open, close, render };
}
