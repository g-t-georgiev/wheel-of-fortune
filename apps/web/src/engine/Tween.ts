import type { Ticker } from './Ticker';

export type EasingFn = (t: number) => number;

export const Easing = {
  linear: (t: number): number => t,
  easeOutQuad: (t: number): number => 1 - (1 - t) * (1 - t),
  easeOutCubic: (t: number): number => 1 - Math.pow(1 - t, 3),
  easeOutQuart: (t: number): number => 1 - Math.pow(1 - t, 4),
  easeOutQuint: (t: number): number => 1 - Math.pow(1 - t, 5),
  easeOutCustom:
    (power: number = 2.5): EasingFn =>
    (t: number): number =>
      1 - Math.pow(1 - t, power),
  easeInOutSine: (t: number): number => -(Math.cos(Math.PI * t) - 1) / 2,
  easeOutBack: (t: number): number => {
    const c1 = 1.70158;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  },
};

export interface TweenConfig {
  from: number;
  to: number;
  durationMs: number;
  easing?: EasingFn;
  onUpdate: (value: number, progress: number) => void;
  onComplete?: () => void;
}

interface ActiveTween extends TweenConfig {
  elapsedMs: number;
  easing: EasingFn;
  cancelled: boolean;
}

export class TweenManager {
  private readonly active = new Set<ActiveTween>();

  constructor(private readonly ticker: Ticker) {
    this.ticker.add(this.update, this);
  }

  to(config: TweenConfig): () => void {
    const tween: ActiveTween = {
      ...config,
      easing: config.easing ?? Easing.easeOutCubic,
      elapsedMs: 0,
      cancelled: false,
    };

    this.active.add(tween);
    tween.onUpdate(tween.from, 0);

    return () => {
      tween.cancelled = true;
      this.active.delete(tween);
    };
  }

  clear(): void {
    for (const tween of this.active) {
      tween.cancelled = true;
    }
    this.active.clear();
  }

  private update = (ticker: Ticker): void => {
    if (this.active.size === 0) return;

    for (const tween of [...this.active]) {
      if (tween.cancelled) continue;

      tween.elapsedMs += ticker.deltaMS;
      const progress = Math.min(1, tween.elapsedMs / Math.max(1, tween.durationMs));
      const eased = tween.easing(progress);
      const value = tween.from + (tween.to - tween.from) * eased;

      tween.onUpdate(value, progress);

      if (progress >= 1) {
        this.active.delete(tween);
        tween.onComplete?.();
      }
    }
  };

  destroy(): void {
    this.clear();
    this.ticker.remove(this.update, this);
  }
}
