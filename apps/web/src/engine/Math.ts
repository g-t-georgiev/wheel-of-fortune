export interface IPointData {
  x: number;
  y: number;
}

export class Point implements IPointData {
  constructor(
    public x: number = 0,
    public y: number = 0
  ) {}

  set(x: number = 0, y: number = x): this {
    this.x = x;
    this.y = y;
    return this;
  }

  copyFrom(p: IPointData): this {
    this.x = p.x;
    this.y = p.y;
    return this;
  }

  clone(): Point {
    return new Point(this.x, this.y);
  }
}

export class ObservablePoint implements IPointData {
  private _x: number;
  private _y: number;
  private readonly onChange: () => void;

  constructor(onChange: () => void, x: number = 0, y: number = 0) {
    this.onChange = onChange;
    this._x = x;
    this._y = y;
  }

  get x(): number {
    return this._x;
  }

  set x(value: number) {
    if (this._x !== value) {
      this._x = value;
      this.onChange();
    }
  }

  get y(): number {
    return this._y;
  }

  set y(value: number) {
    if (this._y !== value) {
      this._y = value;
      this.onChange();
    }
  }

  set(x: number = 0, y: number = x): this {
    if (this._x !== x || this._y !== y) {
      this._x = x;
      this._y = y;
      this.onChange();
    }
    return this;
  }

  copyFrom(p: IPointData): this {
    return this.set(p.x, p.y);
  }
}

export class Rectangle {
  constructor(
    public x: number = 0,
    public y: number = 0,
    public width: number = 0,
    public height: number = 0
  ) {}

  contains(x: number, y: number): boolean {
    return x >= this.x && x <= this.x + this.width && y >= this.y && y <= this.y + this.height;
  }

  clone(): Rectangle {
    return new Rectangle(this.x, this.y, this.width, this.height);
  }
}

export class Circle {
  constructor(
    public x: number = 0,
    public y: number = 0,
    public radius: number = 0
  ) {}

  contains(x: number, y: number): boolean {
    const dx = x - this.x;
    const dy = y - this.y;
    return dx * dx + dy * dy <= this.radius * this.radius;
  }
}

/**
 * 2D Affine transformation matrix:
 * | a  c  tx |
 * | b  d  ty |
 * | 0  0  1  |
 */
export class Matrix {
  constructor(
    public a: number = 1,
    public b: number = 0,
    public c: number = 0,
    public d: number = 1,
    public tx: number = 0,
    public ty: number = 0
  ) {}

  static get IDENTITY(): Matrix {
    return new Matrix();
  }

  identity(): this {
    this.a = 1;
    this.b = 0;
    this.c = 0;
    this.d = 1;
    this.tx = 0;
    this.ty = 0;
    return this;
  }

  setTransform(
    x: number,
    y: number,
    pivotX: number,
    pivotY: number,
    scaleX: number,
    scaleY: number,
    rotation: number
  ): this {
    const cos = Math.cos(rotation);
    const sin = Math.sin(rotation);

    this.a = cos * scaleX;
    this.b = sin * scaleX;
    this.c = -sin * scaleY;
    this.d = cos * scaleY;

    this.tx = x - (pivotX * this.a + pivotY * this.c);
    this.ty = y - (pivotX * this.b + pivotY * this.d);
    return this;
  }

  append(matrix: Matrix): this {
    const a1 = this.a;
    const b1 = this.b;
    const c1 = this.c;
    const d1 = this.d;

    this.a = matrix.a * a1 + matrix.b * c1;
    this.b = matrix.a * b1 + matrix.b * d1;
    this.c = matrix.c * a1 + matrix.d * c1;
    this.d = matrix.c * b1 + matrix.d * d1;
    this.tx = matrix.tx * a1 + matrix.ty * c1 + this.tx;
    this.ty = matrix.tx * b1 + matrix.ty * d1 + this.ty;
    return this;
  }

  copyFrom(matrix: Matrix): this {
    this.a = matrix.a;
    this.b = matrix.b;
    this.c = matrix.c;
    this.d = matrix.d;
    this.tx = matrix.tx;
    this.ty = matrix.ty;
    return this;
  }

  apply(pos: IPointData, out: Point = new Point()): Point {
    out.x = this.a * pos.x + this.c * pos.y + this.tx;
    out.y = this.b * pos.x + this.d * pos.y + this.ty;
    return out;
  }

  applyInverse(pos: IPointData, out: Point = new Point()): Point {
    const det = this.a * this.d - this.b * this.c;
    if (Math.abs(det) < 1e-12) {
      return out.set(0, 0);
    }
    const dx = pos.x - this.tx;
    const dy = pos.y - this.ty;
    out.x = (this.d * dx - this.c * dy) / det;
    out.y = (this.a * dy - this.b * dx) / det;
    return out;
  }
}

export const DEG_TO_RAD = Math.PI / 180;
export const RAD_TO_DEG = 180 / Math.PI;

export function degToRad(deg: number): number {
  return deg * DEG_TO_RAD;
}

export function radToDeg(rad: number): number {
  return rad * RAD_TO_DEG;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function lerp(start: number, end: number, t: number): number {
  return start + (end - start) * t;
}
