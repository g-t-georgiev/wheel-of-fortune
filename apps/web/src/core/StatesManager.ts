export type StateCallback = () => Promise<void | number>;

export interface States {
  [key: number]: StateCallback;
}

export default class StatesManager {
  #states: Map<number, StateCallback> = new Map();
  #currentState: number = 0;
  #hasUnresolvedState: boolean = false;
  #aborted: boolean = false;
  #runGeneration: number = 0;

  get currentState(): number {
    return this.#currentState;
  }

  setStates(states: Record<number, StateCallback>): Map<number, StateCallback> {
    this.#states.clear();
    const entries = Object.entries(states);
    entries.sort((a, b) => Number(a[0]) - Number(b[0]));
    for (const [id, state] of entries) {
      this.#states.set(Number(id), state);
    }
    return this.#states;
  }

  async execute(stateId: number = 0): Promise<void> {
    if (this.#hasUnresolvedState || this.#aborted) return;
    const state = this.#states.get(stateId);
    if (!state) return;

    const generation = this.#runGeneration;
    this.#currentState = stateId;
    this.#hasUnresolvedState = true;

    const nextStateId = await state();

    if (this.#aborted || generation !== this.#runGeneration) {
      this.#hasUnresolvedState = false;
      return;
    }

    this.#hasUnresolvedState = false;

    if (nextStateId !== undefined && this.#states.has(nextStateId)) {
      await this.execute(nextStateId);
      return;
    }

    const sequentialNext = this.#currentState + 1;
    if (this.#states.has(sequentialNext)) {
      await this.execute(sequentialNext);
    }
  }

  stop(): void {
    this.#aborted = true;
    this.#runGeneration += 1;
    this.#hasUnresolvedState = false;
  }

  restart(stateId: number = 0): Promise<void> {
    this.#aborted = false;
    this.#runGeneration += 1;
    this.#hasUnresolvedState = false;
    return this.execute(stateId);
  }
}
