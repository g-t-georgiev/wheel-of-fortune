import { Container } from './Container';
import { Graphics } from './Graphics';
import type { Ticker } from './Ticker';

interface ParticleItem {
  gfx: Graphics;
  vx: number;
  vy: number;
  gravity: number;
  spin: number;
  life: number;
  maxLife: number;
  active: boolean;
}

export interface BurstOptions {
  x: number;
  y: number;
  count?: number;
  colors?: string[];
  speed?: number;
}

export class ParticleEmitter extends Container {
  private readonly pool: ParticleItem[] = [];

  constructor(
    private readonly ticker: Ticker,
    poolSize: number = 96
  ) {
    super();
    this.label = 'particle-emitter';
    this.eventMode = 'none';

    for (let i = 0; i < poolSize; i++) {
      const gfx = new Graphics();
      gfx.visible = false;
      this.addChild(gfx);
      this.pool.push({
        gfx,
        vx: 0,
        vy: 0,
        gravity: 0.25,
        spin: 0,
        life: 0,
        maxLife: 1,
        active: false,
      });
    }

    this.ticker.add(this.update, this);
  }

  burst(options: BurstOptions): void {
    const count = options.count ?? 44;
    const speed = options.speed ?? 6;
    const colors = options.colors ?? ['#F59E0B', '#FDE047', '#10B981', '#F8FAFC', '#38BDF8'];

    let spawned = 0;
    for (const item of this.pool) {
      if (item.active) continue;
      if (spawned >= count) break;

      const angle = Math.random() * Math.PI * 2;
      const velocity = speed * (0.45 + Math.random() * 0.9);
      const size = 4 + Math.random() * 5;
      const color = colors[spawned % colors.length];

      item.gfx.clear();
      item.gfx.beginFill(color, 1);
      if (spawned % 3 === 0) {
        item.gfx.star(0, 0, 5, size, size * 0.45);
      } else if (spawned % 2 === 0) {
        item.gfx.roundRect(-size / 2, -size / 3, size, size * 0.66, 1.5);
      } else {
        item.gfx.circle(0, 0, size * 0.45);
      }
      item.gfx.endFill();

      item.gfx.position.set(options.x, options.y);
      item.gfx.alpha = 1;
      item.gfx.scale.set(1, 1);
      item.gfx.rotation = Math.random() * Math.PI * 2;
      item.gfx.visible = true;

      item.vx = Math.cos(angle) * velocity;
      item.vy = Math.sin(angle) * velocity - 1.8;
      item.gravity = 0.16 + Math.random() * 0.08;
      item.spin = (Math.random() - 0.5) * 0.22;
      item.life = 0;
      item.maxLife = 45 + Math.random() * 35;
      item.active = true;
      spawned++;
    }
  }

  private readonly update = (ticker: Ticker): void => {
    const dt = ticker.deltaTime;
    for (const item of this.pool) {
      if (!item.active) continue;

      item.life += dt;
      if (item.life >= item.maxLife) {
        item.active = false;
        item.gfx.visible = false;
        continue;
      }

      const progress = item.life / item.maxLife;
      item.vy += item.gravity * dt;
      item.vx *= Math.pow(0.985, dt);
      item.gfx.x += item.vx * dt;
      item.gfx.y += item.vy * dt;
      item.gfx.rotation += item.spin * dt;
      item.gfx.alpha = 1 - progress * progress;
      const scale = 1 - progress * 0.35;
      item.gfx.scale.set(scale, scale);
    }
  };

  override destroy(destroyChildren: boolean = true): void {
    this.ticker.remove(this.update, this);
    super.destroy(destroyChildren);
  }
}
