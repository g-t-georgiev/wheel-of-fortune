import type { SectorType } from '@wheel/shared';
import type { Graphics } from '../engine';

export function drawSectorIcon(
  gfx: Graphics,
  type: SectorType,
  amount: number,
  x: number,
  y: number,
  size: number,
  accentColor: string
): void {
  const s = size;

  if (type === 'freeSpins') {
    gfx.beginFill('#FFFBEB', 0.95);
    gfx.lineStyle(1.5, '#B45309', 1);
    gfx.star(x, y, 5, s * 0.95, s * 0.45);
    gfx.endFill();
    gfx.lineStyle(0);
    return;
  }

  if (type === 'looseAll') {
    const r = s * 0.72;
    gfx.beginFill('#EF4444', 0.25);
    gfx.lineStyle(2.2, '#F87171', 1);
    gfx.circle(x, y, r);
    gfx.endFill();
    gfx.lineStyle(2.4, '#FCA5A5', 1, 'round', 'round');
    gfx.moveTo(x - r * 0.45, y - r * 0.45);
    gfx.lineTo(x + r * 0.45, y + r * 0.45);
    gfx.moveTo(x + r * 0.45, y - r * 0.45);
    gfx.lineTo(x - r * 0.45, y + r * 0.45);
    gfx.lineStyle(0);
    return;
  }

  if (type === 'multiplier') {
    // Stylized lightning / 2X diamond badge
    gfx.beginFill('#064E3B', 0.9);
    gfx.lineStyle(1.5, '#ECFDF5', 0.95);
    gfx.poly([
      x, y - s * 0.85,
      x + s * 0.75, y,
      x, y + s * 0.85,
      x - s * 0.75, y,
    ]);
    gfx.endFill();
    gfx.beginFill('#FDE047', 1);
    gfx.star(x, y, 4, s * 0.42, s * 0.18);
    gfx.endFill();
    gfx.lineStyle(0);
    return;
  }

  // Cash tiers: Gem for >= $1000, Cash Stack for >= $500, Gold Coin for < $500
  if (amount >= 1000) {
    // Faceted Diamond / Gem
    const w = s * 0.82;
    const h = s * 0.72;
    gfx.beginFill(amount >= 5000 ? '#38BDF8' : '#A7F3D0', 0.95);
    gfx.lineStyle(1.4, '#FFFFFF', 0.9);
    gfx.poly([
      x - w * 0.55, y - h * 0.65,
      x + w * 0.55, y - h * 0.65,
      x + w, y - h * 0.1,
      x, y + h,
      x - w, y - h * 0.1,
    ]);
    gfx.endFill();
    gfx.lineStyle(1, 'rgba(255,255,255,0.6)', 1);
    gfx.moveTo(x - w, y - h * 0.1);
    gfx.lineTo(x + w, y - h * 0.1);
    gfx.moveTo(x - w * 0.55, y - h * 0.65);
    gfx.lineTo(x, y + h);
    gfx.moveTo(x + w * 0.55, y - h * 0.65);
    gfx.lineTo(x, y + h);
    gfx.lineStyle(0);
    return;
  }

  if (amount >= 500) {
    // Banknote / Cash stack
    const bw = s * 1.35;
    const bh = s * 0.82;
    gfx.beginFill('#DCFCE7', 0.96);
    gfx.lineStyle(1.4, '#14532D', 0.9);
    gfx.roundRect(x - bw / 2, y - bh / 2, bw, bh, 2.5);
    gfx.endFill();
    gfx.beginFill('#16A34A', 0.9);
    gfx.circle(x, y, s * 0.22);
    gfx.endFill();
    gfx.lineStyle(0);
    return;
  }

  // Gold Coin
  const coinR = s * 0.68;
  gfx.beginFill('#FDE047', 1);
  gfx.lineStyle(1.5, accentColor === '#0F172A' ? '#92400E' : '#FEF9C3', 0.95);
  gfx.circle(x, y, coinR);
  gfx.endFill();
  gfx.lineStyle(1, '#B45309', 0.7);
  gfx.circle(x, y, coinR * 0.62);
  gfx.lineStyle(0);
}
