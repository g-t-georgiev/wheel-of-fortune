import GameApi from '../GameApi';
import { Head } from '../head/Head';
import { Shell } from '../shell/Shell';
import { GameUI } from '../ui/GameUI';

/**
 * Top-level client Launcher assembling Shell, GameApi, Head, and GameUI.
 */
export class Launcher {
  private shell: Shell | null = null;
  private gameApi: GameApi | null = null;
  private head: Head | null = null;
  private ui: GameUI | null = null;

  async launch(): Promise<void> {
    this.shell = new Shell();
    this.gameApi = new GameApi({
      hostElement: this.shell.canvasHost,
    });
    this.head = new Head(this.gameApi);
    this.ui = new GameUI(this.head, this.shell.uiRefs);

    this.ui.mount();
    await this.head.boot();
  }

  destroy(): void {
    this.ui?.destroy();
    this.head?.destroy();
    this.gameApi?.destroy();
  }
}
