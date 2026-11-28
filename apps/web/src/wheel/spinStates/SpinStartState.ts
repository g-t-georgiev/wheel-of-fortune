import gameConfig from '../../configs/gameConfig';
import { Easing } from '../../engine';
import { SpinStateId, type SpinContext } from '../SpinActions';
import { SpinState } from './SpinState';

export class SpinStartState extends SpinState {
  readonly id = SpinStateId.START;
  private elapsedMs = 0;
  private startVelocity = 0;

  start(ctx: SpinContext): void {
    this.elapsedMs = 0;
    this.startVelocity = ctx.angularVelocity;
    ctx.isAnticipating = false;
    ctx.anticipationIntensity = 0;
    ctx.targetAngle = null;
  }

  update(deltaMS: number, ctx: SpinContext): SpinStateId | null {
    this.elapsedMs += deltaMS;
    const accelMs = gameConfig.spin.accelerationMs;
    const cruiseVel = gameConfig.spin.cruiseAngularVelocityRadPerSec;

    const progress = Math.min(1, this.elapsedMs / Math.max(1, accelMs));
    const eased = Easing.easeOutQuad(progress);
    ctx.angularVelocity = this.startVelocity + (cruiseVel - this.startVelocity) * eased;

    const step = ctx.angularVelocity * (deltaMS / 1000);
    ctx.onRotationTick(ctx.currentRotation + step, step);

    if (ctx.spinResult !== null && progress >= 0.65) {
      return SpinStateId.WITH_DATA;
    }

    return null;
  }

  exit(_ctx: SpinContext): void {
    // Ready to enter WITH_DATA
  }
}
