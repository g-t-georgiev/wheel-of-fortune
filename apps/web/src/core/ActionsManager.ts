export default class ActionsManager {
  #actions: Map<number, () => void> = new Map();

  setAction(action: number): Promise<void> {
    this.resolveAction(action);
    return new Promise<void>((resolve) => {
      this.#actions.set(action, resolve);
    });
  }

  resolveAction(action: number): void {
    this.#actions.get(action)?.();
    this.#actions.delete(action);
  }

  clearAll(): void {
    for (const resolve of this.#actions.values()) {
      resolve();
    }
    this.#actions.clear();
  }
}
