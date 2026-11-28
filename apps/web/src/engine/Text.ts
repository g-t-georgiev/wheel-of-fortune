import { DisplayObject } from './DisplayObject';
import { ObservablePoint } from './Math';

export interface TextStyleOptions {
  fontFamily?: string;
  fontSize?: number;
  fontWeight?: string | number;
  fontStyle?: 'normal' | 'italic';
  fill?: string;
  stroke?: string;
  strokeWidth?: number;
  align?: CanvasTextAlign;
  baseline?: CanvasTextBaseline;
  letterSpacing?: number;
  dropShadow?: {
    color?: string;
    blur?: number;
    offsetX?: number;
    offsetY?: number;
  };
}

export class TextStyle {
  public fontFamily: string;
  public fontSize: number;
  public fontWeight: string | number;
  public fontStyle: 'normal' | 'italic';
  public fill: string;
  public stroke?: string;
  public strokeWidth: number;
  public align: CanvasTextAlign;
  public baseline: CanvasTextBaseline;
  public letterSpacing: number;
  public dropShadow?: {
    color: string;
    blur: number;
    offsetX: number;
    offsetY: number;
  };

  constructor(options: TextStyleOptions = {}) {
    this.fontFamily = options.fontFamily ?? 'Plus Jakarta Sans, sans-serif';
    this.fontSize = options.fontSize ?? 16;
    this.fontWeight = options.fontWeight ?? 600;
    this.fontStyle = options.fontStyle ?? 'normal';
    this.fill = options.fill ?? '#FFFFFF';
    this.stroke = options.stroke;
    this.strokeWidth = options.strokeWidth ?? 0;
    this.align = options.align ?? 'center';
    this.baseline = options.baseline ?? 'middle';
    this.letterSpacing = options.letterSpacing ?? 0;
    if (options.dropShadow) {
      this.dropShadow = {
        color: options.dropShadow.color ?? 'rgba(0,0,0,0.45)',
        blur: options.dropShadow.blur ?? 4,
        offsetX: options.dropShadow.offsetX ?? 0,
        offsetY: options.dropShadow.offsetY ?? 2,
      };
    }
  }

  toFontString(): string {
    return `${this.fontStyle} ${this.fontWeight} ${this.fontSize}px ${this.fontFamily}`;
  }
}

export interface TextOptions {
  text: string;
  style?: TextStyleOptions | TextStyle;
}

export class Text extends DisplayObject {
  public text: string;
  public style: TextStyle;
  public readonly anchor: ObservablePoint;

  constructor(options: TextOptions | string, styleOptions?: TextStyleOptions | TextStyle) {
    super();
    if (typeof options === 'string') {
      this.text = options;
      this.style = styleOptions instanceof TextStyle ? styleOptions : new TextStyle(styleOptions);
    } else {
      this.text = options.text;
      this.style =
        options.style instanceof TextStyle ? options.style : new TextStyle(options.style);
    }
    this.anchor = new ObservablePoint(() => {}, 0.5, 0.5);
  }

  render(ctx: CanvasRenderingContext2D, dpr: number): void {
    if (!this.visible || !this.renderable || this.worldAlpha <= 0 || !this.text) return;

    ctx.save();
    const m = this.worldTransform;
    ctx.setTransform(m.a * dpr, m.b * dpr, m.c * dpr, m.d * dpr, m.tx * dpr, m.ty * dpr);
    ctx.globalAlpha = this.worldAlpha;

    ctx.font = this.style.toFontString();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const lines = this.text.split('\n');
    const lineHeight = this.style.fontSize * 1.15;
    const totalHeight = lines.length * lineHeight;

    let maxWidth = 0;
    for (const line of lines) {
      maxWidth = Math.max(maxWidth, ctx.measureText(line).width);
    }

    const offsetX = (0.5 - this.anchor.x) * maxWidth;
    const offsetY = (0.5 - this.anchor.y) * totalHeight;

    if (this.style.dropShadow) {
      ctx.shadowColor = this.style.dropShadow.color;
      ctx.shadowBlur = this.style.dropShadow.blur * dpr;
      ctx.shadowOffsetX = this.style.dropShadow.offsetX * dpr;
      ctx.shadowOffsetY = this.style.dropShadow.offsetY * dpr;
    }

    for (let i = 0; i < lines.length; i++) {
      const y = offsetY - totalHeight / 2 + lineHeight * (i + 0.5);
      if (this.style.stroke && this.style.strokeWidth > 0) {
        ctx.lineWidth = this.style.strokeWidth;
        ctx.strokeStyle = this.style.stroke;
        ctx.lineJoin = 'round';
        ctx.strokeText(lines[i], offsetX, y);
      }
      ctx.fillStyle = this.style.fill;
      ctx.fillText(lines[i], offsetX, y);
    }

    ctx.restore();
  }
}
