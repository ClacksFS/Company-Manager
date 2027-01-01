import type { DomRefs } from '../dom';
import type { AppState, ContractsTab } from '../state';
import { CARGO_CATEGORIES } from '../types/logistics';
import { formatTimer, renderPriceTrendBadge } from '../utils/vehicleSilhouette';
import type { CameraMode } from '../world/CameraController';
import type { DeliveryLocation } from '../world/DeliverySystem';
import type { WorldSystems } from '../world/mapLoader';
import type { CompanyProfile } from '../world/SaveManager';
import type { TutorialManager } from '../world/TutorialManager';

export interface ContractsModalDeps {
  dom: DomRefs;
  state: AppState;
  world: WorldSystems;
  tutorial: TutorialManager;
  saveCompanyProfile: (profile: CompanyProfile) => void;
  refreshContractsAndLevelHud: () => void;
  refreshScheduledTaskUi: () => void;
  syncBaseLoadCardVisibility: () => void;
  showLevelUpToast: (title: string, desc: string) => void;
  setCameraMode: (mode: CameraMode) => void;
  openCargoLoadingModal: (preselectContractId?: string) => void;
}

export interface ContractsModalController {
  render: () => void;
  open: (tab?: ContractsTab) => void;
  close: () => void;
  handleVisitArrived: (visitedLoc: DeliveryLocation) => void;
  clearTimers: () => void;
}

export function createContractsModal(deps: ContractsModalDeps): ContractsModalController {
  const { dom, state, world, tutorial } = deps;

  let contractsAlertTimer: number | null = null;

  const clearTimers = (): void => {
    if (contractsAlertTimer !== null) {
      window.clearTimeout(contractsAlertTimer);
      contractsAlertTimer = null;
    }
  };

  const showContractsAlert = (msg: string): void => {
    dom.contractsAlertBoxEl.textContent = msg;
    dom.contractsAlertBoxEl.classList.remove('hidden');
    if (contractsAlertTimer !== null) window.clearTimeout(contractsAlertTimer);
    contractsAlertTimer = window.setTimeout(() => {
      dom.contractsAlertBoxEl.classList.add('hidden');
    }, 4200);
  };

  const close = (): void => {
    dom.contractsModalEl.classList.add('hidden');
    deps.syncBaseLoadCardVisibility();
  };

  const render = (): void => {
    if (!world.contractSystem || !world.deliverySystem) return;
    deps.refreshContractsAndLevelHud();
    if (dom.contractsBalanceEl) {
      dom.contractsBalanceEl.textContent = `€ ${world.deliverySystem.getMoney().toLocaleString('pt-BR')}`;
    }
    dom.contractsListEl.innerHTML = '';

    if (state.activeContractsTab === 'offers') {
      const offers = world.contractSystem.getOffers();
      if (offers.length === 0) {
        dom.contractsListEl.innerHTML =
          '<p class="contract-meta">Nenhuma oferta no momento. Novas empresas enviarão pedidos em instantes...</p>';
        return;
      }
      const activeVeh = world.deliverySystem.getActiveVehicle();
      for (const offer of offers) {
        const pct = Math.max(0, Math.min(100, (offer.acceptTimeLeftSec / offer.acceptDurationSec) * 100));
        const tripsEst = Math.ceil(offer.totalLoads / Math.max(1, activeVeh.slots));
        const perTripLoads = Math.min(offer.totalLoads, Math.max(1, activeVeh.slots));
        const perTripPay = perTripLoads * offer.rewardPerLoadEur;
        const tripText =
          tripsEst > 1
            ? `${offer.totalLoads} cargas (${tripsEst} viagens • € ${perTripPay.toLocaleString('pt-BR')}/viagem)`
            : `${offer.totalLoads} cargas (1 viagem)`;
        const sp = offer.specialMission;
        const row = document.createElement('div');
        row.className = `contract-row${sp ? ' special-mission' : ''}`;
        row.innerHTML = `
          <div class="contract-icon${sp ? ' special' : ''}">${sp ? sp.characterAvatar : offer.cargoIcon}</div>
          <div class="contract-info">
            ${sp ? `<div class="special-mission-banner">⭐ MISSÃO ESPECIAL • ${sp.characterName} (${sp.characterRole})</div>` : ''}
            <div class="contract-title-line">
              <strong>${sp ? sp.eventTitle : `${offer.locationName} — ${offer.cargoLabel}`}</strong>
              ${renderPriceTrendBadge(offer.priceDeltaPct)}
              <span class="contract-xp-badge">⚡ +${offer.baseXp} XP (+${offer.bonusXpPct}% no prazo)</span>
            </div>
            ${sp ? `<span class="special-mission-quote">“${sp.quote}”</span>` : ''}
            <span class="contract-meta"><b>${tripText}</b> • ${offer.weightKg} kg • Expira p/ aceitar em <b>${formatTimer(offer.acceptTimeLeftSec)}</b> • Prazo entrega: ${formatTimer(offer.deliveryDurationSec)}</span>
            <div class="contract-timer-bar"><div class="contract-timer-fill${pct < 30 ? ' urgent' : ''}" style="width:${pct.toFixed(0)}%"></div></div>
          </div>
          <div class="contract-actions">
            <span class="contract-pay">+€ ${offer.rewardEur.toLocaleString('pt-BR')}</span>
            <span class="contract-meta" style="font-size:10.5px;">${tripsEst > 1 ? `€ ${perTripPay.toLocaleString('pt-BR')}/viagem (${tripsEst}x)` : '1 viagem'}</span>
            <button type="button" class="contract-btn${sp ? ' special' : ''}">Aceitar</button>
          </div>
        `;
        row.querySelector('button')!.addEventListener('click', () => {
          const res = world.contractSystem!.acceptOffer(offer.id);
          if (!res.ok && res.error) showContractsAlert(res.error);
          else {
            if (state.activeProfile) deps.saveCompanyProfile(state.activeProfile);
            if (tutorial.isActive() && tutorial.getStep() === 'accept_first_contract') {
              close();
              tutorial.setStep('open_load_modal');
              return;
            }
          }
          render();
        });
        dom.contractsListEl.appendChild(row);
      }
      return;
    }

    if (state.activeContractsTab === 'warehouse') {
      const catStats = world.contractSystem.getWarehouseCategoryStats();
      const catBar = document.createElement('div');
      catBar.style.cssText =
        'display:flex;flex-wrap:wrap;gap:8px;margin-bottom:10px;padding:8px 10px;border-radius:10px;background:rgba(15,23,42,0.72);border:1px solid rgba(148,163,184,0.16);font-size:11.5px;color:#cbd5e1;';
      catBar.innerHTML = `<span style="color:#94a3b8;font-weight:700;">Setores do Armazém:</span>${catStats
        .map((s) => {
          const info = CARGO_CATEGORIES[s.category];
          const full = s.used >= s.capacity;
          return `<span style="padding:2px 8px;border-radius:999px;background:${full ? 'rgba(239,68,68,0.18)' : 'rgba(245,158,11,0.14)'};color:${full ? '#fca5a5' : '#fbbf24'};font-weight:700;">${info.icon} ${info.label}: ${s.used}/${s.capacity}</span>`;
        })
        .join('')}`;
      dom.contractsListEl.appendChild(catBar);

      const accepted = world.contractSystem.getAcceptedContracts();
      if (accepted.length === 0) {
        const emptyP = document.createElement('p');
        emptyP.className = 'contract-meta';
        emptyP.textContent =
          'Armazém da Sede vazio. Aceite contratos na aba "Ofertas" para poder carregar seu veículo.';
        dom.contractsListEl.appendChild(emptyP);
        return;
      }
      const inRoute = world.deliverySystem.isRouteInProgress();
      const activeVeh = world.deliverySystem.getActiveVehicle();
      for (const c of accepted) {
        const pct = Math.max(0, Math.min(100, (c.deliveryTimeLeftSec / c.deliveryDurationSec) * 100));
        const isTransit = c.status === 'in_transit';
        const tripsLeft = Math.ceil(c.remainingLoads / Math.max(1, activeVeh.slots));
        const perTripLoads = Math.min(c.remainingLoads, Math.max(1, activeVeh.slots));
        const perTripPay = perTripLoads * c.rewardPerLoadEur;
        const remainingTotalPay = c.remainingLoads * c.rewardPerLoadEur;
        const progressText =
          c.deliveredLoads > 0
            ? `Entregues: <b>${c.deliveredLoads}/${c.totalLoads}</b> • Faltam <b>${c.remainingLoads}</b> (${tripsLeft} ${tripsLeft === 1 ? 'viagem' : 'viagens'} • € ${perTripPay.toLocaleString('pt-BR')}/viagem)`
            : `<b>${c.remainingLoads}/${c.totalLoads} cargas</b> (${tripsLeft} ${tripsLeft === 1 ? 'viagem' : 'viagens'} com ${activeVeh.name} • € ${perTripPay.toLocaleString('pt-BR')}/viagem)`;
        const breachFineEur = world.contractSystem.calculateBreachPenaltyEur(c);
        const cancelTitle =
          breachFineEur > 0
            ? `Cancelar contrato (Multa 2x: -€ ${breachFineEur.toLocaleString('pt-BR')})`
            : 'Remover contrato do Armazém (Isento de multa)';
        const sp = c.specialMission;
        const row = document.createElement('div');
        row.className = `contract-row${isTransit ? ' in-transit' : ''}${sp ? ' special-mission' : ''}`;
        row.innerHTML = `
          <div class="contract-icon${sp ? ' special' : ''}">${sp ? sp.characterAvatar : c.cargoIcon}</div>
          <div class="contract-info">
            ${sp ? `<div class="special-mission-banner">⭐ MISSÃO ESPECIAL • ${sp.characterName}</div>` : ''}
            <div class="contract-title-line">
              <strong>${sp ? sp.eventTitle : `${c.locationName} — ${c.cargoLabel}`}</strong>
              ${renderPriceTrendBadge(c.priceDeltaPct)}
              <span class="contract-xp-badge">${isTransit ? `🚚 LEVANDO ${c.inTransitLoads} CARGAS` : c.deliveryTimeLeftSec > 0 ? `⚡ +${c.bonusXpPct}% XP ativo` : 'Sem bônus de tempo'}</span>
            </div>
            <span class="contract-meta">${progressText} • Prazo: <b>${formatTimer(c.deliveryTimeLeftSec)}</b></span>
            <div class="contract-timer-bar"><div class="contract-timer-fill${pct < 25 ? ' urgent' : ''}" style="width:${pct.toFixed(0)}%"></div></div>
          </div>
          <div class="contract-actions">
            <span class="contract-pay">+€ ${remainingTotalPay.toLocaleString('pt-BR')}</span>
            <span class="contract-meta" style="font-size:10.5px;">${tripsLeft > 1 ? `€ ${perTripPay.toLocaleString('pt-BR')}/viagem (${tripsLeft}x)` : '1 viagem'}</span>
            <div style="display:flex;gap:6px;align-items:center;">
              <button type="button" class="contract-btn launch" data-action="launch" ${isTransit || inRoute || state.mustEquipFirstVehicle ? 'disabled' : ''}>
                ${isTransit ? 'Em entrega' : inRoute ? 'Volte à Sede' : '📦 Carregar na Doca'}
              </button>
              ${!isTransit ? `<button type="button" class="contract-btn" data-action="cancel" title="${cancelTitle}" style="background:rgba(239,68,68,0.18);border-color:rgba(239,68,68,0.45);color:#fca5a5;">🗑️</button>` : ''}
            </div>
          </div>
        `;
        row.querySelector('[data-action="launch"]')?.addEventListener('click', () => {
          close();
          deps.openCargoLoadingModal(c.id);
        });
        row.querySelector('[data-action="cancel"]')?.addEventListener('click', () => {
          const res = world.contractSystem!.cancelAcceptedContract(c.id);
          if (!res.ok && res.error) {
            showContractsAlert(res.error);
          } else {
            if (res.penaltyEur && res.penaltyEur > 0 && world.deliverySystem) {
              world.deliverySystem.deductPenalty(res.penaltyEur);
              showContractsAlert(
                `⚠️ Multa por cancelar contrato: -€ ${res.penaltyEur.toLocaleString('pt-BR')} (${res.contractName ?? c.cargoLabel})!`,
              );
            }
            if (state.activeProfile && world.deliverySystem) {
              state.activeProfile = {
                ...state.activeProfile,
                money: world.deliverySystem.getMoney(),
                savedAt: new Date().toISOString(),
              };
              deps.saveCompanyProfile(state.activeProfile);
            }
          }
          render();
        });
        dom.contractsListEl.appendChild(row);
      }
    }
  };

  const open = (tab?: ContractsTab): void => {
    if (state.inMainMenu) return;
    if (tab) {
      state.activeContractsTab = tab;
      for (const t of dom.contractsTabs) {
        t.classList.toggle('active', t.dataset.contractsTab === tab);
      }
    }
    dom.contractsAlertBoxEl.classList.add('hidden');
    render();
    dom.contractsModalEl.classList.remove('hidden');
    deps.syncBaseLoadCardVisibility();
    if (tutorial.isActive() && tutorial.getStep() === 'open_contracts_first') {
      tutorial.setStep('accept_first_contract');
    }
  };

  const handleVisitArrived = (visitedLoc: DeliveryLocation): void => {
    if (!world.contractSystem || !dom.charDialogModalEl) return;
    const isMuzeka = visitedLoc.id === 'comp-padaria-muzeka';
    const isRubens = visitedLoc.id === 'farm-rubens';
    const isSets = visitedLoc.id === 'farm-viveiro-sets';
    const check = world.contractSystem.checkOnSiteRareContract(visitedLoc.id);
    state.pendingVisitOffer = check.available && check.offer ? check.offer : null;

    if (dom.charDialogNameEl) {
      dom.charDialogNameEl.textContent = isMuzeka
        ? 'Muzeka — Dono da Padaria do Muzeka'
        : isRubens
          ? 'Rubens — Dono da Fazenda do Rubens'
          : isSets
            ? 'SETS — Dono do Viveiro Ribeira Verde dos SETS'
            : 'Legit — Dono do Supermercado do Legit';
    }
    const avatarImg = dom.charDialogModalEl.querySelector<HTMLImageElement>('img');
    if (avatarImg) {
      avatarImg.src = isMuzeka
        ? '/characters/muzeka.png'
        : isRubens
          ? '/characters/rubens.png'
          : isSets
            ? '/characters/sets.png'
            : '/characters/legit.png';
    }

    if (check.available && check.offer) {
      if (dom.charDialogTextEl) {
        dom.charDialogTextEl.textContent = check.offer.specialMission?.quote
          ? `“${check.offer.specialMission.quote}”`
          : '“Separei um lote especial para quem vem direto aqui!”';
      }
      if (dom.charDialogOfferBoxEl) {
        const bonusItem = check.offer.specialMission?.bonusItemReward;
        const bonusItemHtml = bonusItem
          ? ` • <b style="color:#facc15;">🎁 +${bonusItem.quantity}× ${bonusItem.itemIcon} ${bonusItem.itemLabel}</b>`
          : '';
        dom.charDialogOfferBoxEl.innerHTML = `
          <strong>${check.offer.cargoIcon} ${check.offer.cargoLabel} • ${check.offer.totalLoads} cargas (${check.offer.weightKg} kg)</strong>
          <span>Pagamento: <b>+€ ${check.offer.rewardEur}</b> (${renderPriceTrendBadge(check.offer.priceDeltaPct)}) • ⚡ +${check.offer.baseXp} XP (+5% no prazo)${bonusItemHtml}</span>
        `;
        dom.charDialogOfferBoxEl.classList.remove('hidden');
      }
      dom.btnCharAccept?.classList.remove('hidden');
    } else {
      if (dom.charDialogTextEl) {
        const minsLeft = check.cooldownRemainingSec ? Math.ceil(check.cooldownRemainingSec / 60) : 10;
        if (isMuzeka) {
          dom.charDialogTextEl.textContent = `“A próxima fornada especial da Padaria do Muzeka sai em cerca de ${minsLeft} min. Volte logo mais!”`;
        } else if (isRubens) {
          dom.charDialogTextEl.textContent = `“O próximo carregamento especial da Fazenda do Rubens fica pronto em cerca de ${minsLeft} min. Passe aqui depois!”`;
        } else if (isSets) {
          dom.charDialogTextEl.textContent = `“As próximas mudas frutíferas das estufas do Viveiro dos SETS ficam prontas em cerca de ${minsLeft} min!”`;
        } else {
          dom.charDialogTextEl.textContent = check.cooldownRemainingSec
            ? `“Por enquanto não chegou nenhum lote novo aqui no Supermercado do Legit. Dê uma passada novamente daqui a pouco!”`
            : '“Hoje ainda não pintou nenhum contrato raro aqui no Supermercado do Legit. Vale a pena passar outra hora pra conferir!”';
        }
      }
      dom.charDialogOfferBoxEl?.classList.add('hidden');
      dom.btnCharAccept?.classList.add('hidden');
    }
    dom.deliveryCardEl.classList.add('hidden');
    dom.charDialogModalEl.classList.remove('hidden');
  };

  // Wire contract modal & Legit character visit events
  dom.btnCloseContracts.addEventListener('click', close);
  dom.btnContractsBack?.addEventListener('click', close);
  dom.contractsModalEl.addEventListener('click', (e) => {
    if (e.target === dom.contractsModalEl) close();
  });

  for (const tab of dom.contractsTabs) {
    tab.addEventListener('click', () => {
      state.activeContractsTab = (tab.dataset.contractsTab as ContractsTab) ?? 'offers';
      for (const t of dom.contractsTabs) {
        t.classList.toggle('active', t === tab);
      }
      render();
    });
  }

  dom.charDialogImgEl?.addEventListener('load', () => {
    dom.charDialogImgEl?.classList.remove('hidden');
    dom.charDialogFallbackEl?.classList.add('hidden');
  });
  dom.charDialogImgEl?.addEventListener('error', () => {
    dom.charDialogImgEl?.classList.add('hidden');
    dom.charDialogFallbackEl?.classList.remove('hidden');
  });

  const syncScheduledVisitUi = (scheduledLocId: string | null): void => {
    const subEl = dom.btnDockVisitLegit?.querySelector('small');
    if (subEl) {
      subEl.textContent =
        scheduledLocId === 'comp-super-1'
          ? '📅 Agendado p/ após entrega atual (clique p/ cancelar)'
          : 'Dirigir até lá (contrato raro)';
    }
    if (dom.btnVisitLegit) {
      dom.btnVisitLegit.textContent =
        scheduledLocId === 'comp-super-1'
          ? '📅 Visita Agendada (Cancelar)'
          : '🚗 Visitar Supermercado do Legit';
    }
    deps.refreshScheduledTaskUi();
  };

  world.deliverySystem?.setOnScheduledVisitChanged(syncScheduledVisitUi);

  const triggerLegitVisit = (): void => {
    if (!world.deliverySystem || state.mustEquipFirstVehicle) return;
    const outcome = world.deliverySystem.scheduleOrStartVisit('comp-super-1');
    if (outcome === 'started') {
      close();
      deps.setCameraMode('chase');
    } else if (outcome === 'scheduled') {
      close();
      deps.showLevelUpToast(
        '📅 Visita Agendada: Supermercado do Legit',
        'Assim que concluir sua entrega atual, a van seguirá direto para lá verificar novidades!',
      );
    } else if (outcome === 'cancelled') {
      deps.showLevelUpToast(
        'Agendamento Cancelado',
        'A visita ao Supermercado do Legit foi removida da fila.',
      );
    }
  };

  dom.btnVisitLegit?.addEventListener('click', triggerLegitVisit);
  dom.btnDockVisitLegit?.addEventListener('click', triggerLegitVisit);

  dom.btnCharAccept?.addEventListener('click', () => {
    if (!state.pendingVisitOffer || !world.contractSystem) return;
    const res = world.contractSystem.acceptDirectOffer(state.pendingVisitOffer);
    if (!res.ok && res.error) {
      if (dom.charDialogTextEl) dom.charDialogTextEl.textContent = `⚠️ ${res.error}`;
      return;
    }
    state.pendingVisitOffer = null;
    if (state.activeProfile) deps.saveCompanyProfile(state.activeProfile);
    deps.refreshContractsAndLevelHud();
    dom.charDialogModalEl?.classList.add('hidden');
    world.deliverySystem?.returnFromVisitToBase();
    deps.showLevelUpToast(
      'Contrato Raro Aceito!',
      'O lote do Supermercado do Legit foi enviado para o seu Armazém da Sede!',
    );
  });

  dom.btnCharReturn?.addEventListener('click', () => {
    state.pendingVisitOffer = null;
    dom.charDialogModalEl?.classList.add('hidden');
    world.deliverySystem?.returnFromVisitToBase();
  });

  return { render, open, close, handleVisitArrived, clearTimers };
}
