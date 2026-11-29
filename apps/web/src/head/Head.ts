import type { SpinHistoryEntry, SpinResult, WheelSector } from '@wheel/shared';
import Action from '../Actions';
import type GameApi from '../GameApi';
import { emitter, type GameData } from '../core';
import { formatCurrency } from '../utils';
import { HeadState } from './HeadStates';

export type StatusTone = 'neutral' | 'accent' | 'success' | 'danger';

export interface HeadSnapshot {
  state: HeadState;
  sectors: WheelSector[];
  balance: number;
  lastWin: number;
  bestWin: number;
  cycleSpinIndex: number;
  cycleLength: number;
  freeSpinsActive: boolean;
  freeSpinsRemaining: number;
  freeSpinsTotalWon: number;
  history: SpinHistoryEntry[];
  statusMessage: string;
  statusTone: StatusTone;
  hoverPreview: string;
  muted: boolean;
  canSpin: boolean;
  canReset: boolean;
  spinButtonLabel: string;
}

type HeadListener = (snapshot: HeadSnapshot) => void;

export class Head {
  private readonly listeners = new Set<HeadListener>();
  private readonly unsubscribers: Array<() => boolean> = [];
  private snapshot: HeadSnapshot;

  constructor(private readonly gameApi: GameApi) {
    this.snapshot = {
      state: HeadState.BOOTING,
      sectors: [],
      balance: 0,
      lastWin: 0,
      bestWin: 0,
      cycleSpinIndex: 0,
      cycleLength: 10,
      freeSpinsActive: false,
      freeSpinsRemaining: 0,
      freeSpinsTotalWon: 0,
      history: [],
      statusMessage: 'Initializing Wheel of Fortune...',
      statusTone: 'neutral',
      hoverPreview: 'Hover any wheel wedge to inspect its prize',
      muted: this.gameApi.soundManager.isMuted(),
      canSpin: false,
      canReset: false,
      spinButtonLabel: 'Loading...',
    };
  }

  getSnapshot(): HeadSnapshot {
    return this.snapshot;
  }

  subscribe(listener: HeadListener): () => void {
    this.listeners.add(listener);
    listener(this.snapshot);
    return () => {
      this.listeners.delete(listener);
    };
  }

  async boot(): Promise<void> {
    this.wireGameEvents();

    try {
      await this.gameApi.bootstrap();
      const data = this.gameApi.gameData;
      this.patch({
        sectors: data.sectors,
        balance: data.balance,
        bestWin: data.bestWin,
        cycleSpinIndex: data.cycleSpinIndex,
        cycleLength: data.cycleLength,
        history: data.history,
      });
    } catch (err) {
      console.error('[Head] Boot failed:', err);
      this.patch({
        state: HeadState.ERROR,
        statusMessage: 'Could not connect to game server. Please retry.',
        statusTone: 'danger',
        canSpin: false,
        canReset: false,
        spinButtonLabel: 'Unavailable',
      });
    }
  }

  requestStartOrSpin(): void {
    const { state } = this.snapshot;
    if (state === HeadState.PRELOAD) {
      this.gameApi.soundManager.playClick();
      this.gameApi.callAction(Action.CONTAINER_INTERACTION);
      return;
    }

    if (state === HeadState.FEATURE_INTRO) {
      this.gameApi.soundManager.playClick();
      this.gameApi.callAction(Action.FEATURE_START);
      return;
    }

    if (state === HeadState.ROUND_COMPLETE) {
      this.gameApi.soundManager.playClick();
      this.gameApi.callAction(Action.FEATURE_END);
      return;
    }

    if (state === HeadState.IDLE) {
      this.gameApi.soundManager.playClick();
      this.gameApi.callAction(Action.PLAY);
    }
  }

  requestSkip(): void {
    this.gameApi.callAction(Action.SKIP);
  }

  async requestReset(): Promise<void> {
    if (!this.snapshot.canReset) return;
    this.gameApi.soundManager.playClick();
    this.patch({
      canSpin: false,
      canReset: false,
      statusMessage: 'Starting a fresh session...',
      statusTone: 'neutral',
    });

    await this.gameApi.resetSession();
    const data = this.gameApi.gameData;
    this.patch({
      state: HeadState.IDLE,
      balance: data.balance,
      lastWin: 0,
      bestWin: data.bestWin,
      cycleSpinIndex: data.cycleSpinIndex,
      cycleLength: data.cycleLength,
      freeSpinsActive: false,
      freeSpinsRemaining: 0,
      freeSpinsTotalWon: 0,
      history: data.history,
      statusMessage: 'New game started. Click SPIN or press Space.',
      statusTone: 'neutral',
      canSpin: true,
      canReset: true,
      spinButtonLabel: 'Spin Wheel',
    });
  }

  toggleMute(): void {
    const muted = this.gameApi.soundManager.toggleMute();
    if (!muted) {
      this.gameApi.soundManager.playClick();
    }
    this.patch({ muted });
  }

  destroy(): void {
    for (const unsub of this.unsubscribers) {
      unsub();
    }
    this.unsubscribers.length = 0;
    this.listeners.clear();
  }

  private wireGameEvents(): void {
    this.unsubscribers.push(
      emitter.on('preload:ready', () => {
        this.patch({
          state: HeadState.PRELOAD,
          statusMessage: 'Click START GAME on the splash screen to enter the arena.',
          statusTone: 'accent',
          canSpin: false,
          canReset: false,
          spinButtonLabel: 'Start on Splash',
        });
      }),

      emitter.on('game:idle', (data: GameData) => {
        this.syncFromGameData(data);
        this.patch({
          state: HeadState.IDLE,
          freeSpinsActive: false,
          freeSpinsRemaining: 0,
          statusMessage:
            data.history.length === 0
              ? 'Click SPIN or press Space to spin the wheel.'
              : 'Ready for your next spin.',
          statusTone: 'neutral',
          canSpin: true,
          canReset: true,
          spinButtonLabel: 'Spin Wheel',
        });
      }),

      emitter.on(
        'game:spinStart',
        (payload: { isFreeSpin: boolean; freeSpinsRemaining: number }) => {
          const isAuto = payload.isFreeSpin || this.snapshot.freeSpinsActive;
          this.patch({
            state: isAuto ? HeadState.AUTO_PLAY : HeadState.SPINNING,
            freeSpinsRemaining: payload.freeSpinsRemaining,
            statusMessage: isAuto ? 'Free Spin in progress...' : 'Spinning the wheel...',
            statusTone: 'accent',
            canSpin: false,
            canReset: false,
            spinButtonLabel: isAuto ? `Auto Spin (${payload.freeSpinsRemaining})` : 'Spinning...',
          });
        }
      ),

      emitter.on('game:spinAnticipation', (spin: SpinResult | null) => {
        if (!spin) return;
        const reasonText =
          spin.anticipation.reason === 'freeSpins'
            ? 'Free Spins incoming...'
            : spin.anticipation.reason === 'multiplier'
              ? 'Bonus Multiplier tension...'
              : 'High-value sector approaching...';

        this.patch({
          state: HeadState.ANTICIPATING,
          statusMessage: reasonText,
          statusTone: 'accent',
        });
      }),

      emitter.on('game:win', (payload: { spin: SpinResult; gameData: GameData }) => {
        const { spin, gameData } = payload;
        this.syncFromGameData(gameData);

        if (spin.triggeredFreeSpins) {
          this.patch({
            lastWin: 0,
            freeSpinsActive: true,
            freeSpinsRemaining: spin.freeSpinsAwarded,
            statusMessage: `FREE SPINS! ${spin.freeSpinsAwarded} automatic bonus spins unlocked.`,
            statusTone: 'accent',
          });
          return;
        }

        if (spin.sector.type === 'looseAll') {
          this.patch({
            lastWin: 0,
            statusMessage: 'Bankrupt! Session balance reset to $0.',
            statusTone: 'danger',
          });
          return;
        }

        const prefix = spin.isFreeSpin ? 'Free Spin Win: ' : 'You won ';
        this.patch({
          lastWin: spin.winAmount,
          statusMessage: `${prefix}${formatCurrency(spin.winAmount)} (${spin.sector.text})`,
          statusTone: 'success',
        });
      }),

      emitter.on('game:freeSpinsIntro', (payload: { awarded: number; gameData: GameData }) => {
        this.syncFromGameData(payload.gameData);
        this.patch({
          state: HeadState.FEATURE_INTRO,
          freeSpinsActive: true,
          freeSpinsRemaining: payload.awarded,
          statusMessage: `FREE SPINS UNLOCKED! Click START to begin ${payload.awarded} bonus spins.`,
          statusTone: 'accent',
          canSpin: true,
          canReset: false,
          spinButtonLabel: 'Start Free Spins',
        });
      }),

      emitter.on(
        'game:claimPrompt',
        (options: {
          badge: string;
          title: string;
          amount: number;
          buttonLabel: string;
          action?: Action;
        }) => {
          if (options.action !== Action.FEATURE_END) return;
          this.patch({
            state: HeadState.ROUND_COMPLETE,
            statusMessage: `${options.title}: ${formatCurrency(options.amount)} — Click Collect or press Space.`,
            statusTone: 'success',
            canSpin: true,
            canReset: false,
            spinButtonLabel: 'Collect Reward',
          });
        }
      ),

      emitter.on('game:freeSpinsEnd', (payload: { totalBonusWon: number; gameData: GameData }) => {
        this.syncFromGameData(payload.gameData);
        this.patch({
          state: HeadState.ROUND_COMPLETE,
          freeSpinsActive: false,
          freeSpinsRemaining: 0,
          statusMessage: `Free Spins Complete! Total bonus won: ${formatCurrency(payload.totalBonusWon)}. Click Collect to claim.`,
          statusTone: 'success',
          canSpin: true,
          canReset: false,
          spinButtonLabel: 'Collect Reward',
        });
      }),

      emitter.on('game:roundFinish', (data: GameData) => {
        this.syncFromGameData(data);
        this.patch({
          freeSpinsActive: false,
          freeSpinsRemaining: 0,
        });
      }),

      emitter.on('game:sectorHover', (sector: WheelSector | null) => {
        if (!sector) {
          this.patch({ hoverPreview: 'Hover any wheel wedge to inspect its prize' });
          return;
        }
        const desc =
          sector.type === 'freeSpins'
            ? 'Awards 3 automatic Free Spins'
            : sector.type === 'looseAll'
              ? 'Resets current session balance to $0'
              : sector.type === 'multiplier'
                ? 'Doubles your balance (minimum $400)'
                : `Adds ${formatCurrency(sector.amount)} to your balance`;
        this.patch({ hoverPreview: `${sector.text} — ${desc}` });
      })
    );
  }

  private syncFromGameData(data: GameData): void {
    this.patch({
      sectors: data.sectors,
      balance: data.balance,
      bestWin: data.bestWin,
      cycleSpinIndex: data.cycleSpinIndex,
      cycleLength: data.cycleLength,
      freeSpinsRemaining: data.freeSpinsRemaining,
      freeSpinsTotalWon: data.freeSpinsTotalWon,
      history: data.history,
    });
  }

  private patch(partial: Partial<HeadSnapshot>): void {
    this.snapshot = { ...this.snapshot, ...partial };
    for (const listener of this.listeners) {
      listener(this.snapshot);
    }
  }
}
