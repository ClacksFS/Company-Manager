export type TutorialStepId =
  | 'create_company'
  | 'buy_vehicle'
  | 'equip_vehicle'
  | 'tour_hud_top'
  | 'tour_contracts_tab'
  | 'tour_company_tab'
  | 'tour_skill_tree'
  | 'tour_dealer_tab'
  | 'open_contracts_first'
  | 'accept_first_contract'
  | 'open_load_modal'
  | 'select_cargo'
  | 'start_route'
  | 'deliver_first'
  | 'completed';

interface TutorialStepConfig {
  badge: string;
  title: string;
  message: string;
  targetSelector: string | null;
  nextButtonLabel?: string;
  nextStepOnButton?: TutorialStepId;
  showFinishButton?: boolean;
}

const TUTORIAL_STEPS: Record<TutorialStepId, TutorialStepConfig> = {
  create_company: {
    badge: 'MENTOR • 1/12',
    title: 'Crie sua Transportadora',
    message:
      'Bem-vindo a La Albuera! Escolha o nome da sua empresa, a cor da sua frota e clique em "Começar em La Albuera".',
    targetSelector: '#btn-start-company',
  },
  buy_vehicle: {
    badge: 'MENTOR • 2/12',
    title: 'Compre sua Primeira Van',
    message:
      'Você começa com € 1.500 de capital. Clique em "Comprar" na primeira van (Stribo 210) para iniciar sua frota.',
    targetSelector: 'button[data-vehicle-id="starter-furgao-seco"]',
  },
  equip_vehicle: {
    badge: 'MENTOR • 3/12',
    title: 'Equipe seu Veículo',
    message:
      'Boa compra! Agora clique em "Equipar veículo" para estacionar sua van na Vaga #01 da Sede e entrar no mapa.',
    targetSelector: 'button[data-vehicle-id="starter-furgao-seco"]',
  },
  tour_hud_top: {
    badge: 'MENTOR • 4/12',
    title: 'Painel Superior & Minhas Tarefas',
    message:
      'No topo ficam seu saldo em €, entregas concluídas, Nível infinito e barra de XP (cada nível dá +1 ponto de habilidade e libera novos clientes). À direita, o painel "Minhas Tarefas" mostra o que você está fazendo e visitas agendadas.',
    targetSelector: '#hud-level-box',
    nextButtonLabel: 'Próximo: Contratos →',
    nextStepOnButton: 'tour_contracts_tab',
  },
  tour_contracts_tab: {
    badge: 'MENTOR • 5/12',
    title: 'Aba Contratos (Tecla T)',
    message:
      'Tudo começa nos Contratos! Aqui você vê as Ofertas das empresas com flutuação de preço (▲ alta / ▼ baixa) e prazo. Ao aceitar, o pedido vai para o Armazém da Sede pronto para você ou seus funcionários carregarem.',
    targetSelector: '#btn-open-contracts',
    nextButtonLabel: 'Próximo: Empresa →',
    nextStepOnButton: 'tour_company_tab',
  },
  tour_company_tab: {
    badge: 'MENTOR • 6/12',
    title: 'Aba Empresa: Frota, Mapa e Motoristas',
    message:
      'Passe o mouse em "Empresa" para abrir seu painel de gestão: contrate Motoristas autônomos, compre e evolua Garagens, acompanhe todos no Mapa da Frota (M), evolua a Sede, troque veículos em Minha Frota e agende visitas em Contatos (como o Supermercado do Legit).',
    targetSelector: '#btn-dock-company',
    nextButtonLabel: 'Próximo: Habilidades →',
    nextStepOnButton: 'tour_skill_tree',
  },
  tour_skill_tree: {
    badge: 'MENTOR • 7/12',
    title: 'Árvore de Habilidades (Tecla H)',
    message:
      'Dentro de "Empresa → Habilidades" (ou tecla H) você investe 1 ponto por nível: ganhe +0,5% de dinheiro e XP (seu e dos funcionários) e desbloqueie aos poucos todos os 27 tipos de carga — de Casas até Cadeia Fria, Fazendas e Containers!',
    targetSelector: '#btn-dock-company',
    nextButtonLabel: 'Próximo: Loja & Menu →',
    nextStepOnButton: 'tour_dealer_tab',
  },
  tour_dealer_tab: {
    badge: 'MENTOR • 8/12',
    title: 'Concessionária (L) & Menu',
    message:
      'Na Concessionária você compra mais vans, caminhões médios e carretas (pode ter várias unidades do mesmo modelo!). Em "Menu" você gerencia os 3 slots de Save Game e ajusta configurações como o volume da música.',
    targetSelector: '#btn-dock-dealer',
    nextButtonLabel: 'Vamos trabalhar! →',
    nextStepOnButton: 'open_contracts_first',
  },
  open_contracts_first: {
    badge: 'MENTOR • 9/12',
    title: 'Abra a Central de Contratos',
    message:
      'Agora é hora da prática! Clique na aba "Contratos" aqui embaixo (ou aperte T) para ver os pedidos disponíveis na cidade.',
    targetSelector: '#btn-open-contracts',
  },
  accept_first_contract: {
    badge: 'MENTOR • 10/12',
    title: 'Aceite seu Primeiro Contrato',
    message:
      'Escolha uma das ofertas abaixo — fique de olho nas setas ▲/▼ de preço e no prazo — e clique em "Aceitar" para enviar a carga ao Armazém da Sede.',
    targetSelector: '#contracts-list .contract-btn',
  },
  open_load_modal: {
    badge: 'MENTOR • 11/12',
    title: 'Carregue sua Van na Sede',
    message:
      'Contrato no Armazém! Agora clique em "Carregar Van" aqui no centro da tela para escolher o contrato aceito e encher o baú.',
    targetSelector: '#btn-open-cargo-load',
  },
  select_cargo: {
    badge: 'MENTOR • 11/12',
    title: 'Selecione o Contrato no Baú',
    message:
      'Clique no contrato aceito para carregar sua van. Contratos maiores podem ser entregues em mais de uma viagem!',
    targetSelector: '#cargo-products-grid .cargo-product-btn',
  },
  start_route: {
    badge: 'MENTOR • 11/12',
    title: 'Partiu Entregas!',
    message:
      'Baú carregado! Clique em "Iniciar Viagem" — a câmera vai acompanhar sua van automaticamente pelas ruas de La Albuera.',
    targetSelector: '#btn-start-route',
  },
  deliver_first: {
    badge: 'MENTOR • 12/12',
    title: 'Conclua sua Primeira Entrega',
    message:
      'Chegamos ao destino! Clique em "Bater na porta" (ou "Assinar documento") para entregar a carga e receber seu dinheiro e XP.',
    targetSelector: '#delivery-action-btn',
  },
  completed: {
    badge: 'TUTORIAL CONCLUÍDO',
    title: 'Tudo Pronto, Chefe!',
    message:
      'Primeira entrega concluída! Dica: aperte H para gastar seu ponto inicial na Árvore de Habilidades, acompanhe os contratos e expanda sua frota por toda La Albuera.',
    targetSelector: null,
    showFinishButton: true,
  },
};

export class TutorialManager {
  private readonly widgetEl: HTMLDivElement;
  private readonly badgeEl: HTMLSpanElement;
  private readonly titleEl: HTMLHeadingElement;
  private readonly textEl: HTMLParagraphElement;
  private readonly finishBtn: HTMLButtonElement;
  private readonly skipBtn: HTMLButtonElement;
  private readonly arrowEl: HTMLDivElement;
  private readonly spotlightEl: HTMLDivElement | null;

  private active = false;
  private displayVisible = false;
  private lastArrowSyncMs = 0;
  private currentStep: TutorialStepId | null = null;
  private highlightedEl: HTMLElement | null = null;
  private readonly onCompleteOrSkip: () => void;

  constructor(onCompleteOrSkip: () => void) {
    this.onCompleteOrSkip = onCompleteOrSkip;
    this.widgetEl = document.getElementById('tutorial-widget') as HTMLDivElement;
    this.badgeEl = document.getElementById('tutorial-badge') as HTMLSpanElement;
    this.titleEl = document.getElementById('tutorial-title') as HTMLHeadingElement;
    this.textEl = document.getElementById('tutorial-text') as HTMLParagraphElement;
    this.finishBtn = document.getElementById('btn-tutorial-finish') as HTMLButtonElement;
    this.skipBtn = document.getElementById('btn-tutorial-skip') as HTMLButtonElement;
    this.arrowEl = document.getElementById('tutorial-arrow') as HTMLDivElement;
    this.spotlightEl = document.getElementById('tutorial-spotlight') as HTMLDivElement | null;

    this.finishBtn.addEventListener('click', () => {
      const cfg = this.currentStep ? TUTORIAL_STEPS[this.currentStep] : null;
      if (cfg?.nextStepOnButton) {
        this.setStep(cfg.nextStepOnButton);
        return;
      }
      this.finish();
    });
    this.skipBtn.addEventListener('click', () => {
      this.finish();
    });

    // Strict capture-phase interaction lock while a tutorial instruction is visible
    window.addEventListener('pointerdown', this.handleGuardedPointer, true);
    window.addEventListener('mousedown', this.handleGuardedPointer, true);
    window.addEventListener('click', this.handleGuardedPointer, true);
    window.addEventListener('keydown', this.handleGuardedKeydown, true);
  }

  private isNodeAllowedByStep(node: Node | null): boolean {
    if (!node || !this.currentStep) return false;
    if (this.widgetEl.contains(node)) return true;

    const cfg = TUTORIAL_STEPS[this.currentStep];
    // On create_company step, allow typing company name, picking fleet color, and clicking Start
    if (this.currentStep === 'create_company') {
      const createView = document.getElementById('menu-create-view');
      if (createView && createView.contains(node)) return true;
      return false;
    }

    // Pure tour / completion steps only allow clicking the Mentor's Next/Finish/Skip buttons
    if (cfg.nextStepOnButton || cfg.showFinishButton) {
      return false;
    }

    if (!cfg.targetSelector) return false;
    const matches = document.querySelectorAll<HTMLElement>(cfg.targetSelector);
    for (const el of matches) {
      if (el.contains(node)) return true;
    }
    return false;
  }

  private handleGuardedPointer = (e: Event): void => {
    if (!this.active || !this.displayVisible || !this.currentStep) return;
    if (this.isNodeAllowedByStep(e.target as Node | null)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    e.stopPropagation();
  };

  private handleGuardedKeydown = (e: KeyboardEvent): void => {
    if (!this.active || !this.displayVisible || !this.currentStep) return;
    if (this.currentStep === 'create_company' && e.target instanceof HTMLInputElement) {
      return;
    }
    // Block modal/shortcut keys while the mentor is guiding a step so players never get lost
    const k = e.key.toLowerCase();
    if (
      k === 'escape' ||
      k === 'm' ||
      k === 't' ||
      k === 'l' ||
      k === 'h' ||
      k === 'g' ||
      k === '1' ||
      k === '2' ||
      k === '3' ||
      k === 'c'
    ) {
      e.preventDefault();
      e.stopImmediatePropagation();
      e.stopPropagation();
    }
  };

  public isActive(): boolean {
    return this.active;
  }

  public getStep(): TutorialStepId | null {
    return this.currentStep;
  }

  public start(initialStep: TutorialStepId = 'create_company'): void {
    this.active = true;
    this.setStep(initialStep);
  }

  public setStep(step: TutorialStepId): void {
    if (!this.active) return;
    this.currentStep = step;
    const cfg = TUTORIAL_STEPS[step];

    this.badgeEl.textContent = cfg.badge;
    this.titleEl.textContent = cfg.title;
    this.textEl.textContent = cfg.message;
    const hasActionBtn = Boolean(cfg.showFinishButton || cfg.nextButtonLabel);
    this.finishBtn.textContent = cfg.nextButtonLabel ?? 'Entendi, vamos lá!';
    this.finishBtn.classList.toggle('hidden', !hasActionBtn);
    this.skipBtn.classList.toggle('hidden', Boolean(cfg.showFinishButton));
    // Anchor on the left during modal steps so right-side action buttons are never overlapped
    const dockLeft =
      step === 'accept_first_contract' || step === 'select_cargo' || step === 'start_route';
    this.widgetEl.classList.toggle('dock-left', dockLeft);
    this.widgetEl.classList.remove('hidden');
    this.displayVisible = true;

    this.syncArrowPosition(true);
  }

  /**
   * Temporarily hide the mentor (e.g., while driving between base and first stop)
   * without cancelling the tutorial.
   */
  public pauseDisplay(): void {
    this.displayVisible = false;
    this.widgetEl.classList.add('hidden');
    this.arrowEl.classList.add('hidden');
    this.spotlightEl?.classList.add('hidden');
    this.clearHighlight();
  }

  public finish(): void {
    this.active = false;
    this.displayVisible = false;
    this.currentStep = null;
    this.widgetEl.classList.add('hidden');
    this.arrowEl.classList.add('hidden');
    this.spotlightEl?.classList.add('hidden');
    this.clearHighlight();
    this.onCompleteOrSkip();
  }

  private clearHighlight(): void {
    if (this.highlightedEl) {
      this.highlightedEl.classList.remove('tutorial-target-glow');
      this.highlightedEl = null;
    }
  }

  public syncArrowPosition(force = false, nowMs = performance.now()): void {
    if (!this.active || !this.displayVisible || !this.currentStep) {
      return;
    }
    if (!force && nowMs - this.lastArrowSyncMs < 110) {
      return;
    }
    this.lastArrowSyncMs = nowMs;

    const selector = TUTORIAL_STEPS[this.currentStep].targetSelector;
    if (!selector) {
      this.arrowEl.classList.add('hidden');
      this.clearHighlight();
      if (this.spotlightEl) {
        this.spotlightEl.classList.add('full-dim');
        this.spotlightEl.classList.remove('hidden');
      }
      return;
    }

    const target = document.querySelector<HTMLElement>(selector);
    if (!target) {
      this.arrowEl.classList.add('hidden');
      this.spotlightEl?.classList.add('hidden');
      this.clearHighlight();
      return;
    }

    const rect = target.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      this.arrowEl.classList.add('hidden');
      this.spotlightEl?.classList.add('hidden');
      this.clearHighlight();
      return;
    }

    if (this.highlightedEl !== target) {
      this.clearHighlight();
      target.classList.add('tutorial-target-glow');
      this.highlightedEl = target;
    }

    // Frame the target element in a spotlight hole and darken the rest of the screen
    if (this.spotlightEl) {
      const pad = 6;
      const spotRect =
        this.currentStep === 'create_company'
          ? (document.getElementById('menu-create-view')?.getBoundingClientRect() ?? rect)
          : rect;
      this.spotlightEl.classList.remove('full-dim');
      this.spotlightEl.style.left = `${Math.max(0, spotRect.left - pad).toFixed(1)}px`;
      this.spotlightEl.style.top = `${Math.max(0, spotRect.top - pad).toFixed(1)}px`;
      this.spotlightEl.style.width = `${(spotRect.width + pad * 2).toFixed(1)}px`;
      this.spotlightEl.style.height = `${(spotRect.height + pad * 2).toFixed(1)}px`;
      this.spotlightEl.classList.remove('hidden');
    }

    // Position the bouncing arrow cleanly right above the center of the target button
    const cx = rect.left + rect.width * 0.5;
    const topY = Math.max(46, rect.top - 10);
    this.arrowEl.style.left = `${cx.toFixed(1)}px`;
    this.arrowEl.style.top = `${topY.toFixed(1)}px`;
    this.arrowEl.classList.remove('hidden');
  }
}
