import type { DomRefs } from '../dom';
import type { SceneContext } from '../scene';
import type { AppState } from '../state';
import type { CameraMode } from '../world/CameraController';
import {
  SPECIAL_ESTABLISHMENT_ITEMS,
  SPECIAL_UNLOCK_REQUIRED_COUNT,
} from '../world/ContractSystem';
import type { WorldSystems } from '../world/mapLoader';

export interface GameContactEntry {
  id: string;
  locationId: string;
  characterName: string;
  role: string;
  establishmentName: string;
  district: string;
  avatarUrl: string;
  fallbackIcon: string;
  description: string;
  perkLabel: string;
}

export const GAME_CONTACTS: GameContactEntry[] = [
  {
    id: 'contact-legit',
    locationId: 'comp-super-1',
    characterName: 'Legit',
    role: 'Dono do Supermercado do Legit',
    establishmentName: 'Supermercado do Legit',
    district: 'La Albuera • Comércio Central',
    avatarUrl: '/characters/legit.png',
    fallbackIcon: '🛒',
    description:
      'Parceiro comercial local que libera lotes raros presenciais para quem passa direto na loja. Se você estiver em uma entrega, a visita fica agendada automaticamente na sua fila de tarefas!',
    perkLabel:
      'Desbloqueia no Nível 3 • Especial 1 (3 min): +1 ⚡ Energético (2x • 45s) • Especial 2 (10 min): +3 ⚡ Energéticos',
  },
  {
    id: 'contact-muzeka',
    locationId: 'comp-padaria-muzeka',
    characterName: 'Muzeka',
    role: 'Dono da Padaria do Muzeka',
    establishmentName: 'Padaria do Muzeka',
    district: 'La Albuera • Padaria Artesanal',
    avatarUrl: '/characters/muzeka.png',
    fallbackIcon: '🥖',
    description:
      'Padaria artesanal com categoria exclusiva de cargas "Padaria" (pães e bolos frescos) entregues diretamente nas casas de La Albuera.',
    perkLabel:
      'Especial 1 (3 min): +1 🥖 Pão Modificado (2x • 60s) • Especial 2 (10 min): +3 🥖 Pães Modificados',
  },
  {
    id: 'contact-rubens',
    locationId: 'farm-rubens',
    characterName: 'Rubens',
    role: 'Dono da Fazenda do Rubens',
    establishmentName: 'Fazenda do Rubens',
    district: 'Setor M10 • Grande Propriedade Rural',
    avatarUrl: '/characters/rubens.png',
    fallbackIcon: '🚜',
    description:
      'A maior e mais desenvolvida fazenda da região (3 campos cultivados, tratores ativos, caixas d’água e lagos). Entrega farinha, trigo e produtos rurais para toda a cidade!',
    perkLabel:
      'Especial 1 (3 min): +1 🍓 Morango Mutante (5x • 30s) • Especial 2 (10 min): +3 🍓 Morangos Mutantes',
  },
  {
    id: 'contact-sets',
    locationId: 'farm-viveiro-sets',
    characterName: 'SETS',
    role: 'Dono do Viveiro Ribeira Verde dos SETS',
    establishmentName: 'Viveiro Ribeira Verde dos SETS',
    district: 'Setor P14 • Estufas & Paisagismo',
    avatarUrl: '/characters/sets.png',
    fallbackIcon: '🌿',
    description:
      'Viveiro botânico com estufas de vidro, árvores ornamentais e plantações de mudas frutíferas. Liberado para atender o projeto de paisagismo da Fazenda do Rubens!',
    perkLabel:
      'Especial 1 (3 min): +1 🌿 Estimulante (5x • 35s) • Especial 2 (10 min): +3 🌿 Estimulantes',
  },
];

export interface ContactsModalDeps {
  dom: DomRefs;
  state: AppState;
  sceneCtx: SceneContext;
  world: WorldSystems;
  syncBaseLoadCardVisibility: () => void;
  refreshScheduledTaskUi: () => void;
  showLevelUpToast: (title: string, desc: string) => void;
  setCameraMode: (mode: CameraMode) => void;
}

export interface ContactsModalController {
  render: () => void;
  open: () => void;
  close: () => void;
}

export function createContactsModal(deps: ContactsModalDeps): ContactsModalController {
  const { dom, state, sceneCtx, world } = deps;

  let selectedContactId = GAME_CONTACTS[0].id;

  const close = (): void => {
    dom.contactsModalEl?.classList.add('hidden');
    deps.syncBaseLoadCardVisibility();
  };

  const render = (): void => {
    if (!world.deliverySystem || !dom.contactsModalDetailEl) return;
    const scheduledId = world.deliverySystem.getScheduledVisitLocationId();
    const isRouteBusy = world.deliverySystem.isRouteInProgress();

    const companyLvl = world.contractSystem?.getCompanyLevel() ?? state.activeProfile?.companyLevel ?? 1;
    const reqCount = SPECIAL_UNLOCK_REQUIRED_COUNT;
    const legitCompleted = state.activeProfile?.legitSpecialCompleted ?? 0;
    const muzekaCompleted = state.activeProfile?.muzekaSpecialCompleted ?? 0;
    const rubensCompleted = state.activeProfile?.rubensSpecialCompleted ?? 0;

    const getUnlockInfo = (contact: GameContactEntry): { unlocked: boolean; progressText: string; lockReason: string } => {
      if (contact.id === 'contact-legit') {
        return {
          unlocked: companyLvl >= 3,
          progressText: `Nv.${companyLvl}/3`,
          lockReason: `Requer Nível 3 da empresa (atual: Nv. ${companyLvl})`,
        };
      }
      if (contact.id === 'contact-muzeka') {
        return {
          unlocked: legitCompleted >= reqCount,
          progressText: `${legitCompleted}/${reqCount}`,
          lockReason: `Complete ${reqCount} contratos especiais do Legit (${legitCompleted}/${reqCount})`,
        };
      }
      if (contact.id === 'contact-rubens') {
        return {
          unlocked: muzekaCompleted >= reqCount,
          progressText: `${muzekaCompleted}/${reqCount}`,
          lockReason: `Complete ${reqCount} contratos especiais da Padaria do Muzeka (${muzekaCompleted}/${reqCount})`,
        };
      }
      if (contact.id === 'contact-sets') {
        return {
          unlocked: rubensCompleted >= reqCount,
          progressText: `${rubensCompleted}/${reqCount}`,
          lockReason: `Complete ${reqCount} contratos especiais da Fazenda do Rubens (${rubensCompleted}/${reqCount})`,
        };
      }
      return { unlocked: true, progressText: 'Ativo', lockReason: '' };
    };

    if (dom.contactsCountStatEl) {
      const unlockedCount = GAME_CONTACTS.filter((c) => getUnlockInfo(c).unlocked).length;
      dom.contactsCountStatEl.textContent = `${unlockedCount}/${GAME_CONTACTS.length}`;
    }
    if (dom.contactsSchedStatEl) {
      dom.contactsSchedStatEl.textContent = scheduledId
        ? world.deliverySystem.getLocationNameById(scheduledId)
        : 'Livre';
    }

    // 1. Left Sidebar List
    if (dom.contactsModalListEl) {
      dom.contactsModalListEl.innerHTML = '';
      GAME_CONTACTS.forEach((contact, idx) => {
        const isSched = scheduledId === contact.locationId;
        const info = getUnlockInfo(contact);
        const row = document.createElement('button');
        row.type = 'button';
        row.className = `gm-list-row${contact.id === selectedContactId ? ' selected' : ''}`;
        row.innerHTML = `
          <span class="gm-list-num">${idx + 1}</span>
          <span class="gm-list-name">${info.unlocked ? '' : '🔒 '}${contact.characterName} • ${contact.establishmentName}</span>
          <span class="gm-list-tag">${!info.unlocked ? info.progressText : isSched ? '📅' : 'Ativo'}</span>
        `;
        row.addEventListener('click', () => {
          selectedContactId = contact.id;
          render();
        });
        dom.contactsModalListEl!.appendChild(row);
      });
    }

    // 2. Right Main Detail Panel
    dom.contactsModalDetailEl.innerHTML = '';
    const sel = GAME_CONTACTS.find((c) => c.id === selectedContactId) ?? GAME_CONTACTS[0];
    const isScheduled = scheduledId === sel.locationId;
    const selInfo = getUnlockInfo(sel);
    const selUnlocked = selInfo.unlocked;

    const infoCard = document.createElement('div');
    infoCard.className = 'gm-info-card';
    infoCard.innerHTML = `
      <div class="gm-info-card-head">${sel.characterName} — ${sel.establishmentName}</div>
      <div class="gm-info-card-body">
        <div class="gm-garage-thumb" style="width:148px;height:184px;flex-shrink:0;padding:6px 6px 0;background:radial-gradient(circle at 50% 28%, rgba(245,158,11,0.18), rgba(15,23,42,0.92));border:1.5px solid rgba(245,158,11,0.35);border-radius:12px;overflow:hidden;display:flex;align-items:flex-end;justify-content:center;">
          <img src="${sel.avatarUrl}" alt="${sel.characterName}" decoding="async" style="display:none;width:100%;height:100%;object-fit:contain;object-position:bottom center;image-rendering:auto;" onload="this.style.display='block';this.nextElementSibling.style.display='none'" onerror="this.style.display='none'" />
          <div style="display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;height:100%;">
            <span style="font-size:40px">${sel.fallbackIcon}</span>
            <span>${sel.characterName}</span>
          </div>
        </div>
        <div class="gm-info-meta">
          <span class="gm-status-pill${!selUnlocked || isScheduled ? ' for-sale' : ''}">${!selUnlocked ? `🔒 Bloqueado — ${selInfo.lockReason}` : isScheduled ? '📅 Visita Agendada após entrega atual' : '● Parceiro Disponível'}</span>
          <strong style="color:#f8fafc;font-size:14px">${sel.role}</strong>
          <span class="contract-meta">${sel.district}</span>
          <p class="contract-meta" style="margin:4px 0 0;line-height:1.45">${sel.description}</p>
        </div>
      </div>
    `;
    dom.contactsModalDetailEl.appendChild(infoCard);

    // Highlighted perk card (+ player's collected bonus item for this establishment)
    const itemSpec = SPECIAL_ESTABLISHMENT_ITEMS[sel.locationId];
    const ownedItemQty = itemSpec ? (state.activeProfile?.specialItems?.[itemSpec.itemId] ?? 0) : 0;
    const itemBadgeIcon = itemSpec?.imageUrl
      ? `<img src="${itemSpec.imageUrl}" alt="${itemSpec.itemLabel}" style="width:20px;height:20px;border-radius:50%;object-fit:cover;vertical-align:middle;margin-right:5px;" />`
      : `${itemSpec?.itemIcon ?? '🎁'} `;
    const itemSummaryHtml = itemSpec
      ? `<p style="margin-top:6px;color:#facc15;font-weight:700;display:flex;align-items:center;">🎁 Estoque: ${itemBadgeIcon}${ownedItemQty}× ${itemSpec.itemLabel} (${itemSpec.speedMult}x por ${itemSpec.durationSec}s)</p>`
      : '';
    const perkBox = document.createElement('div');
    perkBox.className = 'bm-next-upgrade-box';
    perkBox.innerHTML = `
      <div>
        <h3>✨ Benefício & Recompensa Extra</h3>
        <p>${sel.perkLabel}</p>
        ${itemSummaryHtml}
      </div>
    `;
    dom.contactsModalDetailEl.appendChild(perkBox);

    // Bottom Action Bar
    const actionsBar = document.createElement('div');
    actionsBar.className = 'gm-actions-bar';

    const btnVisit = document.createElement('button');
    btnVisit.type = 'button';
    btnVisit.className = `gm-action-btn${isScheduled || !selUnlocked ? '' : ' primary'}`;
    btnVisit.disabled = state.mustEquipFirstVehicle || !selUnlocked;
    btnVisit.textContent = !selUnlocked
      ? `🔒 ${selInfo.lockReason}`
      : isScheduled
        ? '✕ Cancelar Visita Agendada'
        : isRouteBusy
          ? `📅 Agendar Visita (após entrega atual)`
          : `🚗 Ir agora — ${sel.establishmentName}`;

    btnVisit.addEventListener('click', () => {
      if (!world.deliverySystem || state.mustEquipFirstVehicle) return;
      const outcome = world.deliverySystem.scheduleOrStartVisit(sel.locationId);
      deps.refreshScheduledTaskUi();
      if (outcome === 'started') {
        close();
        deps.setCameraMode('chase');
      } else if (outcome === 'scheduled') {
        render();
        deps.showLevelUpToast(
          `📅 Visita Agendada: ${sel.establishmentName}`,
          'Assim que concluir sua entrega atual, a van seguirá direto para lá!',
        );
      } else if (outcome === 'cancelled') {
        render();
        deps.showLevelUpToast(
          'Agendamento Cancelado',
          `A visita ao ${sel.establishmentName} foi removida da fila.`,
        );
      }
    });

    const btnLocate = document.createElement('button');
    btnLocate.type = 'button';
    btnLocate.className = 'gm-action-btn';
    btnLocate.textContent = '👁️ Ver Estabelecimento no Mapa 3D';
    btnLocate.addEventListener('click', () => {
      const loc = world.deliverySystem?.getLocations().find((l) => l.id === sel.locationId);
      if (!loc) return;
      close();
      deps.setCameraMode('overview');
      sceneCtx.cameraController.focusOnPoint(loc.buildingPos[0], loc.buildingPos[1], 95, 0.85);
    });

    actionsBar.append(btnVisit, btnLocate);
    dom.contactsModalDetailEl.appendChild(actionsBar);
  };

  const open = (): void => {
    if (state.inMainMenu) return;
    render();
    dom.contactsModalEl?.classList.remove('hidden');
    deps.syncBaseLoadCardVisibility();
  };

  dom.btnCloseContactsModal?.addEventListener('click', close);
  dom.btnContactsModalBack?.addEventListener('click', close);
  dom.contactsModalEl?.addEventListener('click', (e) => {
    if (e.target === dom.contactsModalEl) close();
  });

  return { render, open, close };
}
