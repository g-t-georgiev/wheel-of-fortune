import type { AnticipationRuleConfig, SpinResult, WheelSector } from '@wheel/shared';
import type { SoundManager } from '../audio/SoundManager';
import {
  Circle,
  Container,
  Easing,
  EventEmitter,
  Graphics,
  ParticleEmitter,
  Text,
  TweenManager,
  type Ticker,
} from '../engine';
import { Deferred } from '../utils';
import { SpinStateId, type SpinContext } from './SpinActions';
import { SpinsManager } from './SpinsManager';
import { drawSectorIcon } from './WheelIcons';

type WheelViewEvents = {
  spinHubClicked: () => void;
  sectorHover: (sector: WheelSector | null) => void;
};

const MARQUEE_BULB_COUNT = 32;

export class WheelView extends EventEmitter<WheelViewEvents> {
  public readonly view = new Container();
  public readonly spinsManager: SpinsManager;

  private readonly spotlightGfx = new Graphics();
  private readonly pedestalGfx = new Graphics();
  private readonly wheelRoot = new Container();
  private readonly anticipationAuraGfx = new Graphics();
  private readonly bezelGfx = new Graphics();
  private readonly bulbsContainer = new Container();
  private readonly bulbNodes: Graphics[] = [];
  private readonly wheelRotor = new Container();
  private readonly rimPegsGfx = new Graphics();
  private readonly winnerHighlightGfx = new Graphics();
  private readonly centerHub = new Container();
  private readonly hubBaseGfx = new Graphics();
  private readonly hubRingGfx = new Graphics();
  private readonly hubText = new Text({
    text: 'SPIN',
    style: {
      fontFamily: 'Outfit, sans-serif',
      fontSize: 18,
      fontWeight: 700,
      fill: '#FFFBEB',
      dropShadow: { color: 'rgba(0,0,0,0.45)', blur: 4, offsetY: 1 },
    },
  });
  private readonly pointerContainer = new Container();
  private readonly pointerGfx = new Graphics();
  private readonly floatingToast = new Container();
  private readonly floatingToastBg = new Graphics();
  private readonly floatingToastText = new Text({
    text: '',
    style: {
      fontFamily: 'Outfit, sans-serif',
      fontSize: 22,
      fontWeight: 700,
      fill: '#FDE047',
      stroke: 'rgba(15, 23, 42, 0.9)',
      strokeWidth: 4,
    },
  });
  private readonly particles: ParticleEmitter;
  private readonly tweenManager: TweenManager;

  private readonly spinContext: SpinContext;

  private wheelRadius = 220;
  private flapperAngle = 0;
  private flapperVelocity = 0;
  private lastPegBucket = 0;
  private winnerGlowTimer = 0;
  private anticipationPulseTimer = 0;
  private bulbPhaseTimer = 0;
  private celebrationFlashMs = 0;
  private highlightedSectorIdx: number | null = null;
  private hubTargetScale = 1;
  private isHubLocked = false;
  private viewportWidth = 720;
  private viewportHeight = 540;
  private cancelToastTween: (() => void) | null = null;

  constructor(
    private readonly sectors: WheelSector[],
    anticipationConfig: AnticipationRuleConfig,
    ticker: Ticker,
    private readonly soundManager: SoundManager
  ) {
    super();
    this.view.label = 'wheel-view';
    this.particles = new ParticleEmitter(ticker, 120);
    this.tweenManager = new TweenManager(ticker);

    this.spinContext = {
      sectorsCount: sectors.length,
      currentRotation: 0,
      angularVelocity: 0,
      spinResult: null,
      stopRequested: false,
      isAnticipating: false,
      anticipationIntensity: 0,
      anticipationConfig,
      stopDeferred: null,
      targetAngle: null,
      onRotationTick: (newRotation, angularStep) => {
        this.spinContext.currentRotation = newRotation;
        this.wheelRotor.rotation = newRotation;
        this.handlePegCrossing(newRotation, angularStep);
      },
      onWinnerSettled: (sectorIdx) => {
        this.highlightedSectorIdx = sectorIdx;
        this.winnerGlowTimer = 0;
        this.drawWinnerHighlight(sectorIdx);
      },
    };

    this.spinsManager = new SpinsManager(this.spinContext);
    this.setupSceneGraph();
    this.registerDefaultSpinActions();
  }

  get spinState(): SpinStateId {
    return this.spinsManager.currentState;
  }

  startSpin(): void {
    this.highlightedSectorIdx = null;
    this.winnerHighlightGfx.clear();
    this.anticipationAuraGfx.visible = false;
    this.celebrationFlashMs = 0;

    this.spinContext.spinResult = null;
    this.spinContext.stopRequested = false;
    this.spinContext.stopDeferred = new Deferred<void>();

    const sectorAngle = (Math.PI * 2) / Math.max(1, this.sectors.length);
    this.lastPegBucket = Math.floor(
      (this.spinContext.currentRotation + sectorAngle / 2 + Math.PI / 2) / sectorAngle
    );

    this.spinsManager.transitionTo(SpinStateId.START);
  }

  setSpinData(spinResult: SpinResult): void {
    this.spinContext.spinResult = spinResult;
  }

  stopSpin(): Promise<void> {
    if (!this.spinContext.stopDeferred) {
      return Promise.resolve();
    }
    this.spinContext.stopRequested = true;
    return this.spinContext.stopDeferred.promise;
  }

  setHubState(mode: 'idle' | 'spinning' | 'auto' | 'locked'): void {
    const locked = mode !== 'idle';
    this.isHubLocked = locked;
    this.centerHub.cursor = locked ? 'not-allowed' : 'pointer';

    switch (mode) {
      case 'idle':
        this.hubText.text = 'SPIN';
        break;
      case 'spinning':
        this.hubText.text = 'GOOD\nLUCK';
        break;
      case 'auto':
        this.hubText.text = 'AUTO';
        break;
      case 'locked':
        this.hubText.text = '...';
        break;
    }

    this.hubText.style.fontSize = this.hubText.text.includes('\n')
      ? Math.max(11, Math.round(this.wheelRadius * 0.065))
      : Math.max(14, Math.round(this.wheelRadius * 0.088));

    this.drawCenterHub(locked);
  }

  showFloatingWin(text: string, tone: 'win' | 'bonus' | 'loss' = 'win'): void {
    this.cancelToastTween?.();
    this.floatingToastText.text = text;
    this.floatingToastText.style.fill =
      tone === 'loss' ? '#FCA5A5' : tone === 'bonus' ? '#34D399' : '#FDE047';

    const boxW = Math.max(160, text.length * 13 + 36);
    this.floatingToastBg.clear();
    this.floatingToastBg.beginFill('rgba(15, 23, 42, 0.92)', 1);
    this.floatingToastBg.lineStyle(2, tone === 'loss' ? '#EF4444' : '#F59E0B', 0.9);
    this.floatingToastBg.roundRect(-boxW / 2, -22, boxW, 44, 10);
    this.floatingToastBg.endFill();
    this.floatingToastBg.lineStyle(0);

    const baseX = this.wheelRoot.x;
    const startY = this.wheelRoot.y - this.wheelRadius * 0.42;
    this.floatingToast.position.set(baseX, startY);
    this.floatingToast.alpha = 1;
    this.floatingToast.visible = true;

    this.cancelToastTween = this.tweenManager.to({
      from: 0,
      to: 1,
      durationMs: 1200,
      easing: Easing.easeOutCubic,
      onUpdate: (t) => {
        this.floatingToast.y = startY - 46 * t;
        this.floatingToast.alpha = t < 0.72 ? 1 : Math.max(0, 1 - (t - 0.72) / 0.28);
      },
      onComplete: () => {
        this.floatingToast.visible = false;
      },
    });
  }

  celebrateWin(isMajor: boolean): void {
    this.celebrationFlashMs = isMajor ? 2000 : 1200;
    this.particles.burst({
      x: this.wheelRoot.x,
      y: this.wheelRoot.y - this.wheelRadius * 0.72,
      count: isMajor ? 82 : 40,
      speed: isMajor ? 8.2 : 5.6,
      colors: isMajor
        ? ['#FDE047', '#F59E0B', '#10B981', '#FFFFFF', '#38BDF8']
        : ['#F59E0B', '#10B981', '#F8FAFC'],
    });
  }

  resize(width: number, height: number): void {
    this.viewportWidth = Math.max(200, width);
    this.viewportHeight = Math.max(200, height);
    const minDim = Math.min(this.viewportWidth, this.viewportHeight);
    this.wheelRadius = Math.max(128, Math.floor(minDim * 0.39));

    const cx = this.viewportWidth / 2;
    const cy = this.viewportHeight / 2 - 6;

    this.wheelRoot.position.set(cx, cy);
    this.drawStageSpotlight(cx, cy);
    this.drawPedestal(cx, cy);
    this.drawAnticipationAura();
    this.drawBezel();
    this.layoutMarqueeBulbs();
    this.rebuildSectors();
    this.drawRimPegs();
    this.drawCenterHub(this.isHubLocked);
    this.drawPointer();

    if (this.highlightedSectorIdx !== null) {
      this.drawWinnerHighlight(this.highlightedSectorIdx);
    }
  }

  update(deltaMS: number): void {
    const dt = deltaMS / (1000 / 60);

    this.spinsManager.update(deltaMS);

    // Spring-damper physics on top flapper pointer
    const springK = 0.22;
    const damping = 0.78;
    this.flapperVelocity += -this.flapperAngle * springK * dt;
    this.flapperVelocity *= Math.pow(damping, dt);
    this.flapperAngle += this.flapperVelocity * dt;
    this.pointerContainer.rotation = this.flapperAngle;

    // Hub hover/press scale smoothing
    let targetScale = this.hubTargetScale;
    if (this.spinsManager.currentState !== SpinStateId.IDLE) {
      targetScale = 1 + Math.sin(performance.now() * 0.01) * 0.035;
    }
    const nextScale =
      this.centerHub.scale.x + (targetScale - this.centerHub.scale.x) * Math.min(1, 0.2 * dt);
    this.centerHub.scale.set(nextScale, nextScale);

    // Marquee chase bulbs animation
    this.updateMarqueeBulbs(deltaMS);

    // Anticipation rim aura pulse
    if (this.spinContext.isAnticipating) {
      this.anticipationAuraGfx.visible = true;
      this.anticipationPulseTimer += deltaMS * 0.012;
      this.anticipationAuraGfx.alpha =
        (0.55 + Math.sin(this.anticipationPulseTimer) * 0.45) *
        this.spinContext.anticipationIntensity;
    } else {
      this.anticipationAuraGfx.visible = false;
    }

    if (this.highlightedSectorIdx !== null && this.spinsManager.currentState === SpinStateId.IDLE) {
      this.winnerGlowTimer += deltaMS * 0.004;
      this.winnerHighlightGfx.alpha = 0.65 + Math.sin(this.winnerGlowTimer) * 0.35;
    }
  }

  reset(): void {
    this.spinsManager.reset();
    this.highlightedSectorIdx = null;
    this.winnerHighlightGfx.clear();
    this.anticipationAuraGfx.visible = false;
    this.celebrationFlashMs = 0;
    this.floatingToast.visible = false;
    this.setHubState('idle');
  }

  destroy(): void {
    this.cancelToastTween?.();
    this.tweenManager.destroy();
    this.spinsManager.destroy();
    this.particles.destroy();
    this.view.destroy(true);
    this.removeAllListeners();
  }

  private setupSceneGraph(): void {
    this.wheelRoot.label = 'wheel-root';
    this.anticipationAuraGfx.label = 'anticipation-aura';
    this.anticipationAuraGfx.visible = false;
    this.wheelRotor.label = 'wheel-rotor';
    this.centerHub.label = 'spin-hub';
    this.pointerContainer.label = 'pointer-flapper';
    this.floatingToast.label = 'floating-win-toast';
    this.floatingToast.visible = false;

    for (let i = 0; i < MARQUEE_BULB_COUNT; i++) {
      const bulb = new Graphics();
      this.bulbNodes.push(bulb);
      this.bulbsContainer.addChild(bulb);
    }

    this.wheelRoot.addChild(
      this.anticipationAuraGfx,
      this.bezelGfx,
      this.bulbsContainer,
      this.wheelRotor,
      this.centerHub,
      this.pointerContainer
    );

    this.centerHub.addChild(this.hubBaseGfx, this.hubRingGfx, this.hubText);
    this.pointerContainer.addChild(this.pointerGfx);
    this.floatingToast.addChild(this.floatingToastBg, this.floatingToastText);

    this.centerHub.eventMode = 'static';
    this.centerHub.cursor = 'pointer';

    this.centerHub.on('pointerover', () => {
      if (this.isHubLocked) return;
      this.hubTargetScale = 1.07;
    });

    this.centerHub.on('pointerout', () => {
      this.hubTargetScale = 1;
    });

    this.centerHub.on('pointerdown', () => {
      if (this.isHubLocked) return;
      this.hubTargetScale = 0.94;
    });

    this.centerHub.on('pointerup', () => {
      if (this.isHubLocked) return;
      this.hubTargetScale = 1.07;
    });

    this.centerHub.on('pointertap', (ev) => {
      ev.stopPropagation();
      if (this.isHubLocked) return;
      this.soundManager.playClick();
      this.emit('spinHubClicked');
    });

    this.view.addChild(
      this.spotlightGfx,
      this.pedestalGfx,
      this.wheelRoot,
      this.floatingToast,
      this.particles
    );
  }

  private registerDefaultSpinActions(): void {
    this.spinsManager.addSpinAction({
      id: 'default-anticipation-aura-on',
      state: SpinStateId.ANTICIPATION,
      phase: 'start',
      predicate: (ctx) => ctx.anticipationConfig.enabled,
      callback: () => {
        this.anticipationPulseTimer = 0;
        this.anticipationAuraGfx.visible = true;
      },
    });

    this.spinsManager.addSpinAction({
      id: 'default-anticipation-aura-off',
      state: SpinStateId.ANTICIPATION,
      phase: 'end',
      callback: () => {
        this.anticipationAuraGfx.visible = false;
      },
    });
  }

  private handlePegCrossing(rotation: number, angularStep: number): void {
    const count = Math.max(1, this.sectors.length);
    const sectorAngle = (Math.PI * 2) / count;
    const pegBucket = Math.floor((rotation + sectorAngle / 2 + Math.PI / 2) / sectorAngle);
    if (pegBucket > this.lastPegBucket) {
      this.lastPegBucket = pegBucket;
      const speedIntensity = Math.min(1, Math.max(0.2, angularStep * 14));
      this.flapperVelocity = -0.34 - speedIntensity * 0.28;
      this.soundManager.playTick(speedIntensity);
    }
  }

  private drawStageSpotlight(cx: number, cy: number): void {
    const r = this.wheelRadius * 1.45;
    this.spotlightGfx.clear();
    this.spotlightGfx.beginFill({
      type: 'radial',
      x0: cx,
      y0: cy,
      r0: this.wheelRadius * 0.3,
      x1: cx,
      y1: cy,
      r1: r,
      stops: [
        { offset: 0, color: 'rgba(245, 158, 11, 0.16)' },
        { offset: 0.55, color: 'rgba(16, 185, 129, 0.08)' },
        { offset: 1, color: 'rgba(7, 39, 29, 0)' },
      ],
    });
    this.spotlightGfx.circle(cx, cy, r);
    this.spotlightGfx.endFill();
  }

  private drawPedestal(cx: number, cy: number): void {
    const r = this.wheelRadius;
    const neckW = Math.max(44, r * 0.26);
    const baseW = Math.max(140, r * 0.88);
    const topY = cy + r * 0.72;
    const bottomY = cy + r + Math.max(36, r * 0.21);

    this.pedestalGfx.clear();
    this.pedestalGfx.setDropShadow({
      color: 'rgba(2, 6, 23, 0.65)',
      blur: 18,
      offsetY: 8,
    });
    this.pedestalGfx.beginFill({
      type: 'linear',
      x0: cx - baseW / 2,
      y0: topY,
      x1: cx + baseW / 2,
      y1: bottomY,
      stops: [
        { offset: 0, color: '#92400E' },
        { offset: 0.35, color: '#F59E0B' },
        { offset: 0.65, color: '#B45309' },
        { offset: 1, color: '#451A03' },
      ],
    });
    this.pedestalGfx.lineStyle(2, 'rgba(254, 243, 199, 0.35)', 1);
    this.pedestalGfx.poly([
      cx - neckW / 2,
      topY,
      cx + neckW / 2,
      topY,
      cx + baseW * 0.44,
      bottomY - 12,
      cx + baseW * 0.5,
      bottomY,
      cx - baseW * 0.5,
      bottomY,
      cx - baseW * 0.44,
      bottomY - 12,
    ]);
    this.pedestalGfx.endFill();
    this.pedestalGfx.setDropShadow(null);
    this.pedestalGfx.lineStyle(0);
  }

  private drawAnticipationAura(): void {
    const outerR = this.wheelRadius + Math.max(34, Math.round(this.wheelRadius * 0.17));
    this.anticipationAuraGfx.clear();
    this.anticipationAuraGfx.beginFill({
      type: 'radial',
      x0: 0,
      y0: 0,
      r0: this.wheelRadius * 0.8,
      x1: 0,
      y1: 0,
      r1: outerR,
      stops: [
        { offset: 0, color: 'rgba(253, 224, 71, 0)' },
        { offset: 0.62, color: 'rgba(245, 158, 11, 0.62)' },
        { offset: 1, color: 'rgba(253, 224, 71, 0)' },
      ],
    });
    this.anticipationAuraGfx.circle(0, 0, outerR);
    this.anticipationAuraGfx.endFill();
  }

  private drawBezel(): void {
    const r = this.wheelRadius;
    const outerR = r + Math.max(22, Math.round(r * 0.11));

    this.bezelGfx.clear();
    this.bezelGfx.setDropShadow({
      color: 'rgba(2, 6, 23, 0.68)',
      blur: 28,
      offsetY: 14,
    });
    this.bezelGfx.beginFill('#0F172A', 1);
    this.bezelGfx.circle(0, 0, outerR);
    this.bezelGfx.endFill();

    this.bezelGfx.setDropShadow(null);
    this.bezelGfx.beginFill({
      type: 'linear',
      x0: -outerR,
      y0: -outerR,
      x1: outerR,
      y1: outerR,
      stops: [
        { offset: 0, color: '#FDE68A' },
        { offset: 0.25, color: '#B45309' },
        { offset: 0.55, color: '#F59E0B' },
        { offset: 0.85, color: '#78350F' },
        { offset: 1, color: '#FCD34D' },
      ],
    });
    this.bezelGfx.circle(0, 0, outerR);
    this.bezelGfx.endFill();

    // Recessed dark marquee ring for chase bulbs
    this.bezelGfx.beginFill('#1E1B18', 1);
    this.bezelGfx.lineStyle(1.5, 'rgba(254, 243, 199, 0.35)', 1);
    this.bezelGfx.circle(0, 0, outerR - 4);
    this.bezelGfx.endFill();

    this.bezelGfx.beginFill('#0F172A', 1);
    this.bezelGfx.lineStyle(2, '#F59E0B', 0.85);
    this.bezelGfx.circle(0, 0, r + 4);
    this.bezelGfx.endFill();
    this.bezelGfx.lineStyle(0);
  }

  private layoutMarqueeBulbs(): void {
    const outerR = this.wheelRadius + Math.max(22, Math.round(this.wheelRadius * 0.11));
    const bulbTrackR = this.wheelRadius + (outerR - this.wheelRadius) * 0.52;
    const bulbSize = Math.max(3, Math.round(this.wheelRadius * 0.017));

    for (let i = 0; i < MARQUEE_BULB_COUNT; i++) {
      const angle = (i / MARQUEE_BULB_COUNT) * Math.PI * 2;
      const bx = Math.cos(angle) * bulbTrackR;
      const by = Math.sin(angle) * bulbTrackR;
      const bulb = this.bulbNodes[i];
      bulb.position.set(bx, by);
      bulb.clear();
      bulb.beginFill('#FFFBEB', 1);
      bulb.lineStyle(1, '#F59E0B', 0.9);
      bulb.circle(0, 0, bulbSize);
      bulb.endFill();
      bulb.lineStyle(0);
    }
  }

  private updateMarqueeBulbs(deltaMS: number): void {
    const state = this.spinsManager.currentState;
    if (this.celebrationFlashMs > 0) {
      this.celebrationFlashMs = Math.max(0, this.celebrationFlashMs - deltaMS);
      this.bulbPhaseTimer += deltaMS * 0.024;
      const flashOn = Math.sin(this.bulbPhaseTimer) > 0;
      for (let i = 0; i < this.bulbNodes.length; i++) {
        this.bulbNodes[i].alpha = flashOn || i % 2 === 0 ? 1 : 0.25;
      }
      return;
    }

    const speed =
      state === SpinStateId.ANTICIPATION ? 0.022 : state !== SpinStateId.IDLE ? 0.014 : 0.0045;
    this.bulbPhaseTimer += deltaMS * speed;
    const step = Math.floor(this.bulbPhaseTimer);

    for (let i = 0; i < this.bulbNodes.length; i++) {
      if (state === SpinStateId.ANTICIPATION) {
        this.bulbNodes[i].alpha = (i + step) % 2 === 0 ? 1 : 0.2;
      } else {
        this.bulbNodes[i].alpha = (i + step) % 3 === 0 ? 1 : 0.35;
      }
    }
  }

  private rebuildSectors(): void {
    this.wheelRotor.removeChildren();

    const count = this.sectors.length;
    if (count === 0) return;

    const sectorAngle = (Math.PI * 2) / count;
    const r = this.wheelRadius;
    const innerR = Math.max(30, Math.round(r * 0.19));

    for (let i = 0; i < count; i++) {
      const sector = this.sectors[i];
      const midAngle = i * sectorAngle;
      const startAngle = midAngle - sectorAngle / 2;
      const endAngle = midAngle + sectorAngle / 2;

      const container = new Container();
      container.label = `sector-${i}`;

      const sliceGfx = new Graphics();
      sliceGfx.eventMode = 'static';
      sliceGfx.cursor = 'pointer';
      sliceGfx.beginFill(sector.backgroundColor, 1);
      sliceGfx.lineStyle(1.6, 'rgba(254, 243, 199, 0.38)', 1);
      sliceGfx.pieSlice(0, 0, r, startAngle, endAngle, innerR);
      sliceGfx.endFill();
      sliceGfx.lineStyle(0);

      // Glossy rim band + inner shadow depth
      sliceGfx.beginFill('rgba(255, 255, 255, 0.12)', 1);
      sliceGfx.pieSlice(0, 0, r * 0.98, startAngle, endAngle, r * 0.87);
      sliceGfx.endFill();

      sliceGfx.beginFill('rgba(2, 6, 23, 0.18)', 1);
      sliceGfx.pieSlice(0, 0, innerR + r * 0.08, startAngle, endAngle, innerR);
      sliceGfx.endFill();

      // Draw sector reward icon near outer wedge band
      const iconGfx = new Graphics();
      iconGfx.eventMode = 'none';
      const iconDist = r * 0.82;
      const iconSize = Math.max(6.5, r * 0.044);
      iconGfx.position.set(Math.cos(midAngle) * iconDist, Math.sin(midAngle) * iconDist);
      iconGfx.rotation = midAngle + Math.PI / 2;
      drawSectorIcon(iconGfx, sector.type, sector.amount, 0, 0, iconSize, sector.color);

      const overlayGfx = new Graphics();
      overlayGfx.beginFill('#FFFFFF', 0.22);
      overlayGfx.pieSlice(0, 0, r, startAngle, endAngle, innerR);
      overlayGfx.endFill();
      overlayGfx.alpha = 0;
      overlayGfx.eventMode = 'none';

      const isSpecial = sector.type === 'freeSpins' || sector.type === 'looseAll';
      const fontSize = isSpecial
        ? Math.max(8.5, Math.round(r * 0.049))
        : Math.max(10.5, Math.round(r * 0.066));

      const labelText = new Text({
        text: sector.text,
        style: {
          fontFamily: 'Outfit, sans-serif',
          fontSize,
          fontWeight: 700,
          fill: sector.color,
          stroke:
            sector.color === '#F8FAFC' ? 'rgba(15, 23, 42, 0.72)' : 'rgba(255, 255, 255, 0.38)',
          strokeWidth: 2,
        },
      });
      labelText.eventMode = 'none';

      const labelRadius = r * (isSpecial ? 0.51 : 0.54);
      labelText.position.set(Math.cos(midAngle) * labelRadius, Math.sin(midAngle) * labelRadius);
      labelText.rotation = midAngle;

      sliceGfx.on('pointerover', () => {
        if (this.spinsManager.currentState === SpinStateId.IDLE) {
          overlayGfx.alpha = 1;
          this.emit('sectorHover', sector);
        }
      });

      sliceGfx.on('pointerout', () => {
        overlayGfx.alpha = 0;
        this.emit('sectorHover', null);
      });

      container.addChild(sliceGfx, iconGfx, overlayGfx, labelText);
      this.wheelRotor.addChild(container);
    }

    this.wheelRotor.addChild(this.winnerHighlightGfx, this.rimPegsGfx);
  }

  private drawRimPegs(): void {
    const count = this.sectors.length;
    if (count === 0) return;

    const sectorAngle = (Math.PI * 2) / count;
    const pegRadius = Math.max(3.5, Math.round(this.wheelRadius * 0.018));
    const ringRadius = this.wheelRadius - pegRadius * 1.4;

    this.rimPegsGfx.clear();
    for (let i = 0; i < count; i++) {
      const angle = i * sectorAngle + sectorAngle / 2;
      const px = Math.cos(angle) * ringRadius;
      const py = Math.sin(angle) * ringRadius;

      this.rimPegsGfx.beginFill('#0F172A', 0.45);
      this.rimPegsGfx.circle(px, py + 1.5, pegRadius + 0.8);
      this.rimPegsGfx.endFill();

      this.rimPegsGfx.beginFill('#FEF3C7', 1);
      this.rimPegsGfx.lineStyle(1, '#B45309', 1);
      this.rimPegsGfx.circle(px, py, pegRadius);
      this.rimPegsGfx.endFill();
      this.rimPegsGfx.lineStyle(0);
    }
  }

  private drawWinnerHighlight(sectorIdx: number): void {
    const count = this.sectors.length;
    if (count === 0) return;

    const sectorAngle = (Math.PI * 2) / count;
    const midAngle = sectorIdx * sectorAngle;
    const startAngle = midAngle - sectorAngle / 2;
    const endAngle = midAngle + sectorAngle / 2;
    const r = this.wheelRadius;
    const innerR = Math.max(30, Math.round(r * 0.19));

    this.winnerHighlightGfx.clear();
    this.winnerHighlightGfx.lineStyle(3.5, '#FDE047', 1);
    this.winnerHighlightGfx.beginFill('#FFFFFF', 0.18);
    this.winnerHighlightGfx.pieSlice(0, 0, r - 1, startAngle, endAngle, innerR + 1);
    this.winnerHighlightGfx.endFill();
    this.winnerHighlightGfx.lineStyle(0);
  }

  private drawCenterHub(locked: boolean): void {
    const hubRadius = Math.max(32, Math.round(this.wheelRadius * 0.195));
    this.centerHub.hitArea = new Circle(0, 0, hubRadius + 4);

    this.hubBaseGfx.clear();
    this.hubBaseGfx.setDropShadow({
      color: 'rgba(2, 6, 23, 0.55)',
      blur: 14,
      offsetY: 4,
    });
    this.hubBaseGfx.beginFill({
      type: 'radial',
      x0: -hubRadius * 0.25,
      y0: -hubRadius * 0.25,
      r0: 2,
      x1: 0,
      y1: 0,
      r1: hubRadius,
      stops: locked
        ? [
            { offset: 0, color: '#64748B' },
            { offset: 0.7, color: '#334155' },
            { offset: 1, color: '#1E293B' },
          ]
        : [
            { offset: 0, color: '#FDE047' },
            { offset: 0.5, color: '#F59E0B' },
            { offset: 1, color: '#92400E' },
          ],
    });
    this.hubBaseGfx.circle(0, 0, hubRadius);
    this.hubBaseGfx.endFill();

    this.hubRingGfx.clear();
    this.hubRingGfx.lineStyle(2.5, locked ? 'rgba(226, 232, 240, 0.4)' : '#FEF3C7', 1);
    this.hubRingGfx.circle(0, 0, hubRadius - 3);
    this.hubRingGfx.lineStyle(0);
  }

  private drawPointer(): void {
    const r = this.wheelRadius;
    const pointerW = Math.max(20, Math.round(r * 0.092));
    const pointerH = Math.max(36, Math.round(r * 0.175));

    this.pointerContainer.position.set(0, -r - 8);
    this.pointerContainer.pivot.set(0, 0);

    this.pointerGfx.clear();
    this.pointerGfx.setDropShadow({
      color: 'rgba(2, 6, 23, 0.65)',
      blur: 10,
      offsetY: 4,
    });
    this.pointerGfx.beginFill('#DC2626', 1);
    this.pointerGfx.lineStyle(2.5, '#FEF3C7', 0.95);
    this.pointerGfx.poly([
      0,
      pointerH,
      -pointerW * 0.68,
      2,
      0,
      -pointerW * 0.48,
      pointerW * 0.68,
      2,
    ]);
    this.pointerGfx.endFill();

    this.pointerGfx.setDropShadow(null);
    this.pointerGfx.beginFill('#F59E0B', 1);
    this.pointerGfx.circle(0, 0, Math.max(5.5, pointerW * 0.28));
    this.pointerGfx.endFill();
    this.pointerGfx.lineStyle(0);
  }
}
