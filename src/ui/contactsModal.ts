import type { DomRefs } from '../dom';
import type { SceneContext } from '../scene';
import type { AppState } from '../state';
import type { CameraMode } from '../world/CameraController';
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
    perkLabel: 'Contratos raros presenciais (+12% a +22% sobre o frete normal)',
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

    if (dom.contactsCountStatEl) {
      dom.contactsCountStatEl.textContent = String(GAME_CONTACTS.length);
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
        const row = document.createElement('button');
        row.type = 'button';
        row.className = `gm-list-row${contact.id === selectedContactId ? ' selected' : ''}`;
        row.innerHTML = `
          <span class="gm-list-num">${idx + 1}</span>
          <span class="gm-list-name">${contact.characterName} • ${contact.establishmentName}</span>
          <span class="gm-list-tag">${isSched ? '📅' : 'Ativo'}</span>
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

    const infoCard = document.createElement('div');
    infoCard.className = 'gm-info-card';
    infoCard.innerHTML = `
      <div class="gm-info-card-head">${sel.characterName} — ${sel.establishmentName}</div>
      <div class="gm-info-card-body">
        <div class="gm-garage-thumb" style="width:160px;height:132px">
          <img src="${sel.avatarUrl}" alt="${sel.characterName}" style="display:none;width:100%;height:100%;object-fit:cover;border-radius:8px" onload="this.style.display='block';this.nextElementSibling.style.display='none'" onerror="this.style.display='none'" />
          <div style="display:flex;flex-direction:column;align-items:center;gap:6px">
            <span style="font-size:40px">${sel.fallbackIcon}</span>
            <span>${sel.characterName}</span>
          </div>
        </div>
        <div class="gm-info-meta">
          <span class="gm-status-pill${isScheduled ? ' for-sale' : ''}">${isScheduled ? '📅 Visita Agendada após entrega atual' : '● Parceiro Disponível'}</span>
          <strong style="color:#f8fafc;font-size:14px">${sel.role}</strong>
          <span class="contract-meta">${sel.district}</span>
          <p class="contract-meta" style="margin:4px 0 0;line-height:1.45">${sel.description}</p>
        </div>
      </div>
    `;
    dom.contactsModalDetailEl.appendChild(infoCard);

    // Highlighted perk card
    const perkBox = document.createElement('div');
    perkBox.className = 'bm-next-upgrade-box';
    perkBox.innerHTML = `
      <div>
        <h3>✨ Benefício do Contato</h3>
        <p>${sel.perkLabel}</p>
      </div>
    `;
    dom.contactsModalDetailEl.appendChild(perkBox);

    // Bottom Action Bar
    const actionsBar = document.createElement('div');
    actionsBar.className = 'gm-actions-bar';

    const btnVisit = document.createElement('button');
    btnVisit.type = 'button';
    btnVisit.className = `gm-action-btn${isScheduled ? '' : ' primary'}`;
    btnVisit.disabled = state.mustEquipFirstVehicle;
    btnVisit.textContent = isScheduled
      ? '✕ Cancelar Visita Agendada'
      : isRouteBusy
        ? `📅 Agendar Visita (após entrega atual)`
        : `🚗 Ir agora ao ${sel.establishmentName}`;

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
