import { Container } from '../engine';
import ActionsManager from './ActionsManager';
import StatesManager from './StatesManager';
import type { SceneProps } from './types';

export abstract class Scene {
  public readonly view = new Container();
  protected stateMachine: StatesManager;
  #actionsManager: ActionsManager;

  constructor(protected props: SceneProps) {
    this.view.label = this.constructor.name;
    this.stateMachine = new StatesManager();
    this.#actionsManager = new ActionsManager();
    this.initStates();
  }

  abstract load(): Promise<unknown>;
  abstract unload(): Promise<unknown>;
  abstract resize(width: number, height: number): void;
  abstract update(deltaMS: number): void;

  protected abstract initStates(): void;
  abstract actionsHandler(action: string): void;
  protected abstract skipHandler(): void;

  start(): void {
    void this.stateMachine.restart(0);
  }

  setAction(action: number): Promise<void> {
    return this.#actionsManager.setAction(action);
  }

  resolveAction(action: number): void {
    this.#actionsManager.resolveAction(action);
  }

  destroy(): void {
    this.stateMachine.stop();
    this.#actionsManager.clearAll();
    this.view.destroy(true);
  }
}

export default Scene;
