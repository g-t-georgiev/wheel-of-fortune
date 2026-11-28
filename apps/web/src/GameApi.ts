import Action from './Actions';
import type { SoundManager } from './audio/SoundManager';
import { emitter, Game, type GameData } from './core';

export interface GameApiOptions {
  hostElement: HTMLElement;
  soundManager?: SoundManager;
}

/**
 * Main entry point for the Game component, exposing lifecycle & action dispatch
 * while isolating scene/rendering internals from Head & UI.
 */
export default class GameApi {
  #app: Game;
  #started = false;

  constructor(options: GameApiOptions) {
    this.#app = new Game({
      hostElement: options.hostElement,
      soundManager: options.soundManager,
    });
  }

  get gameData(): GameData {
    return this.#app.gameData;
  }

  get soundManager(): SoundManager {
    return this.#app.soundManager;
  }

  async bootstrap(): Promise<void> {
    await this.#app.load();

    emitter.once('preload:finished', () => {
      if (this.#started) return;
      this.#started = true;
      void this.#app.start();
    });
  }

  callAction(action: Action): void {
    this.#app.callActions(action);
  }

  async resetSession(): Promise<void> {
    await this.#app.resetSession();
  }

  resize(): void {
    this.#app.resize();
  }

  destroy(): void {
    this.#app.destroy();
  }
}
