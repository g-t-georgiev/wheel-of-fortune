import type { Container } from '../engine';
import type { ConstructorType } from '../types';
import Scene from './Scene';
import type { SceneProps } from './types';

type SceneFactoryMap = Record<string, ConstructorType<typeof Scene>>;

export interface SwitchSceneOptions {
  deletePrevious?: boolean;
  /**
   * When true, the incoming scene is loaded and mounted underneath the current scene
   * so both scenes exist simultaneously on the scene graph while the outgoing scene
   * plays its animated hide/reveal transition.
   */
  overlayTransition?: boolean;
}

export default class ScenesManager {
  #currentScene?: Scene;
  #sceneFactories: SceneFactoryMap;
  #sceneInstances: Map<string, Scene> = new Map();

  constructor(private readonly stage: Container) {
    this.stage.sortableChildren = true;
    this.#sceneFactories = ScenesManager.importScenesAsFactories();
  }

  get currentScene(): Scene | undefined {
    return this.#currentScene;
  }

  private static importScenesAsFactories(): SceneFactoryMap {
    const sceneModules = import.meta.glob('/src/scenes/*.ts', {
      eager: true,
    }) as Record<string, { default: ConstructorType<typeof Scene> }>;

    return Object.entries(sceneModules).reduce((acc, [filePath, mod]) => {
      const fileName = filePath.split('/').pop()?.split('.')[0];
      if (!fileName) {
        throw new Error(`Failed to parse scene filename from "${filePath}"`);
      }
      acc[fileName] = mod.default;
      return acc;
    }, {} as SceneFactoryMap);
  }

  async switchScene(
    sceneName: string,
    props: SceneProps,
    options: SwitchSceneOptions = {}
  ): Promise<void> {
    const { deletePrevious = false, overlayTransition = false } = options;
    const outgoingScene = this.#currentScene;

    if (!overlayTransition) {
      await this.removeScene(outgoingScene, deletePrevious);
      this.#currentScene = undefined;

      const nextScene = this.resolveOrCreateScene(sceneName, props);
      nextScene.view.zIndex = 0;
      this.stage.addChild(nextScene.view);
      this.#currentScene = nextScene;

      await nextScene.load();
      nextScene.resize(props.app.screen.width, props.app.screen.height);
      nextScene.start();
      return;
    }

    // Simultaneous transition: mount incoming scene underneath outgoing scene
    const nextScene = this.resolveOrCreateScene(sceneName, props);
    nextScene.view.zIndex = 0;
    if (outgoingScene) {
      outgoingScene.view.zIndex = 10;
    }

    this.stage.addChild(nextScene.view);
    this.stage.sortChildren();

    await nextScene.load();
    nextScene.resize(props.app.screen.width, props.app.screen.height);

    // Outgoing scene animates away, revealing the already-rendered nextScene underneath
    if (outgoingScene) {
      await this.removeScene(outgoingScene, deletePrevious);
    }

    this.#currentScene = nextScene;
    nextScene.start();
  }

  update(deltaMS: number): void {
    for (const childScene of this.#sceneInstances.values()) {
      if (childScene.view.parent === this.stage && childScene.view.visible) {
        childScene.update(deltaMS);
      }
    }
  }

  resize(width: number, height: number): void {
    for (const childScene of this.#sceneInstances.values()) {
      if (childScene.view.parent === this.stage) {
        childScene.resize(width, height);
      }
    }
  }

  private resolveOrCreateScene(sceneName: string, props: SceneProps): Scene {
    const cached = this.#sceneInstances.get(sceneName);
    if (cached) return cached;

    const SceneCtor = this.#sceneFactories[sceneName];
    if (!SceneCtor) {
      throw new Error(`Scene "${sceneName}" is not registered.`);
    }

    const scene = new SceneCtor(props);
    if (!(scene instanceof Scene)) {
      throw new TypeError(`Invalid scene instance for "${sceneName}".`);
    }

    this.#sceneInstances.set(sceneName, scene);
    return scene;
  }

  private async removeScene(scene: Scene | undefined, destroy: boolean): Promise<void> {
    if (!scene) return;
    await scene.unload();
    this.stage.removeChild(scene.view);
    if (destroy) {
      scene.destroy();
      for (const [key, instance] of this.#sceneInstances.entries()) {
        if (instance === scene) {
          this.#sceneInstances.delete(key);
          break;
        }
      }
    }
  }

  destroy(): void {
    for (const scene of this.#sceneInstances.values()) {
      this.stage.removeChild(scene.view);
      scene.destroy();
    }
    this.#sceneInstances.clear();
    this.#currentScene = undefined;
  }
}
