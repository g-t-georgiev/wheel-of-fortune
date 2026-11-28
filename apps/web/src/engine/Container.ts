import { DisplayObject } from './DisplayObject';
import { Matrix, type IPointData } from './Math';

export class Container extends DisplayObject {
  public readonly children: DisplayObject[] = [];
  public sortableChildren: boolean = false;
  private _sortDirty: boolean = false;

  addChild<T extends DisplayObject[]>(...children: T): T[0] {
    for (const child of children) {
      if (child.parent === this) {
        const idx = this.children.indexOf(child);
        if (idx !== -1) this.children.splice(idx, 1);
      } else if (child.parent && child.parent instanceof Container) {
        child.parent.removeChild(child);
      }

      child.parent = this;
      this.children.push(child);
      this._sortDirty = true;
      child.emit('added', this);
    }
    return children[0];
  }

  addChildAt<T extends DisplayObject>(child: T, index: number): T {
    if (index < 0 || index > this.children.length) {
      throw new RangeError(`Container.addChildAt: index ${index} out of bounds.`);
    }
    if (child.parent && child.parent instanceof Container) {
      child.parent.removeChild(child);
    }
    child.parent = this;
    this.children.splice(index, 0, child);
    this._sortDirty = true;
    child.emit('added', this);
    return child;
  }

  removeChild<T extends DisplayObject[]>(...children: T): T[0] | null {
    let removed: DisplayObject | null = null;
    for (const child of children) {
      const idx = this.children.indexOf(child);
      if (idx !== -1) {
        this.children.splice(idx, 1);
        child.parent = null;
        child.emit('removed', this);
        removed = child;
      }
    }
    return removed as T[0] | null;
  }

  removeChildren(beginIndex: number = 0, endIndex: number = this.children.length): DisplayObject[] {
    const removed = this.children.splice(beginIndex, endIndex - beginIndex);
    for (const child of removed) {
      child.parent = null;
      child.emit('removed', this);
    }
    return removed;
  }

  getChildByLabel(label: string, deep: boolean = false): DisplayObject | null {
    for (const child of this.children) {
      if (child.label === label) return child;
      if (deep && child instanceof Container) {
        const nested = child.getChildByLabel(label, true);
        if (nested) return nested;
      }
    }
    return null;
  }

  sortChildren(): void {
    this.children.sort((a, b) => a.zIndex - b.zIndex);
    this._sortDirty = false;
  }

  override updateTransform(parentTransform?: Matrix, parentAlpha: number = 1): void {
    super.updateTransform(parentTransform, parentAlpha);
    if (this.sortableChildren && this._sortDirty) {
      this.sortChildren();
    }
    for (let i = 0; i < this.children.length; i++) {
      const child = this.children[i];
      if (child.visible) {
        child.updateTransform(this.worldTransform, this.worldAlpha);
      }
    }
  }

  override containsPoint(worldPoint: IPointData): boolean {
    if (this.hitArea) {
      return super.containsPoint(worldPoint);
    }

    for (let i = this.children.length - 1; i >= 0; i--) {
      const child = this.children[i];
      if (!child.visible || child.eventMode === 'none') continue;
      if (child.containsPoint(worldPoint)) {
        return true;
      }
    }

    return false;
  }

  hitTest(worldPoint: IPointData): DisplayObject | null {
    if (!this.visible || this.eventMode === 'none') return null;

    if (this.sortableChildren && this._sortDirty) {
      this.sortChildren();
    }

    for (let i = this.children.length - 1; i >= 0; i--) {
      const child = this.children[i];
      if (!child.visible || child.eventMode === 'none') continue;

      if (child instanceof Container) {
        const hit = child.hitTest(worldPoint);
        if (hit) return hit;
      }

      if (child.isInteractive() && child.containsPoint(worldPoint)) {
        return child;
      }
    }

    if (this.isInteractive() && this.containsPoint(worldPoint)) {
      return this;
    }

    return null;
  }

  render(ctx: CanvasRenderingContext2D, dpr: number): void {
    if (!this.visible || !this.renderable || this.worldAlpha <= 0) return;

    if (this.sortableChildren && this._sortDirty) {
      this.sortChildren();
    }

    for (let i = 0; i < this.children.length; i++) {
      const child = this.children[i];
      if (child.visible && child.renderable) {
        child.render(ctx, dpr);
      }
    }
  }

  override destroy(destroyChildren: boolean = false): void {
    if (destroyChildren) {
      for (const child of [...this.children]) {
        child.destroy();
      }
    }
    this.removeChildren();
    super.destroy();
  }
}
