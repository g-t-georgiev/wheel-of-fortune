import type { UiDomRefs } from '../ui/GameUI';

function getRequiredElement<T extends HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) {
    throw new Error(`Missing required Shell element #${id}`);
  }
  return el as T;
}

/**
 * Owns the viewport shell layout, canvas host container, and UI mount slots.
 */
export class Shell {
  public readonly canvasHost: HTMLElement;
  public readonly uiRefs: UiDomRefs;

  constructor() {
    this.canvasHost = getRequiredElement<HTMLElement>('wheel-canvas-host');
    this.uiRefs = {
      balanceValue: getRequiredElement('balance-value'),
      lastWinValue: getRequiredElement('last-win-value'),
      bestWinValue: getRequiredElement('best-win-value'),
      cycleProgressValue: getRequiredElement('cycle-progress-value'),
      spinButton: getRequiredElement<HTMLButtonElement>('spin-btn'),
      resetButton: getRequiredElement<HTMLButtonElement>('reset-btn'),
      muteButton: getRequiredElement<HTMLButtonElement>('mute-btn'),
      rulesButton: getRequiredElement<HTMLButtonElement>('rules-btn'),
      rulesModal: getRequiredElement('rules-modal'),
      rulesCloseButton: getRequiredElement<HTMLButtonElement>('rules-close-btn'),
      statusBanner: getRequiredElement('status-banner'),
      freeSpinsBanner: getRequiredElement('free-spins-banner'),
      hoverPreview: getRequiredElement('hover-preview'),
      historyList: getRequiredElement('history-list'),
      sectorLegend: getRequiredElement('sector-legend'),
    };
  }
}
