export type TutorialStepId =
  | 'create_company'
  | 'buy_vehicle'
  | 'equip_vehicle'
  | 'open_load_modal'
  | 'explain_market'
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
    badge: 'TUTORIAL • 1/8',
    title: 'Crie sua Transportadora',
    message:
      'É hora de criar a sua empresa! Escolha um nome, defina a cor da sua frota e clique em "Começar em La Albuera".',
    targetSelector: '#btn-start-company',
  },
  buy_vehicle: {
    badge: 'TUTORIAL • 2/8',
    title: 'Compre sua Primeira Van',
    message:
      'Você começou com € 1.500 de capital. Clique em "Comprar" na primeira van (Iberia Urban 120) para iniciar sua frota.',
    targetSelector: 'button[data-vehicle-id="starter-furgao-seco"]',
  },
  equip_vehicle: {
    badge: 'TUTORIAL • 3/8',
    title: 'Equipe seu Veículo',
    message:
      'Excelente compra! Agora clique em "Equipar veículo" para estacionar sua van na Vaga #01 da Sede.',
    targetSelector: 'button[data-vehicle-id="starter-furgao-seco"]',
  },
  open_load_modal: {
    badge: 'TUTORIAL • 4/8',
    title: 'Hora de Carregar a Van',
    message:
      'Sua van já está pronta no pátio da Sede! Clique no botão "Carregar Van" aqui embaixo para abrir o painel de cargas.',
    targetSelector: '#btn-open-cargo-load',
  },
  explain_market: {
    badge: 'TUTORIAL • 5/8',
    title: 'Flutuação de Preços & Rotação',
    message:
      'As setas ao lado de cada carga mostram o mercado: ▲ (+%) indica preço em alta, Estável é o valor normal e ▼ (-%) indica baixa. A carga escolhida nesta viagem sai de rotação na próxima rodada, trazendo novas opções!',
    targetSelector: '#cargo-products-grid .price-trend',
    nextButtonLabel: 'Entendi, escolher carga!',
    nextStepOnButton: 'select_cargo',
  },
  select_cargo: {
    badge: 'TUTORIAL • 6/8',
    title: 'Escolha uma Carga',
    message:
      'Agora clique em 1 das 4 categorias de carga. Toda a van será carregada de uma só vez com esse tipo de carga (sem misturar).',
    targetSelector: '#cargo-products-grid .cargo-product-btn',
  },
  start_route: {
    badge: 'TUTORIAL • 7/8',
    title: 'Partiu Entregas!',
    message:
      'Baú cheio e pronto! Agora clique em "Iniciar Rota" — a câmera vai acompanhar sua van automaticamente pelas ruas de La Albuera.',
    targetSelector: '#btn-start-route',
  },
  deliver_first: {
    badge: 'TUTORIAL • 8/8',
    title: 'Conclua sua Primeira Entrega',
    message:
      'Chegamos ao primeiro destino! Clique em "Bater na porta" (ou "Assinar documento") para entregar a carga e receber seu pagamento.',
    targetSelector: '#delivery-action-btn',
  },
  completed: {
    badge: 'TUTORIAL CONCLUÍDO',
    title: 'Parabéns, Chefe!',
    message:
      'Primeira entrega concluída com sucesso! Continue girando cargas, acompanhe a flutuação de preços e evolua sua Sede para desbloquear caminhões médios e carretas.',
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
  }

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
    // Anchor on the left during cargo modal steps so the right-side "Iniciar Rota" button is never overlapped
    const dockLeft =
      step === 'explain_market' || step === 'select_cargo' || step === 'start_route';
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
    this.clearHighlight();
  }

  public finish(): void {
    this.active = false;
    this.displayVisible = false;
    this.currentStep = null;
    this.widgetEl.classList.add('hidden');
    this.arrowEl.classList.add('hidden');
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
      return;
    }

    const target = document.querySelector<HTMLElement>(selector);
    if (!target) {
      this.arrowEl.classList.add('hidden');
      this.clearHighlight();
      return;
    }

    const rect = target.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      this.arrowEl.classList.add('hidden');
      this.clearHighlight();
      return;
    }

    if (this.highlightedEl !== target) {
      this.clearHighlight();
      target.classList.add('tutorial-target-glow');
      this.highlightedEl = target;
    }

    // Position the bouncing arrow cleanly right above the center of the target button
    const cx = rect.left + rect.width * 0.5;
    const topY = Math.max(46, rect.top - 10);
    this.arrowEl.style.left = `${cx.toFixed(1)}px`;
    this.arrowEl.style.top = `${topY.toFixed(1)}px`;
    this.arrowEl.classList.remove('hidden');
  }
}
