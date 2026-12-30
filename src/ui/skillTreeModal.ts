import type { DomRefs } from '../dom';
import type { AppState } from '../state';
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

  const getCompanyLevel = (): number =>
    world.contractSystem?.getCompanyLevel() ?? state.activeProfile?.companyLevel ?? 1;

  const getSkillLevels = (): Record<string, number> => state.activeProfile?.skillLevels ?? {};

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
  ): HTMLButtonElement => {
    const lvl = getNodeLevel(skillLevels, spec.id);
    const reqMet = areSkillPrerequisitesMet(skillLevels, spec.id);
    const canBuy = canUpgradeSkill(companyLevel, skillLevels, spec.id).ok;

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
    } else if (!reqMet) {
      btn.classList.add('locked');
    }

    let levelText = 'Em breve';
    if (spec.kind === 'stat') {
      const bonusPct = (lvl * (spec.pctPerLevel ?? 0.5)).toFixed(1).replace('.', ',');
      levelText = `Nv. ${lvl}/${spec.maxLevel} (+${bonusPct}%)`;
    } else if (spec.kind === 'cargo_license') {
      levelText = spec.freeStarter ? 'Inicial ✓' : lvl >= 1 ? 'Liberada ✓' : reqMet ? '1 pt' : 'Bloqueada';
    }

    btn.innerHTML = `
      <span class="sk-node-icon">${spec.icon}</span>
      <span class="sk-node-text">
        <span class="sk-node-title">${spec.title}</span>
        <span class="sk-node-level">${levelText}</span>
      </span>
    `;

    btn.addEventListener('click', () => {
      selectedNodeId = spec.id;
      justUnlockedNodeId = null;
      render();
    });
    return btn;
  };

  const renderInspector = (
    companyLevel: number,
    skillLevels: Record<string, number>,
  ): void => {
    if (!dom.skillTreeInspectorEl) return;
    const spec = getSkillNodeById(selectedNodeId) ?? SKILL_TREE_NODES[0];
    const lvl = getNodeLevel(skillLevels, spec.id);
    const check = canUpgradeSkill(companyLevel, skillLevels, spec.id);
    const bonuses = computeSkillBonuses(skillLevels);
    const spent = getSpentSkillPoints(skillLevels);

    let levelBadge = 'Espaço reservado';
    let currentEffect = '—';
    let nextEffect = 'Em breve';
    let buttonLabel = 'Em breve';

    if (spec.kind === 'stat') {
      const pct = spec.pctPerLevel ?? 0.5;
      const curPct = (lvl * pct).toFixed(1).replace('.', ',');
      const nxtPct = ((lvl + 1) * pct).toFixed(1).replace('.', ',');
      levelBadge = `Nível ${lvl} / ${spec.maxLevel}`;
      currentEffect = `+${curPct}%`;
      nextEffect = lvl >= spec.maxLevel ? 'Máximo atingido' : `+${nxtPct}%`;
      buttonLabel = lvl >= spec.maxLevel ? '✓ Nível Máximo' : '✨ Investir 1 Ponto (+0,5%)';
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
        <div class="sk-stat-row"><span>📦 Cargas Liberadas</span><strong class="accent">${bonuses.unlockedCargoIds.size} / 27</strong></div>
      </div>

      <button type="button" class="sk-reset-btn" id="btn-skill-reset" ${spent > 0 ? '' : 'disabled'}>
        ↺ Redistribuir Pontos (${spent} gastos)
      </button>
    `;

    dom.skillTreeInspectorEl.querySelector('#btn-skill-invest')?.addEventListener('click', () => {
      if (!state.activeProfile) return;
      const curSkills = { ...(state.activeProfile.skillLevels ?? {}) };
      const valid = canUpgradeSkill(getCompanyLevel(), curSkills, spec.id);
      if (!valid.ok) return;

      curSkills[spec.id] = getNodeLevel(curSkills, spec.id) + 1;
      state.activeProfile = {
        ...state.activeProfile,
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
      }
      render();
    });

    dom.skillTreeInspectorEl.querySelector('#btn-skill-reset')?.addEventListener('click', () => {
      if (!state.activeProfile) return;
      state.activeProfile = {
        ...state.activeProfile,
        skillLevels: {},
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

    for (const branch of SKILL_BRANCHES) {
      const section = document.createElement('section');
      section.className = 'sk-branch-section';

      const head = document.createElement('div');
      head.className = 'sk-branch-head';
      head.innerHTML = `
        <div class="sk-branch-head-left">
          <span class="sk-branch-num" style="border-color:${branch.accent}66;color:${branch.accent}">${branch.number}</span>
          <div>
            <h3 class="sk-branch-title">${branch.title}</h3>
            <p class="sk-branch-sub">${branch.subtitle}</p>
          </div>
        </div>
      `;
      section.appendChild(head);

      if (branch.id === 'cargos') {
        for (const stage of CARGO_STAGES) {
          const stageNodes = SKILL_TREE_NODES.filter(
            (n) => n.branch === 'cargos' && n.stage === stage.id,
          );
          const stageBox = document.createElement('div');
          stageBox.className = 'sk-cargo-stage';
          stageBox.innerHTML = `
            <div class="sk-cargo-stage-head">
              <span class="sk-cargo-stage-title">${stage.title}</span>
              <span class="sk-cargo-stage-sub">${stage.subtitle}</span>
            </div>
          `;
          const row = document.createElement('div');
          row.className = 'sk-node-row';
          stageNodes.forEach((node, idx) => {
            if (idx > 0) {
              const conn = document.createElement('span');
              conn.className = 'sk-connector';
              if (getNodeLevel(skillLevels, stageNodes[idx - 1].id) >= 1) {
                conn.classList.add('lit');
              }
              row.appendChild(conn);
            }
            row.appendChild(renderNodeButton(node, companyLevel, skillLevels));
          });
          stageBox.appendChild(row);
          section.appendChild(stageBox);
        }
      } else {
        const branchNodes = SKILL_TREE_NODES.filter((n) => n.branch === branch.id);
        const row = document.createElement('div');
        row.className = 'sk-node-row';
        branchNodes.forEach((node, idx) => {
          if (idx > 0) {
            const conn = document.createElement('span');
            conn.className = 'sk-connector';
            if (getNodeLevel(skillLevels, branchNodes[idx - 1].id) >= 1) {
              conn.classList.add('lit');
            }
            row.appendChild(conn);
          }
          row.appendChild(renderNodeButton(node, companyLevel, skillLevels));
        });
        section.appendChild(row);
      }

      dom.skillTreeCanvasEl.appendChild(section);
    }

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
