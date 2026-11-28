import type { Container } from './Container';
import type { DisplayObject, FederatedPointerEvent } from './DisplayObject';
import { Point } from './Math';

export interface RendererOptions {
  canvas?: HTMLCanvasElement;
  width?: number;
  height?: number;
  backgroundColor?: string | null;
  backgroundAlpha?: number;
  resolution?: number;
  antialias?: boolean;
}

export class CanvasRenderer {
  public readonly canvas: HTMLCanvasElement;
  public readonly context: CanvasRenderingContext2D;
  public backgroundColor: string | null;
  public backgroundAlpha: number;
  public resolution: number;
  public width: number;
  public height: number;

  private hoveredObject: DisplayObject | null = null;
  private pressedObject: DisplayObject | null = null;
  private lastStage: Container | null = null;

  constructor(options: RendererOptions = {}) {
    this.canvas = options.canvas ?? document.createElement('canvas');
    const ctx = this.canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Failed to acquire 2D Canvas rendering context.');
    }
    this.context = ctx;
    this.backgroundColor = options.backgroundColor ?? null;
    this.backgroundAlpha = options.backgroundAlpha ?? 1;
    this.resolution = options.resolution ?? Math.min(window.devicePixelRatio || 1, 2);
    this.width = options.width ?? 800;
    this.height = options.height ?? 600;

    this.resize(this.width, this.height);
    this.context.imageSmoothingEnabled = options.antialias ?? true;
    this.bindPointerEvents();
  }

  resize(width: number, height: number): void {
    this.width = Math.max(1, Math.floor(width));
    this.height = Math.max(1, Math.floor(height));
    this.canvas.width = Math.round(this.width * this.resolution);
    this.canvas.height = Math.round(this.height * this.resolution);
    this.canvas.style.width = `${this.width}px`;
    this.canvas.style.height = `${this.height}px`;
  }

  render(stage: Container): void {
    this.lastStage = stage;
    const ctx = this.context;
    const dpr = this.resolution;

    stage.updateTransform(undefined, 1);

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    if (this.backgroundColor && this.backgroundAlpha > 0) {
      ctx.globalAlpha = this.backgroundAlpha;
      ctx.fillStyle = this.backgroundColor;
      ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
      ctx.globalAlpha = 1;
    }
    ctx.restore();

    stage.render(ctx, dpr);
  }

  private getCanvasPoint(ev: PointerEvent): Point {
    const rect = this.canvas.getBoundingClientRect();
    const scaleX = rect.width > 0 ? this.width / rect.width : 1;
    const scaleY = rect.height > 0 ? this.height / rect.height : 1;
    return new Point((ev.clientX - rect.left) * scaleX, (ev.clientY - rect.top) * scaleY);
  }

  private dispatchFederatedEvent(
    type: string,
    target: DisplayObject,
    globalPoint: Point,
    nativeEvent: PointerEvent
  ): void {
    let current: DisplayObject | null = target;

    while (current) {
      let stopped = false;
      const local = current.toLocal(globalPoint);
      const event: FederatedPointerEvent = {
        type,
        target,
        currentTarget: current,
        global: globalPoint,
        local,
        nativeEvent,
        get propagationStopped() {
          return stopped;
        },
        stopPropagation: () => {
          stopped = true;
        },
      };
      current.emit(type, event);
      if (stopped) break;
      current = current.parent;
    }
  }

  private readonly onPointerMove = (ev: PointerEvent): void => {
    if (!this.lastStage) return;
    const point = this.getCanvasPoint(ev);
    const hit = this.lastStage.hitTest(point);

    if (hit !== this.hoveredObject) {
      if (this.hoveredObject) {
        this.dispatchFederatedEvent('pointerout', this.hoveredObject, point, ev);
        this.dispatchFederatedEvent('pointerleave', this.hoveredObject, point, ev);
      }
      this.hoveredObject = hit;
      if (hit) {
        this.dispatchFederatedEvent('pointerover', hit, point, ev);
        this.dispatchFederatedEvent('pointerenter', hit, point, ev);
      }
    }

    if (hit) {
      this.dispatchFederatedEvent('pointermove', hit, point, ev);
      this.canvas.style.cursor = hit.cursor ?? 'default';
    } else {
      this.canvas.style.cursor = 'default';
    }
  };

  private readonly onPointerDown = (ev: PointerEvent): void => {
    if (!this.lastStage) return;
    const point = this.getCanvasPoint(ev);
    const hit = this.lastStage.hitTest(point);
    this.pressedObject = hit;
    if (hit) {
      this.dispatchFederatedEvent('pointerdown', hit, point, ev);
    }
  };

  private readonly onPointerUp = (ev: PointerEvent): void => {
    if (!this.lastStage) return;
    const point = this.getCanvasPoint(ev);
    const hit = this.lastStage.hitTest(point);
    if (hit) {
      this.dispatchFederatedEvent('pointerup', hit, point, ev);
      if (hit === this.pressedObject) {
        this.dispatchFederatedEvent('pointertap', hit, point, ev);
        this.dispatchFederatedEvent('click', hit, point, ev);
      }
    }
    this.pressedObject = null;
  };

  private readonly onPointerLeave = (ev: PointerEvent): void => {
    if (this.hoveredObject) {
      const point = this.getCanvasPoint(ev);
      this.dispatchFederatedEvent('pointerout', this.hoveredObject, point, ev);
      this.dispatchFederatedEvent('pointerleave', this.hoveredObject, point, ev);
      this.hoveredObject = null;
    }
    this.pressedObject = null;
    this.canvas.style.cursor = 'default';
  };

  private bindPointerEvents(): void {
    this.canvas.addEventListener('pointermove', this.onPointerMove);
    this.canvas.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointerup', this.onPointerUp);
    this.canvas.addEventListener('pointerleave', this.onPointerLeave);
  }

  destroy(): void {
    this.canvas.removeEventListener('pointermove', this.onPointerMove);
    this.canvas.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointerup', this.onPointerUp);
    this.canvas.removeEventListener('pointerleave', this.onPointerLeave);
  }
}
