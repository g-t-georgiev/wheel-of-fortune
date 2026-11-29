import { Easing } from '../../engine';
import { SpinStateId, type SpinContext } from '../SpinActions';
import { SpinState } from './SpinState';

export class SpinStopState extends SpinState {
  readonly id = SpinStateId.STOP;
  private elapsedMs = 0;
  private startAngle = 0;
  private finalAngle = 0;
  private prevAngle = 0;
  private durationMs = 1450;

  start(ctx: SpinContext): void {
    this.elapsedMs = 0;
    this.startAngle = ctx.currentRotation;
    this.prevAngle = ctx.currentRotation;

    const twoPi = Math.PI * 2;
    const desiredMod = ctx.targetAngle ?? 0;
    const currentMod = ((ctx.currentRotation % twoPi) + twoPi) % twoPi;
    let deltaToTarget = (desiredMod - currentMod + twoPi) % twoPi;

    // Ensure enough remaining angular distance to match current velocity smoothly
    const minRemainingRad = ctx.isAnticipating ? Math.PI * 1.15 : Math.PI * 2.2;
    while (deltaToTarget < minRemainingRad) {
      deltaToTarget += twoPi;
    }

    this.finalAngle = this.startAngle + deltaToTarget;

    // Scale settle duration proportionally to angular distance & entry velocity
    const baseDuration = ctx.anticipationConfig.stopSettleDurationMs;
    const entryVel = Math.max(2.5, ctx.angularVelocity);
    const estimatedDuration = ((3 * deltaToTarget) / entryVel) * 1000;
    this.durationMs = Math.max(baseDuration, Math.min(2400, estimatedDuration));
  }

  update(deltaMS: number, ctx: SpinContext): SpinStateId | null {
    this.elapsedMs += deltaMS;
    const progress = Math.min(1, this.elapsedMs / Math.max(1, this.durationMs));
    const eased = Easing.easeOutCubic(progress);

    const nextAngle = this.startAngle + (this.finalAngle - this.startAngle) * eased;
    const step = nextAngle - this.prevAngle;
    this.prevAngle = nextAngle;

    ctx.angularVelocity = deltaMS > 0 ? (step / deltaMS) * 1000 : 0;
    ctx.onRotationTick(nextAngle, step);

    if (progress >= 1) {
      ctx.angularVelocity = 0;
      if (ctx.spinResult) {
        ctx.onWinnerSettled(ctx.spinResult.sectorIdx);
      }
      ctx.stopDeferred?.resolve();
      ctx.stopDeferred = null;
      return SpinStateId.IDLE;
    }

    return null;
  }

  exit(_ctx: SpinContext): void {
    // Settled in IDLE
  }
}
