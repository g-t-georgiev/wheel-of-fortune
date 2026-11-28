import {
  Container,
  Easing,
  EventEmitter,
  Graphics,
  Rectangle,
  Text,
  TweenManager,
  type Ticker,
} from '../engine';
import { formatCurrency } from '../utils';

export interface RewardModalOptions {
  badge: string;
  title: string;
  amount: number;
  subtitle?: string;
  buttonLabel: string;
}

type RewardModalEvents = {
  actionClicked: () => void;
};

export class RewardModalView extends EventEmitter<RewardModalEvents> {
  public readonly view = new Container();

  private readonly scrimGfx = new Graphics();
  private readonly raysContainer = new Container();
  private readonly cardContainer = new Container();
  private readonly cardBgGfx = new Graphics();
  private readonly ribbonGfx = new Graphics();
  private readonly badgeText = new Text({
    text: 'BIG WIN',
    style: {
      fontFamily: 'Outfit, sans-serif',
      fontSize: 13,
      fontWeight: 700,
      fill: '#0F172A',
    },
  });
  private readonly titleText = new Text({
    text: 'REWARD UNLOCKED',
    style: {
      fontFamily: 'Outfit, sans-serif',
      fontSize: 24,
      fontWeight: 700,
      fill: '#F8FAFC',
    },
  });
  private readonly amountText = new Text({
    text: '$0',
    style: {
      fontFamily: 'JetBrains Mono, monospace',
      fontSize: 38,
      fontWeight: 700,
      fill: '#FDE047',
      stroke: 'rgba(120, 53, 15, 0.7)',
      strokeWidth: 4,
      dropShadow: { color: 'rgba(0,0,0,0.45)', blur: 8, offsetY: 3 },
    },
  });
  private readonly subtitleText = new Text({
    text: '',
    style: {
      fontFamily: 'Plus Jakarta Sans, sans-serif',
      fontSize: 14,
      fontWeight: 500,
      fill: '#CBD5E1',
    },
  });
  private readonly buttonContainer = new Container();
  private readonly buttonGfx = new Graphics();
  private readonly buttonText = new Text({
    text: 'COLLECT',
    style: {
      fontFamily: 'Outfit, sans-serif',
      fontSize: 16,
      fontWeight: 700,
      fill: '#0F172A',
    },
  });

  private readonly tweenManager: TweenManager;
  private cancelCountTween: (() => void) | null = null;
  private cancelScaleTween: (() => void) | null = null;
  private buttonTargetScale = 1;
  private viewportWidth = 720;
  private viewportHeight = 540;

  constructor(ticker: Ticker) {
    super();
    this.tweenManager = new TweenManager(ticker);
    this.view.label = 'reward-modal-view';
    this.view.visible = false;
    this.build();
  }

  get isOpen(): boolean {
    return this.view.visible;
  }

  show(options: RewardModalOptions): void {
    this.badgeText.text = options.badge;
    this.titleText.text = options.title;
    this.subtitleText.text = options.subtitle ?? '';
    this.subtitleText.visible = Boolean(options.subtitle);
    this.buttonText.text = options.buttonLabel;
    this.amountText.text = options.amount > 0 ? '$0' : '';
    this.amountText.visible = options.amount > 0;

    if (options.amount <= 0) {
      this.titleText.position.set(0, -18);
      this.subtitleText.position.set(0, 18);
    } else {
      this.titleText.position.set(0, -52);
      this.amountText.position.set(0, -4);
      this.subtitleText.position.set(0, 36);
    }

    this.view.visible = true;
    this.view.alpha = 1;
    this.cardContainer.scale.set(0.82, 0.82);

    this.cancelScaleTween?.();
    this.cancelScaleTween = this.tweenManager.to({
      from: 0.82,
      to: 1,
      durationMs: 320,
      easing: Easing.easeOutBack,
      onUpdate: (s) => {
        this.cardContainer.scale.set(s, s);
      },
    });

    this.cancelCountTween?.();
    if (options.amount > 0) {
      this.cancelCountTween = this.tweenManager.to({
        from: 0,
        to: options.amount,
        durationMs: 900,
        easing: Easing.easeOutCubic,
        onUpdate: (val) => {
          this.amountText.text = formatCurrency(Math.round(val));
        },
        onComplete: () => {
          this.amountText.text = formatCurrency(options.amount);
        },
      });
    }
  }

  hide(): void {
    this.cancelCountTween?.();
    this.cancelScaleTween?.();
    this.view.visible = false;
  }

  resize(width: number, height: number): void {
    this.viewportWidth = Math.max(200, width);
    this.viewportHeight = Math.max(200, height);

    this.scrimGfx.clear();
    this.scrimGfx.beginFill('#020617', 0.62);
    this.scrimGfx.rect(0, 0, this.viewportWidth, this.viewportHeight);
    this.scrimGfx.endFill();

    this.raysContainer.position.set(this.viewportWidth / 2, this.viewportHeight / 2);
    this.cardContainer.position.set(this.viewportWidth / 2, this.viewportHeight / 2);
  }

  update(deltaMS: number): void {
    if (!this.view.visible) return;
    this.raysContainer.rotation += (deltaMS / 1000) * 0.45;

    const nextScale =
      this.buttonContainer.scale.x +
      (this.buttonTargetScale - this.buttonContainer.scale.x) * Math.min(1, deltaMS * 0.015);
    this.buttonContainer.scale.set(nextScale, nextScale);
  }

  destroy(): void {
    this.cancelCountTween?.();
    this.cancelScaleTween?.();
    this.tweenManager.destroy();
    this.view.destroy(true);
    this.removeAllListeners();
  }

  private build(): void {
    this.scrimGfx.eventMode = 'static';
    this.scrimGfx.on('pointertap', (ev) => {
      ev.stopPropagation();
    });

    const raysGfx = new Graphics();
    const rayCount = 12;
    const step = (Math.PI * 2) / rayCount;
    for (let i = 0; i < rayCount; i++) {
      if (i % 2 !== 0) continue;
      raysGfx.beginFill('#FDE047', 0.12);
      raysGfx.pieSlice(0, 0, 290, i * step, (i + 0.55) * step, 30);
      raysGfx.endFill();
    }
    this.raysContainer.addChild(raysGfx);

    const w = 360;
    const h = 236;
    this.cardBgGfx.setDropShadow({
      color: 'rgba(2, 6, 23, 0.78)',
      blur: 32,
      offsetY: 12,
    });
    this.cardBgGfx.beginFill({
      type: 'linear',
      x0: 0,
      y0: -h / 2,
      x1: 0,
      y1: h / 2,
      stops: [
        { offset: 0, color: '#1E293B' },
        { offset: 1, color: '#0F172A' },
      ],
    });
    this.cardBgGfx.lineStyle(2.5, '#F59E0B', 1);
    this.cardBgGfx.roundRect(-w / 2, -h / 2, w, h, 18);
    this.cardBgGfx.endFill();
    this.cardBgGfx.setDropShadow(null);
    this.cardBgGfx.lineStyle(0);

    // Top gold ribbon header
    this.ribbonGfx.beginFill('#F59E0B', 1);
    this.ribbonGfx.lineStyle(1.5, '#FEF3C7', 0.9);
    this.ribbonGfx.roundRect(-86, -h / 2 - 15, 172, 30, 8);
    this.ribbonGfx.endFill();
    this.ribbonGfx.lineStyle(0);
    this.badgeText.position.set(0, -h / 2);

    // Collect / Action button
    const btnW = 200;
    const btnH = 46;
    this.buttonGfx.beginFill('#F59E0B', 1);
    this.buttonGfx.lineStyle(2, '#FEF08A', 0.95);
    this.buttonGfx.roundRect(-btnW / 2, -btnH / 2, btnW, btnH, 10);
    this.buttonGfx.endFill();
    this.buttonGfx.lineStyle(0);

    this.buttonGfx.eventMode = 'none';
    this.buttonText.eventMode = 'none';
    this.buttonContainer.position.set(0, h / 2 - 38);
    this.buttonContainer.addChild(this.buttonGfx, this.buttonText);
    this.buttonContainer.hitArea = new Rectangle(-btnW / 2, -btnH / 2, btnW, btnH);
    this.buttonContainer.eventMode = 'static';
    this.buttonContainer.cursor = 'pointer';

    this.buttonContainer.on('pointerover', () => {
      this.buttonTargetScale = 1.05;
    });
    this.buttonContainer.on('pointerout', () => {
      this.buttonTargetScale = 1;
    });
    this.buttonContainer.on('pointerdown', () => {
      this.buttonTargetScale = 0.95;
    });
    this.buttonContainer.on('pointertap', (ev) => {
      ev.stopPropagation();
      this.emit('actionClicked');
    });

    this.cardContainer.addChild(
      this.cardBgGfx,
      this.ribbonGfx,
      this.badgeText,
      this.titleText,
      this.amountText,
      this.subtitleText,
      this.buttonContainer
    );

    this.view.addChild(this.scrimGfx, this.raysContainer, this.cardContainer);
  }
}
