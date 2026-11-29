import Action from '../Actions';
import gameConfig from '../configs/gameConfig';
import { emitter, Scene } from '../core';
import { Container, Easing, Graphics, Rectangle, Text, TweenManager } from '../engine';
import PreloadStates from '../states/Preload';

export default class Preload extends Scene {
  private readonly backdropGfx = new Graphics();
  private readonly raysContainer = new Container();
  private readonly emblemContainer = new Container();
  private readonly emblemGfx = new Graphics();
  private readonly emblemBulbs: Graphics[] = [];
  private readonly titleText = new Text({
    text: 'WHEEL OF FORTUNE',
    style: {
      fontFamily: 'Outfit, sans-serif',
      fontSize: 36,
      fontWeight: 700,
      fill: '#F8FAFC',
      stroke: 'rgba(15, 23, 42, 0.85)',
      strokeWidth: 4,
      dropShadow: { color: 'rgba(0,0,0,0.5)', blur: 12, offsetY: 4 },
    },
  });
  private readonly subtitleText = new Text({
    text: '16 Prize Sectors · 10-Spin Cycle · Free Spins Bonus',
    style: {
      fontFamily: 'Plus Jakarta Sans, sans-serif',
      fontSize: 15,
      fontWeight: 500,
      fill: '#CBD5E1',
    },
  });
  private readonly startButtonContainer = new Container();
  private readonly startBtnBg = new Graphics();
  private readonly startBtnLabel = new Text({
    text: 'START GAME',
    style: {
      fontFamily: 'Outfit, sans-serif',
      fontSize: 17,
      fontWeight: 700,
      fill: '#0F172A',
    },
  });

  private tweenManager!: TweenManager;
  private startStarted = false;
  private pulseTimer = 0;
  private buttonTargetScale = 1;
  private viewportWidth = 720;
  private viewportHeight = 540;

  async load(): Promise<void> {
    this.tweenManager = new TweenManager(this.props.ticker);
    this.buildSplashGraphics();
    this.resize(this.props.app.screen.width, this.props.app.screen.height);
    emitter.emit('preload:ready');
  }

  /**
   * Animated hide transition while Main scene is already mounted underneath.
   * Slides & fades the splash curtain upward so Main becomes cleanly visible.
   */
  async unload(): Promise<void> {
    this.startButtonContainer.eventMode = 'none';
    const targetY = -this.viewportHeight * 0.12;

    await new Promise<void>((resolve) => {
      this.tweenManager.to({
        from: 0,
        to: 1,
        durationMs: gameConfig.spin.preloadRevealMs,
        easing: Easing.easeOutCubic,
        onUpdate: (t) => {
          this.view.alpha = 1 - t;
          this.view.y = targetY * t;
        },
        onComplete: () => {
          resolve();
        },
      });
    });
  }

  protected initStates(): void {
    this.stateMachine.setStates({
      [PreloadStates.SPLASH]: async () => {
        this.view.alpha = 1;
        this.view.y = 0;
      },
    });
  }

  actionsHandler(action: string): void {
    if (
      !this.startStarted &&
      (action === Action[Action.CONTAINER_INTERACTION] || action === Action[Action.PLAY])
    ) {
      this.startStarted = true;
      this.props.soundManager.playClick();
      emitter.emit('preload:finished');
    }
  }

  protected skipHandler(): void {
    this.actionsHandler(Action[Action.PLAY]);
  }

  resize(width: number, height: number): void {
    this.viewportWidth = Math.max(200, width);
    this.viewportHeight = Math.max(200, height);
    const cx = this.viewportWidth / 2;
    const cy = this.viewportHeight / 2;

    this.backdropGfx.clear();
    this.backdropGfx.beginFill({
      type: 'radial',
      x0: cx,
      y0: cy,
      r0: 20,
      x1: cx,
      y1: cy,
      r1: Math.max(this.viewportWidth, this.viewportHeight) * 0.72,
      stops: [
        { offset: 0, color: '#0F5132' },
        { offset: 0.6, color: '#092F22' },
        { offset: 1, color: '#061B15' },
      ],
    });
    this.backdropGfx.rect(0, 0, this.viewportWidth, this.viewportHeight);
    this.backdropGfx.endFill();

    this.raysContainer.position.set(cx, cy - 28);
    this.drawRays(Math.min(this.viewportWidth, this.viewportHeight) * 0.44);

    this.emblemContainer.position.set(cx, cy - 82);
    this.titleText.position.set(cx, cy + 4);
    this.titleText.style.fontSize = Math.max(
      24,
      Math.min(40, Math.round(this.viewportWidth * 0.056))
    );
    this.subtitleText.position.set(cx, cy + 42);
    this.subtitleText.style.fontSize = Math.max(
      12,
      Math.min(15, Math.round(this.viewportWidth * 0.022))
    );

    this.startButtonContainer.position.set(cx, cy + 106);
  }

  update(deltaMS: number): void {
    this.raysContainer.rotation += (deltaMS / 1000) * 0.14;
    this.emblemGfx.rotation += (deltaMS / 1000) * 0.35;
    this.pulseTimer += deltaMS * 0.004;

    const bulbStep = Math.floor(this.pulseTimer * 2.2);
    for (let i = 0; i < this.emblemBulbs.length; i++) {
      this.emblemBulbs[i].alpha = (i + bulbStep) % 3 === 0 ? 1 : 0.32;
    }

    const idleBreath = 1 + Math.sin(this.pulseTimer) * 0.02;
    const target = this.buttonTargetScale === 1 ? idleBreath : this.buttonTargetScale;
    const next =
      this.startButtonContainer.scale.x +
      (target - this.startButtonContainer.scale.x) * Math.min(1, deltaMS * 0.015);
    this.startButtonContainer.scale.set(next, next);
  }

  override destroy(): void {
    this.tweenManager?.destroy();
    super.destroy();
  }

  private buildSplashGraphics(): void {
    this.raysContainer.removeChildren();
    this.drawRays(180);

    // Decorative studio wheel emblem
    this.emblemGfx.clear();
    this.emblemGfx.setDropShadow({
      color: 'rgba(0,0,0,0.5)',
      blur: 16,
      offsetY: 6,
    });
    this.emblemGfx.beginFill('#F59E0B', 1);
    this.emblemGfx.lineStyle(3, '#FEF3C7', 1);
    this.emblemGfx.circle(0, 0, 44);
    this.emblemGfx.endFill();
    this.emblemGfx.setDropShadow(null);

    const palette = ['#B91C1C', '#1D4ED8', '#F59E0B', '#047857', '#7C3AED', '#FDE047'];
    const sliceAngle = (Math.PI * 2) / 12;
    for (let i = 0; i < 12; i++) {
      this.emblemGfx.beginFill(palette[i % palette.length], 1);
      this.emblemGfx.pieSlice(0, 0, 36, i * sliceAngle, (i + 1) * sliceAngle, 10);
      this.emblemGfx.endFill();
    }
    this.emblemGfx.beginFill('#0F172A', 1);
    this.emblemGfx.circle(0, 0, 11);
    this.emblemGfx.endFill();

    this.emblemContainer.removeChildren();
    this.emblemContainer.addChild(this.emblemGfx);
    this.emblemBulbs.length = 0;
    const bulbCount = 16;
    for (let i = 0; i < bulbCount; i++) {
      const a = (i / bulbCount) * Math.PI * 2;
      const bulb = new Graphics();
      bulb.position.set(Math.cos(a) * 41, Math.sin(a) * 41);
      bulb.beginFill('#FFFBEB', 1);
      bulb.circle(0, 0, 2.2);
      bulb.endFill();
      this.emblemBulbs.push(bulb);
      this.emblemContainer.addChild(bulb);
    }

    // Start CTA button
    const btnW = 210;
    const btnH = 52;
    this.startBtnBg.clear();
    this.startBtnBg.setDropShadow({
      color: 'rgba(245, 158, 11, 0.35)',
      blur: 18,
      offsetY: 4,
    });
    this.startBtnBg.beginFill('#F59E0B', 1);
    this.startBtnBg.lineStyle(2, '#FDE047', 0.9);
    this.startBtnBg.roundRect(-btnW / 2, -btnH / 2, btnW, btnH, 10);
    this.startBtnBg.endFill();
    this.startBtnBg.lineStyle(0);

    this.startBtnBg.eventMode = 'none';
    this.startBtnLabel.eventMode = 'none';
    this.startButtonContainer.addChild(this.startBtnBg, this.startBtnLabel);
    this.startButtonContainer.hitArea = new Rectangle(-btnW / 2, -btnH / 2, btnW, btnH);
    this.startButtonContainer.eventMode = 'static';
    this.startButtonContainer.cursor = 'pointer';

    this.startButtonContainer.on('pointerover', () => {
      this.buttonTargetScale = 1.05;
    });
    this.startButtonContainer.on('pointerout', () => {
      this.buttonTargetScale = 1;
    });
    this.startButtonContainer.on('pointerdown', () => {
      this.buttonTargetScale = 0.96;
    });
    this.startButtonContainer.on('pointertap', (ev) => {
      ev.stopPropagation();
      this.actionsHandler(Action[Action.PLAY]);
    });

    this.view.addChild(
      this.backdropGfx,
      this.raysContainer,
      this.emblemContainer,
      this.titleText,
      this.subtitleText,
      this.startButtonContainer
    );
  }

  private drawRays(radius: number): void {
    this.raysContainer.removeChildren();
    const raysGfx = new Graphics();
    const rayCount = 12;
    const step = (Math.PI * 2) / rayCount;
    for (let i = 0; i < rayCount; i++) {
      if (i % 2 !== 0) continue;
      raysGfx.beginFill('#FFFFFF', 0.04);
      raysGfx.pieSlice(0, 0, radius, i * step, (i + 0.65) * step, 24);
      raysGfx.endFill();
    }
    this.raysContainer.addChild(raysGfx);
  }
}
