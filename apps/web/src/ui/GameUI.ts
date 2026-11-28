import type { SpinHistoryEntry, WheelSector } from '@wheel/shared';
import type { Head, HeadSnapshot } from '../head/Head';
import { formatCurrency } from '../utils';

export interface UiDomRefs {
  balanceValue: HTMLElement;
  lastWinValue: HTMLElement;
  bestWinValue: HTMLElement;
  cycleProgressValue: HTMLElement;
  spinButton: HTMLButtonElement;
  resetButton: HTMLButtonElement;
  muteButton: HTMLButtonElement;
  rulesButton: HTMLButtonElement;
  rulesModal: HTMLElement;
  rulesCloseButton: HTMLButtonElement;
  statusBanner: HTMLElement;
  freeSpinsBanner: HTMLElement;
  hoverPreview: HTMLElement;
  historyList: HTMLElement;
  sectorLegend: HTMLElement;
}

/**
 * Presentation & DOM HUD component.
 * Communicates strictly with Head (never touches GameApi, Scenes, or Wheel internals).
 */
export class GameUI {
  private unsubscribeHead: (() => void) | null = null;
  private legendRenderedCount = 0;
  private lastHistoryKey = '';

  constructor(
    private readonly head: Head,
    private readonly refs: UiDomRefs
  ) {}

  mount(): void {
    this.bindEvents();
    this.unsubscribeHead = this.head.subscribe((snapshot) => {
      this.render(snapshot);
    });
  }

  destroy(): void {
    this.unsubscribeHead?.();
    this.unsubscribeHead = null;
    window.removeEventListener('keydown', this.onKeyDown);
  }

  private render(snapshot: HeadSnapshot): void {
    this.refs.balanceValue.textContent = formatCurrency(snapshot.balance);
    this.refs.lastWinValue.textContent = formatCurrency(snapshot.lastWin);
    this.refs.bestWinValue.textContent = formatCurrency(snapshot.bestWin);
    this.refs.cycleProgressValue.textContent = `${snapshot.cycleSpinIndex} / ${snapshot.cycleLength}`;

    this.refs.statusBanner.textContent = snapshot.statusMessage;
    this.refs.statusBanner.dataset.tone = snapshot.statusTone;
    this.refs.hoverPreview.textContent = snapshot.hoverPreview;

    if (snapshot.freeSpinsActive) {
      this.refs.freeSpinsBanner.hidden = false;
      this.refs.freeSpinsBanner.textContent =
        `Free Spins Active · ${snapshot.freeSpinsRemaining} remaining · Bonus Total: ${formatCurrency(snapshot.freeSpinsTotalWon)}`;
    } else {
      this.refs.freeSpinsBanner.hidden = true;
    }

    this.refs.spinButton.disabled = !snapshot.canSpin;
    this.refs.spinButton.textContent = snapshot.spinButtonLabel;
    this.refs.resetButton.disabled = !snapshot.canReset;

    this.refs.muteButton.textContent = snapshot.muted ? 'Sound: Off' : 'Sound: On';
    this.refs.muteButton.setAttribute('aria-pressed', String(!snapshot.muted));

    if (snapshot.sectors.length > 0 && this.legendRenderedCount !== snapshot.sectors.length) {
      this.renderLegend(snapshot.sectors);
      this.legendRenderedCount = snapshot.sectors.length;
    }

    const historyKey = `${snapshot.history.length}:${snapshot.history[0]?.spinNumber ?? 0}`;
    if (historyKey !== this.lastHistoryKey) {
      this.lastHistoryKey = historyKey;
      this.renderHistory(snapshot.history);
    }
  }

  private renderLegend(sectors: WheelSector[]): void {
    this.refs.sectorLegend.innerHTML = '';
    for (const sector of sectors) {
      const item = document.createElement('div');
      item.className = 'legend-item';

      const swatch = document.createElement('span');
      swatch.className = 'legend-swatch';
      swatch.style.backgroundColor = sector.backgroundColor;

      const name = document.createElement('span');
      name.className = 'legend-label';
      name.textContent = sector.text;

      item.append(swatch, name);
      this.refs.sectorLegend.appendChild(item);
    }
  }

  private renderHistory(history: SpinHistoryEntry[]): void {
    this.refs.historyList.innerHTML = '';

    if (history.length === 0) {
      const empty = document.createElement('li');
      empty.className = 'history-empty';
      empty.textContent = 'No spins yet. Spin the wheel to start your 10-spin round.';
      this.refs.historyList.appendChild(empty);
      return;
    }

    for (const entry of history.slice(0, 14)) {
      const li = document.createElement('li');
      li.className = 'history-row';

      const left = document.createElement('div');
      left.className = 'history-row-main';

      const spinTag = document.createElement('span');
      spinTag.className = 'history-spin-num tabular-nums';
      spinTag.textContent = `#${entry.spinNumber}`;

      const label = document.createElement('span');
      label.className = 'history-label';
      label.textContent = entry.isFreeSpin ? `${entry.label} · Free Spin` : entry.label;

      left.append(spinTag, label);

      const delta = document.createElement('span');
      delta.className = `history-delta tabular-nums ${
        entry.type === 'looseAll' ? 'is-loss' : entry.delta > 0 ? 'is-win' : 'is-neutral'
      }`;
      delta.textContent =
        entry.type === 'freeSpins'
          ? '+3 Spins'
          : entry.delta >= 0
            ? `+${formatCurrency(entry.delta)}`
            : formatCurrency(entry.delta);

      li.append(left, delta);
      this.refs.historyList.appendChild(li);
    }
  }

  private bindEvents(): void {
    this.refs.spinButton.addEventListener('click', () => {
      this.head.requestStartOrSpin();
    });

    this.refs.resetButton.addEventListener('click', () => {
      void this.head.requestReset();
    });

    this.refs.muteButton.addEventListener('click', () => {
      this.head.toggleMute();
    });

    this.refs.rulesButton.addEventListener('click', () => {
      this.refs.rulesModal.hidden = false;
    });

    this.refs.rulesCloseButton.addEventListener('click', () => {
      this.refs.rulesModal.hidden = true;
    });

    this.refs.rulesModal.addEventListener('click', (ev) => {
      if (ev.target === this.refs.rulesModal) {
        this.refs.rulesModal.hidden = true;
      }
    });

    window.addEventListener('keydown', this.onKeyDown);
  }

  private readonly onKeyDown = (ev: KeyboardEvent): void => {
    if (ev.key === 'Escape' && !this.refs.rulesModal.hidden) {
      this.refs.rulesModal.hidden = true;
      return;
    }

    if ((ev.code === 'Space' || ev.code === 'Enter') && this.refs.rulesModal.hidden) {
      const target = ev.target as HTMLElement | null;
      if (target && (target.tagName === 'BUTTON' || target.tagName === 'INPUT')) return;
      ev.preventDefault();
      this.head.requestStartOrSpin();
    }
  };
}
