import gameConfig from '../../configs/gameConfig';
import { SpinStateId, type SpinContext } from '../SpinActions';
import { SpinState } from './SpinState';

export class SpinWithDataState extends SpinState {
  readonly id = SpinStateId.WITH_DATA;
  private elapsedMs = 0;

  start(ctx: SpinContext): void {
    this.elapsedMs = 0;
    if (ctx.spinResult) {
      const twoPi = Math.PI * 2;
      const sectorAngle = twoPi / ctx.sectorsCount;
      const desiredMod =
        (((-Math.PI / 2 - ctx.spinResult.sectorIdx * sectorAngle) % twoPi) + twoPi) % twoPi;
      const subtleJitter = (Math.random() - 0.5) * sectorAngle * 0.34;
      ctx.targetAngle = (desiredMod + subtleJitter + twoPi) % twoPi;
    }
  }

  update(deltaMS: number, ctx: SpinContext): SpinStateId | null {
    this.elapsedMs += deltaMS;
    const cruiseVel = gameConfig.spin.cruiseAngularVelocityRadPerSec;
    ctx.angularVelocity = cruiseVel;

    const step = ctx.angularVelocity * (deltaMS / 1000);
    ctx.onRotationTick(ctx.currentRotation + step, step);

    const minCruiseMs = 950;
    if (ctx.stopRequested && this.elapsedMs >= minCruiseMs) {
      return SpinStateId.DELAY;
    }

    return null;
  }

  exit(_ctx: SpinContext): void {
    // Transitioning to DELAY
  }
}
