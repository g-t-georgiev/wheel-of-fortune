export type TickerCallback = (ticker: Ticker) => void;

interface TickerListener {
  fn: TickerCallback;
  context?: unknown;
  once: boolean;
}

export class Ticker {
  private static _shared: Ticker | null = null;

  public deltaTime: number = 1;
  public deltaMS: number = 16.6667;
  public elapsedMS: number = 0;
  public FPS: number = 60;
  public started: boolean = false;
  public speed: number = 1;

  private readonly listeners: TickerListener[] = [];
  private rafId: number | null = null;
  private lastTime: number = 0;

  static get shared(): Ticker {
    if (!Ticker._shared) {
      Ticker._shared = new Ticker();
    }
    return Ticker._shared;
  }

  add(fn: TickerCallback, context?: unknown): this {
    this.listeners.push({ fn, context, once: false });
    return this;
  }

  addOnce(fn: TickerCallback, context?: unknown): this {
    this.listeners.push({ fn, context, once: true });
    return this;
  }

  remove(fn: TickerCallback, context?: unknown): this {
    for (let i = this.listeners.length - 1; i >= 0; i--) {
      const item = this.listeners[i];
      if (item.fn === fn && (context === undefined || item.context === context)) {
        this.listeners.splice(i, 1);
      }
    }
    return this;
  }

  start(): this {
    if (this.started) return this;
    this.started = true;
    this.lastTime = performance.now();
    this.rafId = requestAnimationFrame(this.tick);
    return this;
  }

  stop(): this {
    if (!this.started) return this;
    this.started = false;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    return this;
  }

  private readonly tick = (now: number): void => {
    if (!this.started) return;

    const rawDelta = Math.max(0, now - this.lastTime);
    // Clamp large pauses (e.g. tab switch) to 100ms for animation stability
    const clampedDelta = Math.min(rawDelta, 100) * this.speed;
    this.lastTime = now;

    this.deltaMS = clampedDelta;
    this.deltaTime = clampedDelta / (1000 / 60);
    this.elapsedMS += clampedDelta;
    if (rawDelta > 0) {
      this.FPS = Math.round(1000 / rawDelta);
    }

    const snapshot = [...this.listeners];
    for (const listener of snapshot) {
      listener.fn.call(listener.context, this);
      if (listener.once) {
        this.remove(listener.fn, listener.context);
      }
    }

    if (this.started) {
      this.rafId = requestAnimationFrame(this.tick);
    }
  };

  destroy(): void {
    this.stop();
    this.listeners.length = 0;
  }
}
