import Action from '../Actions';
import { SoundManager } from '../audio/SoundManager';
import { Application } from '../engine';
import { Client, RequestType } from './client';
import { GameData } from './GameData';
import ScenesManager from './ScenesManager';
import type { SceneProps } from './types';

export interface GameOptions {
  hostElement: HTMLElement;
  soundManager?: SoundManager;
}

export class Game {
  public readonly app = new Application();
  public readonly soundManager: SoundManager;

  #sceneManager!: ScenesManager;
  #client!: Client;
  #gameData!: GameData;
  #stageContext!: SceneProps;
  #hostElement: HTMLElement;
  #resizeObserver: ResizeObserver | null = null;
  #transitioning = false;

  constructor(options: GameOptions) {
    this.#hostElement = options.hostElement;
    this.soundManager = options.soundManager ?? new SoundManager();
    this.#client = new Client();
  }

  get gameData(): GameData {
    return this.#gameData;
  }

  get canvas(): HTMLCanvasElement {
    return this.app.canvas;
  }

  async load(): Promise<void> {
    await this.app.init({
      resizeTo: this.#hostElement,
      backgroundAlpha: 0,
      antialias: true,
      resolution: Math.min(window.devicePixelRatio || 1, 2),
    });

    this.app.canvas.className = 'wheel-canvas';
    this.app.canvas.setAttribute('aria-label', 'Interactive Wheel of Fortune');
    this.#hostElement.appendChild(this.app.canvas);

    this.#sceneManager = new ScenesManager(this.app.stage);

    const initResponse = await this.#client.request(RequestType.Default, {});
    this.#gameData = new GameData(initResponse);

    this.#stageContext = {
      app: this.app,
      ticker: this.app.ticker,
      client: this.#client,
      gameData: this.#gameData,
      soundManager: this.soundManager,
    };

    this.app.ticker.add((ticker) => {
      this.#sceneManager.update(ticker.deltaMS);
    });

    this.#resizeObserver = new ResizeObserver(() => {
      this.resize();
    });
    this.#resizeObserver.observe(this.#hostElement);

    await this.#sceneManager.switchScene('Preload', this.#stageContext, {
      deletePrevious: false,
      overlayTransition: false,
    });
  }

  async start(): Promise<void> {
    if (this.#transitioning) return;
    this.#transitioning = true;
    try {
      await this.#sceneManager.switchScene('Main', this.#stageContext, {
        deletePrevious: true,
        overlayTransition: true,
      });
    } finally {
      this.#transitioning = false;
    }
  }

  async resetSession(): Promise<void> {
    const resetResponse = await this.#client.request(RequestType.Reset, {});
    this.#gameData.applySessionReset(resetResponse);
    await this.#sceneManager.switchScene('Main', this.#stageContext, {
      deletePrevious: true,
      overlayTransition: false,
    });
  }

  callActions(action: number): void {
    const { currentScene } = this.#sceneManager;
    try {
      currentScene?.actionsHandler(Action[action]);
    } catch (err) {
      console.warn('Failed to dispatch action to scene:', err);
    }
  }

  resize = (): void => {
    this.#sceneManager?.resize(this.app.screen.width, this.app.screen.height);
  };

  destroy(): void {
    this.#resizeObserver?.disconnect();
    this.#sceneManager?.destroy();
    this.app.destroy(true);
  }
}
