import {
  SpinActionRegistry,
  SpinStateId,
  type SpinContext,
} from './SpinActions';
import { SpinAnticipationState } from './spinStates/SpinAnticipationState';
import { SpinDelayState } from './spinStates/SpinDelayState';
import { SpinStartState } from './spinStates/SpinStartState';
import { SpinState } from './spinStates/SpinState';
import { SpinStopState } from './spinStates/SpinStopState';
import { SpinWithDataState } from './spinStates/SpinWithDataState';

class SpinIdleState extends SpinState {
  readonly id = SpinStateId.IDLE;
  start(): void {}
  update(): SpinStateId | null {
    return null;
  }
  exit(): void {}
}

export class SpinStateMachine {
  private readonly states: Map<SpinStateId, SpinState>;
  private currentState: SpinState;

  constructor(
    private readonly context: SpinContext,
    public readonly actions: SpinActionRegistry = new SpinActionRegistry()
  ) {
    this.states = new Map<SpinStateId, SpinState>([
      [SpinStateId.IDLE, new SpinIdleState()],
      [SpinStateId.START, new SpinStartState()],
      [SpinStateId.WITH_DATA, new SpinWithDataState()],
      [SpinStateId.DELAY, new SpinDelayState()],
      [SpinStateId.ANTICIPATION, new SpinAnticipationState()],
      [SpinStateId.STOP, new SpinStopState()],
    ]);
    this.currentState = this.states.get(SpinStateId.IDLE)!;
  }

  get stateId(): SpinStateId {
    return this.currentState.id;
  }

  transitionTo(nextId: SpinStateId): void {
    const prevState = this.currentState;
    if (prevState.id === nextId && nextId === SpinStateId.IDLE) return;

    prevState.exit(this.context);
    this.actions.dispatch(prevState.id, 'end', this.context);

    const nextState = this.states.get(nextId);
    if (!nextState) {
      throw new Error(`Unknown spin state: ${nextId}`);
    }

    this.currentState = nextState;
    this.actions.dispatch(nextState.id, 'start', this.context);
    nextState.start(this.context);
  }

  update(deltaMS: number): void {
    const nextId = this.currentState.update(deltaMS, this.context);
    if (nextId && nextId !== this.currentState.id) {
      this.transitionTo(nextId);
    }
  }

  reset(): void {
    this.context.stopRequested = false;
    this.context.spinResult = null;
    this.context.isAnticipating = false;
    this.context.anticipationIntensity = 0;
    this.context.angularVelocity = 0;
    this.context.stopDeferred?.resolve();
    this.context.stopDeferred = null;
    this.transitionTo(SpinStateId.IDLE);
  }
}
