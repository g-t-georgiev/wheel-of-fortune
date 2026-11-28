import { CanvasRenderer, type RendererOptions } from './CanvasRenderer';
import { Container } from './Container';
import { Rectangle } from './Math';
import { Ticker } from './Ticker';

export interface ApplicationOptions extends RendererOptions {
  resizeTo?: HTMLElement | Window;
  autoStart?: boolean;
}

export class Application {
  public readonly stage = new Container();
  public readonly ticker = new Ticker();
  public renderer!: CanvasRenderer;
  public screen = new Rectangle(0, 0, 800, 600);

  private resizeToTarget: HTMLElement | Window | null = null;
  private resizeObserver: ResizeObserver | null = null;

  get canvas(): HTMLCanvasElement {
    return this.renderer.canvas;
  }

  async init(options: ApplicationOptions = {}): Promise<void> {
    let width = options.width ?? 800;
    let height = options.height ?? 600;

    if (options.resizeTo) {
      this.resizeToTarget = options.resizeTo;
      if (options.resizeTo instanceof Window) {
        width = options.resizeTo.innerWidth;
        height = options.resizeTo.innerHeight;
      } else {
        const rect = options.resizeTo.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          width = rect.width;
          height = rect.height;
        }
      }
    }

    this.renderer = new CanvasRenderer({
      ...options,
      width,
      height,
    });
    this.screen = new Rectangle(0, 0, this.renderer.width, this.renderer.height);

    this.stage.label = 'stage';
    this.stage.eventMode = 'passive';

    this.ticker.add(this.renderFrame, this);
    if (options.autoStart !== false) {
      this.ticker.start();
    }

    if (this.resizeToTarget) {
      this.attachResizeListener(this.resizeToTarget);
    }
  }

  resize(width: number, height: number): void {
    this.renderer.resize(width, height);
    this.screen = new Rectangle(0, 0, this.renderer.width, this.renderer.height);
  }

  render(): void {
    this.renderer.render(this.stage);
  }

  private readonly renderFrame = (): void => {
    this.renderer.render(this.stage);
  };

  private readonly onWindowResize = (): void => {
    if (this.resizeToTarget instanceof Window) {
      this.resize(this.resizeToTarget.innerWidth, this.resizeToTarget.innerHeight);
    }
  };

  private attachResizeListener(target: HTMLElement | Window): void {
    if (target instanceof Window) {
      window.addEventListener('resize', this.onWindowResize);
      return;
    }

    this.resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const { width, height } = entry.contentRect;
        if (width > 0 && height > 0) {
          this.resize(width, height);
        }
      }
    });
    this.resizeObserver.observe(target);
  }

  destroy(removeCanvas: boolean = false): void {
    this.ticker.destroy();
    this.resizeObserver?.disconnect();
    if (this.resizeToTarget instanceof Window) {
      window.removeEventListener('resize', this.onWindowResize);
    }
    this.stage.destroy(true);
    this.renderer?.destroy();
    if (removeCanvas && this.renderer?.canvas.parentElement) {
      this.renderer.canvas.remove();
    }
  }
}
