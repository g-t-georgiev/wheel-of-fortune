import gameConfig from '../../configs/gameConfig';
import { Easing } from '../../engine';
import { SpinStateId, type SpinContext } from '../SpinActions';
import { SpinState } from './SpinState';

export class SpinAnticipationState extends SpinState {
  readonly id = SpinStateId.ANTICIPATION;
  private elapsedMs = 0;
  private startVel = 0;

  start(ctx: SpinContext): void {
    this.elapsedMs = 0;
    this.startVel = ctx.angularVelocity;
    ctx.isAnticipating = true;
    ctx.anticipationIntensity = ctx.spinResult?.anticipation.intensity ?? 0.85;
  }

  update(deltaMS: number, ctx: SpinContext): SpinStateId | null {
    this.elapsedMs += deltaMS;
    const durationMs = ctx.anticipationConfig.anticipationDurationMs;
    const progress = Math.min(1, this.elapsedMs / Math.max(1, durationMs));
    const eased = Easing.easeOutQuad(progress);

    const floorVel = gameConfig.spin.anticipationSpeedRadPerSec;
    ctx.angularVelocity = this.startVel + (floorVel - this.startVel) * eased;

    const step = ctx.angularVelocity * (deltaMS / 1000);
    ctx.onRotationTick(ctx.currentRotation + step, step);

    if (progress >= 1) {
      return SpinStateId.STOP;
    }

    return null;
  }

  exit(ctx: SpinContext): void {
    ctx.isAnticipating = false;
    ctx.anticipationIntensity = 0;
  }
}
