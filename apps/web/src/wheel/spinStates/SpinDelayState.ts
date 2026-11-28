import gameConfig from '../../configs/gameConfig';
import { SpinStateId, type SpinContext } from '../SpinActions';
import { SpinState } from './SpinState';

export function shouldTriggerAnticipation(ctx: SpinContext): boolean {
  const result = ctx.spinResult;
  const cfg = ctx.anticipationConfig;
  if (!result || !cfg.enabled) return false;

  if (result.anticipation.trigger) return true;
  if (cfg.triggerSectorTypes.includes(result.sector.type)) return true;
  if (result.sector.type === 'cash' && result.sector.amount >= cfg.minCashAmount) return true;

  return false;
}

export class SpinDelayState extends SpinState {
  readonly id = SpinStateId.DELAY;
  private elapsedMs = 0;
  private startVel = 0;

  start(ctx: SpinContext): void {
    this.elapsedMs = 0;
    this.startVel = ctx.angularVelocity || gameConfig.spin.cruiseAngularVelocityRadPerSec;
  }

  update(deltaMS: number, ctx: SpinContext): SpinStateId | null {
    this.elapsedMs += deltaMS;
    const delayMs = ctx.anticipationConfig.delayDurationMs;
    const progress = Math.min(1, this.elapsedMs / Math.max(1, delayMs));

    const targetVel = this.startVel * 0.72;
    ctx.angularVelocity = this.startVel + (targetVel - this.startVel) * progress;

    const step = ctx.angularVelocity * (deltaMS / 1000);
    ctx.onRotationTick(ctx.currentRotation + step, step);

    if (progress >= 1) {
      return shouldTriggerAnticipation(ctx) ? SpinStateId.ANTICIPATION : SpinStateId.STOP;
    }

    return null;
  }

  exit(_ctx: SpinContext): void {
    // Transitioning to ANTICIPATION or STOP
  }
}
