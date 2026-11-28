import type { SpinContext, SpinStateId } from '../SpinActions';

export interface SpinTransitionTarget {
  nextState: SpinStateId;
}

export abstract class SpinState {
  abstract readonly id: SpinStateId;

  abstract start(ctx: SpinContext): void;
  abstract update(deltaMS: number, ctx: SpinContext): SpinStateId | null;
  abstract exit(ctx: SpinContext): void;
}
