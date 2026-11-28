import type { AnticipationRuleConfig, SpinResult } from '@wheel/shared';
import type { Deferred } from '../utils';

export enum SpinStateId {
  IDLE = 'IDLE',
  START = 'START',
  WITH_DATA = 'WITH_DATA',
  DELAY = 'DELAY',
  ANTICIPATION = 'ANTICIPATION',
  STOP = 'STOP',
}

export type SpinStatePhase = 'start' | 'end';

export interface SpinContext {
  sectorsCount: number;
  currentRotation: number;
  angularVelocity: number;
  spinResult: SpinResult | null;
  stopRequested: boolean;
  isAnticipating: boolean;
  anticipationIntensity: number;
  anticipationConfig: AnticipationRuleConfig;
  stopDeferred: Deferred<void> | null;
  targetAngle: number | null;
  onRotationTick: (newRotation: number, angularStep: number) => void;
  onWinnerSettled: (sectorIdx: number) => void;
}

export interface SpinAction<TContext = SpinContext> {
  id?: string;
  state: SpinStateId;
  phase: SpinStatePhase;
  predicate?: (ctx: TContext) => boolean;
  callback: (ctx: TContext) => void;
}

export class SpinActionRegistry {
  private readonly actions: SpinAction<SpinContext>[] = [];

  register(action: SpinAction<SpinContext>): () => void {
    this.actions.push(action);
    return () => {
      const idx = this.actions.indexOf(action);
      if (idx !== -1) this.actions.splice(idx, 1);
    };
  }

  unregisterById(id: string): void {
    for (let i = this.actions.length - 1; i >= 0; i--) {
      if (this.actions[i].id === id) {
        this.actions.splice(i, 1);
      }
    }
  }

  dispatch(state: SpinStateId, phase: SpinStatePhase, ctx: SpinContext): void {
    for (const action of [...this.actions]) {
      if (action.state !== state || action.phase !== phase) continue;
      if (action.predicate && !action.predicate(ctx)) continue;
      action.callback(ctx);
    }
  }

  clear(): void {
    this.actions.length = 0;
  }
}
