type EventHandler = (...args: any[]) => void;

export class EventEmitter<
  Events extends Record<string, EventHandler> = Record<string, EventHandler>,
> {
  private readonly listeners = new Map<keyof Events, Set<EventHandler>>();

  on<K extends keyof Events>(event: K, fn: Events[K]): this {
    let set = this.listeners.get(event);
    if (!set) {
      set = new Set();
      this.listeners.set(event, set);
    }
    set.add(fn as EventHandler);
    return this;
  }

  once<K extends keyof Events>(event: K, fn: Events[K]): this {
    const wrapper = ((...args: Parameters<Events[K]>) => {
      this.off(event, wrapper as Events[K]);
      fn(...args);
    }) as Events[K];
    return this.on(event, wrapper);
  }

  off<K extends keyof Events>(event: K, fn?: Events[K]): this {
    if (!fn) {
      this.listeners.delete(event);
      return this;
    }
    this.listeners.get(event)?.delete(fn as EventHandler);
    return this;
  }

  emit<K extends keyof Events>(event: K, ...args: Parameters<Events[K]>): boolean {
    const set = this.listeners.get(event);
    if (!set || set.size === 0) return false;
    for (const fn of [...set]) {
      fn(...args);
    }
    return true;
  }

  removeAllListeners(): this {
    this.listeners.clear();
    return this;
  }
}
