import { EventEmitter } from './EventEmitter';
import {
  Circle,
  DEG_TO_RAD,
  Matrix,
  ObservablePoint,
  Point,
  RAD_TO_DEG,
  Rectangle,
  type IPointData,
} from './Math';

export type EventMode = 'none' | 'passive' | 'auto' | 'static' | 'dynamic';

export interface FederatedPointerEvent {
  type: string;
  target: DisplayObject;
  currentTarget: DisplayObject;
  global: Point;
  local: Point;
  nativeEvent: PointerEvent;
  stopPropagation: () => void;
  propagationStopped: boolean;
}

export type DisplayObjectEvents = {
  pointerover: (event: FederatedPointerEvent) => void;
  pointerout: (event: FederatedPointerEvent) => void;
  pointerenter: (event: FederatedPointerEvent) => void;
  pointerleave: (event: FederatedPointerEvent) => void;
  pointerdown: (event: FederatedPointerEvent) => void;
  pointerup: (event: FederatedPointerEvent) => void;
  pointermove: (event: FederatedPointerEvent) => void;
  pointertap: (event: FederatedPointerEvent) => void;
  click: (event: FederatedPointerEvent) => void;
  added: (parent: DisplayObject) => void;
  removed: (parent: DisplayObject) => void;
  [key: string]: (...args: any[]) => void;
};

export interface IHitArea {
  contains(x: number, y: number): boolean;
}

export abstract class DisplayObject extends EventEmitter<DisplayObjectEvents> {
  public label: string = '';
  public visible: boolean = true;
  public renderable: boolean = true;
  public alpha: number = 1;
  public worldAlpha: number = 1;
  public zIndex: number = 0;

  public eventMode: EventMode = 'auto';
  public cursor: string | null = null;
  public hitArea: IHitArea | Rectangle | Circle | null = null;

  public parent: DisplayObject | null = null;
  public readonly localTransform = new Matrix();
  public readonly worldTransform = new Matrix();

  public readonly position: ObservablePoint;
  public readonly scale: ObservablePoint;
  public readonly pivot: ObservablePoint;

  private _rotation: number = 0;
  protected _transformDirty: boolean = true;

  constructor() {
    super();
    const markDirty = () => {
      this._transformDirty = true;
    };
    this.position = new ObservablePoint(markDirty, 0, 0);
    this.scale = new ObservablePoint(markDirty, 1, 1);
    this.pivot = new ObservablePoint(markDirty, 0, 0);
  }

  get x(): number {
    return this.position.x;
  }

  set x(value: number) {
    this.position.x = value;
  }

  get y(): number {
    return this.position.y;
  }

  set y(value: number) {
    this.position.y = value;
  }

  get rotation(): number {
    return this._rotation;
  }

  set rotation(value: number) {
    if (this._rotation !== value) {
      this._rotation = value;
      this._transformDirty = true;
    }
  }

  get angle(): number {
    return this._rotation * RAD_TO_DEG;
  }

  set angle(value: number) {
    this.rotation = value * DEG_TO_RAD;
  }

  setPosition(x: number, y: number = x): this {
    this.position.set(x, y);
    return this;
  }

  setScale(x: number, y: number = x): this {
    this.scale.set(x, y);
    return this;
  }

  updateTransform(parentTransform?: Matrix, parentAlpha: number = 1): void {
    if (this._transformDirty) {
      this.localTransform.setTransform(
        this.position.x,
        this.position.y,
        this.pivot.x,
        this.pivot.y,
        this.scale.x,
        this.scale.y,
        this._rotation
      );
      this._transformDirty = false;
    }

    if (parentTransform) {
      this.worldTransform.copyFrom(parentTransform).append(this.localTransform);
    } else {
      this.worldTransform.copyFrom(this.localTransform);
    }

    this.worldAlpha = parentAlpha * this.alpha;
  }

  toLocal(worldPoint: IPointData, out: Point = new Point()): Point {
    this.updateWorldChain();
    return this.worldTransform.applyInverse(worldPoint, out);
  }

  toGlobal(localPoint: IPointData, out: Point = new Point()): Point {
    this.updateWorldChain();
    return this.worldTransform.apply(localPoint, out);
  }

  protected updateWorldChain(): void {
    const chain: DisplayObject[] = [this];
    let current = this.parent;
    while (current) {
      chain.push(current);
      current = current.parent;
    }
    for (let i = chain.length - 1; i >= 0; i--) {
      const node = chain[i];
      node.updateTransform(node.parent?.worldTransform, node.parent?.worldAlpha ?? 1);
    }
  }

  isInteractive(): boolean {
    return this.eventMode === 'static' || this.eventMode === 'dynamic';
  }

  containsPoint(worldPoint: IPointData): boolean {
    if (this.hitArea) {
      const local = this.toLocal(worldPoint);
      return this.hitArea.contains(local.x, local.y);
    }
    return false;
  }

  abstract render(ctx: CanvasRenderingContext2D, dpr: number): void;

  destroy(): void {
    this.removeAllListeners();
    this.parent = null;
  }
}
