import {
  SpinActionRegistry,
  SpinStateId,
  type SpinAction,
  type SpinContext,
} from './SpinActions';
import { SpinStateMachine } from './SpinStateMachine';

export class SpinsManager {
  private readonly actionRegistry = new SpinActionRegistry();
  private readonly machine: SpinStateMachine;

  constructor(private readonly context: SpinContext) {
    this.machine = new SpinStateMachine(this.context, this.actionRegistry);
  }

  get currentState(): SpinStateId {
    return this.machine.stateId;
  }

  addSpinAction(action: SpinAction<SpinContext>): () => void {
    return this.actionRegistry.register(action);
  }

  removeSpinAction(id: string): void {
    this.actionRegistry.unregisterById(id);
  }

  transitionTo(stateId: SpinStateId): void {
    this.machine.transitionTo(stateId);
  }

  update(deltaMS: number): void {
    this.machine.update(deltaMS);
  }

  reset(): void {
    this.machine.reset();
  }

  destroy(): void {
    this.machine.reset();
    this.actionRegistry.clear();
  }
}
