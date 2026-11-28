type EventHandler = {
  context?: unknown;
  handler: (...args: any[]) => any;
};

const noopCleanup = (): boolean => false;
const noopCancel = (): void => {};

export type RevocablePromise<T = unknown[]> = {
  promise: Promise<T>;
  cancel: (reason?: string) => void;
};

export class EventEmitter {
  #eventsMap: Map<string, Set<EventHandler>> = new Map();

  on(event: string, handler: EventHandler['handler'], context?: unknown): () => boolean {
    if (!this.#eventsMap.has(event)) {
      this.#eventsMap.set(event, new Set());
    }
    this.#eventsMap.get(event)!.add({ context, handler });
    return () => this.off(event, handler);
  }

  once(event: string, handler: EventHandler['handler'], context?: unknown): () => boolean {
    let cleanup: () => boolean = noopCleanup;
    const wrapper = (...args: any[]) => {
      cleanup();
      handler.apply(context, args);
    };
    cleanup = this.on(event, wrapper, context);
    return cleanup;
  }

  waitForEvent<T = unknown[]>(event: string): RevocablePromise<T> {
    let cancelFn: () => void = noopCancel;
    const promise = new Promise<T>((resolve) => {
      cancelFn = this.once(event, (...args) => resolve(args as unknown as T));
    });
    return {
      promise,
      cancel(reason?: string) {
        cancelFn();
        if (reason) {
          console.warn(`Promise for event ${event} was cancelled: ${reason}`);
        }
      },
    };
  }

  off(event: string, fn: EventHandler['handler']): boolean {
    const entries = this.#eventsMap.get(event);
    if (!entries) return false;
    const match = Array.from(entries).find((entry) => Object.is(entry.handler, fn));
    return !!match && entries.delete(match);
  }

  clearAll(): void {
    this.#eventsMap.clear();
  }

  emit(event: string, ...args: any[]): void {
    const entries = this.#eventsMap.get(event);
    if (!entries || entries.size === 0) return;
    for (const { context, handler } of Array.from(entries)) {
      if (context) {
        handler.apply(context, args);
      } else {
        handler(...args);
      }
    }
  }
}

const emitter = new EventEmitter();
export default emitter;
