import { DisplayObject } from './DisplayObject';
import type { IPointData } from './Math';

export interface GradientStop {
  offset: number;
  color: string;
}

export interface LinearGradientFill {
  type: 'linear';
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  stops: GradientStop[];
}

export interface RadialGradientFill {
  type: 'radial';
  x0: number;
  y0: number;
  r0: number;
  x1: number;
  y1: number;
  r1: number;
  stops: GradientStop[];
}

export type FillColor = string | number | LinearGradientFill | RadialGradientFill;

export interface FillStyleOptions {
  color: FillColor;
  alpha?: number;
}

export interface StrokeStyleOptions {
  width?: number;
  color?: FillColor;
  alpha?: number;
  cap?: CanvasLineCap;
  join?: CanvasLineJoin;
}

export interface DropShadowOptions {
  color: string;
  blur: number;
  offsetX?: number;
  offsetY?: number;
}

type PathStep =
  | { type: 'moveTo'; x: number; y: number }
  | { type: 'lineTo'; x: number; y: number }
  | {
      type: 'arc';
      x: number;
      y: number;
      r: number;
      startAngle: number;
      endAngle: number;
      counterclockwise?: boolean;
    }
  | { type: 'quadraticCurveTo'; cpx: number; cpy: number; x: number; y: number }
  | {
      type: 'bezierCurveTo';
      cp1x: number;
      cp1y: number;
      cp2x: number;
      cp2y: number;
      x: number;
      y: number;
    }
  | { type: 'circle'; x: number; y: number; r: number }
  | { type: 'rect'; x: number; y: number; w: number; h: number }
  | { type: 'roundRect'; x: number; y: number; w: number; h: number; r: number }
  | { type: 'closePath' };

interface GraphicsShapeCommand {
  steps: PathStep[];
  fillStyle: { color: FillColor; alpha: number } | null;
  strokeStyle: {
    width: number;
    color: FillColor;
    alpha: number;
    cap: CanvasLineCap;
    join: CanvasLineJoin;
  } | null;
  shadow: DropShadowOptions | null;
}

export function colorToCss(color: string | number): string {
  if (typeof color === 'string') return color;
  return `#${color.toString(16).padStart(6, '0')}`;
}

export class Graphics extends DisplayObject {
  private readonly commands: GraphicsShapeCommand[] = [];
  private currentSteps: PathStep[] = [];
  private activeFill: { color: FillColor; alpha: number } | null = null;
  private activeStroke: {
    width: number;
    color: FillColor;
    alpha: number;
    cap: CanvasLineCap;
    join: CanvasLineJoin;
  } | null = null;
  private activeShadow: DropShadowOptions | null = null;

  clear(): this {
    this.commands.length = 0;
    this.currentSteps = [];
    this.activeFill = null;
    this.activeStroke = null;
    this.activeShadow = null;
    return this;
  }

  beginFill(color: FillColor, alpha: number = 1): this {
    this.flushCurrentPath();
    this.activeFill = { color, alpha };
    return this;
  }

  endFill(): this {
    this.flushCurrentPath();
    this.activeFill = null;
    return this;
  }

  lineStyle(
    width: number = 1,
    color: FillColor = 0x000000,
    alpha: number = 1,
    cap: CanvasLineCap = 'butt',
    join: CanvasLineJoin = 'miter'
  ): this {
    if (width <= 0) {
      this.activeStroke = null;
    } else {
      this.activeStroke = { width, color, alpha, cap, join };
    }
    return this;
  }

  /** Pixi v8 style fill helper (applies to paths drawn prior to calling fill) */
  fill(options: FillStyleOptions | FillColor): this {
    const normalized: FillStyleOptions =
      typeof options === 'object' && options !== null && 'color' in options
        ? options
        : { color: options as FillColor, alpha: 1 };

    this.activeFill = {
      color: normalized.color,
      alpha: normalized.alpha ?? 1,
    };
    this.flushCurrentPath();
    this.activeFill = null;
    return this;
  }

  /** Pixi v8 style stroke helper (applies to paths drawn prior to calling stroke) */
  stroke(options: StrokeStyleOptions): this {
    const width = options.width ?? 1;
    if (width > 0) {
      this.activeStroke = {
        width,
        color: options.color ?? '#000000',
        alpha: options.alpha ?? 1,
        cap: options.cap ?? 'round',
        join: options.join ?? 'round',
      };
      this.flushCurrentPath();
    }
    this.activeStroke = null;
    return this;
  }

  setDropShadow(options: DropShadowOptions | null): this {
    this.activeShadow = options;
    return this;
  }

  moveTo(x: number, y: number): this {
    this.currentSteps.push({ type: 'moveTo', x, y });
    return this;
  }

  lineTo(x: number, y: number): this {
    this.currentSteps.push({ type: 'lineTo', x, y });
    return this;
  }

  arc(
    x: number,
    y: number,
    radius: number,
    startAngle: number,
    endAngle: number,
    counterclockwise: boolean = false
  ): this {
    this.currentSteps.push({
      type: 'arc',
      x,
      y,
      r: radius,
      startAngle,
      endAngle,
      counterclockwise,
    });
    return this;
  }

  quadraticCurveTo(cpx: number, cpy: number, x: number, y: number): this {
    this.currentSteps.push({ type: 'quadraticCurveTo', cpx, cpy, x, y });
    return this;
  }

  bezierCurveTo(
    cp1x: number,
    cp1y: number,
    cp2x: number,
    cp2y: number,
    x: number,
    y: number
  ): this {
    this.currentSteps.push({ type: 'bezierCurveTo', cp1x, cp1y, cp2x, cp2y, x, y });
    return this;
  }

  closePath(): this {
    this.currentSteps.push({ type: 'closePath' });
    return this;
  }

  circle(x: number, y: number, radius: number): this {
    this.currentSteps.push({ type: 'circle', x, y, r: radius });
    this.autoFlushIfImmediate();
    return this;
  }

  rect(x: number, y: number, width: number, height: number): this {
    this.currentSteps.push({ type: 'rect', x, y, w: width, h: height });
    this.autoFlushIfImmediate();
    return this;
  }

  roundRect(x: number, y: number, width: number, height: number, radius: number): this {
    this.currentSteps.push({ type: 'roundRect', x, y, w: width, h: height, r: radius });
    this.autoFlushIfImmediate();
    return this;
  }

  poly(points: number[] | IPointData[], close: boolean = true): this {
    if (points.length === 0) return this;
    if (typeof points[0] === 'number') {
      const nums = points as number[];
      this.moveTo(nums[0], nums[1]);
      for (let i = 2; i < nums.length; i += 2) {
        this.lineTo(nums[i], nums[i + 1]);
      }
    } else {
      const pts = points as IPointData[];
      this.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) {
        this.lineTo(pts[i].x, pts[i].y);
      }
    }
    if (close) this.closePath();
    this.autoFlushIfImmediate();
    return this;
  }

  star(
    x: number,
    y: number,
    points: number,
    outerRadius: number,
    innerRadius: number = outerRadius * 0.5,
    rotation: number = 0
  ): this {
    const step = Math.PI / points;
    const coords: number[] = [];
    for (let i = 0; i < points * 2; i++) {
      const r = i % 2 === 0 ? outerRadius : innerRadius;
      const angle = i * step + rotation - Math.PI / 2;
      coords.push(x + Math.cos(angle) * r, y + Math.sin(angle) * r);
    }
    return this.poly(coords, true);
  }

  pieSlice(
    x: number,
    y: number,
    radius: number,
    startAngle: number,
    endAngle: number,
    innerRadius: number = 0
  ): this {
    if (innerRadius <= 0) {
      this.moveTo(x, y);
      this.arc(x, y, radius, startAngle, endAngle, false);
      this.closePath();
    } else {
      this.moveTo(x + Math.cos(startAngle) * innerRadius, y + Math.sin(startAngle) * innerRadius);
      this.lineTo(x + Math.cos(startAngle) * radius, y + Math.sin(startAngle) * radius);
      this.arc(x, y, radius, startAngle, endAngle, false);
      this.lineTo(x + Math.cos(endAngle) * innerRadius, y + Math.sin(endAngle) * innerRadius);
      this.arc(x, y, innerRadius, endAngle, startAngle, true);
      this.closePath();
    }
    this.autoFlushIfImmediate();
    return this;
  }

  private autoFlushIfImmediate(): void {
    // When using Pixi v7 beginFill/lineStyle, flush each completed shape cleanly
    if (this.activeFill || this.activeStroke) {
      this.flushCurrentPath();
    }
  }

  private flushCurrentPath(): void {
    if (this.currentSteps.length === 0) return;
    if (!this.activeFill && !this.activeStroke) return;

    this.commands.push({
      steps: [...this.currentSteps],
      fillStyle: this.activeFill ? { ...this.activeFill } : null,
      strokeStyle: this.activeStroke ? { ...this.activeStroke } : null,
      shadow: this.activeShadow ? { ...this.activeShadow } : null,
    });
    this.currentSteps = [];
  }

  private resolveFillOrStroke(
    ctx: CanvasRenderingContext2D,
    style: FillColor
  ): string | CanvasGradient {
    if (typeof style === 'string' || typeof style === 'number') {
      return colorToCss(style);
    }
    if (style.type === 'linear') {
      const grad = ctx.createLinearGradient(style.x0, style.y0, style.x1, style.y1);
      for (const stop of style.stops) {
        grad.addColorStop(stop.offset, stop.color);
      }
      return grad;
    }
    const grad = ctx.createRadialGradient(
      style.x0,
      style.y0,
      style.r0,
      style.x1,
      style.y1,
      style.r1
    );
    for (const stop of style.stops) {
      grad.addColorStop(stop.offset, stop.color);
    }
    return grad;
  }

  private traceSteps(ctx: CanvasRenderingContext2D, steps: PathStep[]): void {
    ctx.beginPath();
    for (const step of steps) {
      switch (step.type) {
        case 'moveTo':
          ctx.moveTo(step.x, step.y);
          break;
        case 'lineTo':
          ctx.lineTo(step.x, step.y);
          break;
        case 'arc':
          ctx.arc(step.x, step.y, step.r, step.startAngle, step.endAngle, step.counterclockwise);
          break;
        case 'quadraticCurveTo':
          ctx.quadraticCurveTo(step.cpx, step.cpy, step.x, step.y);
          break;
        case 'bezierCurveTo':
          ctx.bezierCurveTo(step.cp1x, step.cp1y, step.cp2x, step.cp2y, step.x, step.y);
          break;
        case 'circle':
          ctx.moveTo(step.x + step.r, step.y);
          ctx.arc(step.x, step.y, step.r, 0, Math.PI * 2);
          break;
        case 'rect':
          ctx.rect(step.x, step.y, step.w, step.h);
          break;
        case 'roundRect':
          ctx.roundRect(step.x, step.y, step.w, step.h, step.r);
          break;
        case 'closePath':
          ctx.closePath();
          break;
      }
    }
  }

  override containsPoint(worldPoint: IPointData): boolean {
    if (this.hitArea) {
      return super.containsPoint(worldPoint);
    }
    if (this.commands.length === 0) return false;

    const local = this.toLocal(worldPoint);
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) return false;

    for (const cmd of this.commands) {
      this.traceSteps(ctx, cmd.steps);
      if (ctx.isPointInPath(local.x, local.y)) {
        return true;
      }
    }
    return false;
  }

  render(ctx: CanvasRenderingContext2D, dpr: number): void {
    if (!this.visible || !this.renderable || this.worldAlpha <= 0) return;
    if (this.commands.length === 0) return;

    ctx.save();
    const m = this.worldTransform;
    ctx.setTransform(m.a * dpr, m.b * dpr, m.c * dpr, m.d * dpr, m.tx * dpr, m.ty * dpr);

    for (const cmd of this.commands) {
      this.traceSteps(ctx, cmd.steps);

      if (cmd.shadow) {
        ctx.shadowColor = cmd.shadow.color;
        ctx.shadowBlur = cmd.shadow.blur * dpr;
        ctx.shadowOffsetX = (cmd.shadow.offsetX ?? 0) * dpr;
        ctx.shadowOffsetY = (cmd.shadow.offsetY ?? 0) * dpr;
      } else {
        ctx.shadowColor = 'transparent';
        ctx.shadowBlur = 0;
        ctx.shadowOffsetX = 0;
        ctx.shadowOffsetY = 0;
      }

      if (cmd.fillStyle) {
        ctx.globalAlpha = this.worldAlpha * cmd.fillStyle.alpha;
        ctx.fillStyle = this.resolveFillOrStroke(ctx, cmd.fillStyle.color);
        ctx.fill();
      }

      // Reset shadow before stroke so strokes stay crisp
      if (cmd.shadow && cmd.fillStyle) {
        ctx.shadowColor = 'transparent';
        ctx.shadowBlur = 0;
      }

      if (cmd.strokeStyle) {
        ctx.globalAlpha = this.worldAlpha * cmd.strokeStyle.alpha;
        ctx.lineWidth = cmd.strokeStyle.width;
        ctx.lineCap = cmd.strokeStyle.cap;
        ctx.lineJoin = cmd.strokeStyle.join;
        ctx.strokeStyle = this.resolveFillOrStroke(ctx, cmd.strokeStyle.color);
        ctx.stroke();
      }
    }

    ctx.restore();
  }
}
