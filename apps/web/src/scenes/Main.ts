import type { SpinResult, WheelSector } from '@wheel/shared';
import Action from '../Actions';
import { emitter, GameData, Scene, type ClientWrapper } from '../core';
import MainSceneStates from '../states/Main';
import { delay, formatCurrency } from '../utils';
import { RewardModalView } from '../wheel/RewardModalView';
import { SpinStateId } from '../wheel/SpinActions';
import { WheelView } from '../wheel/WheelView';

export default class Main extends Scene {
  private client!: ClientWrapper;
  private gameData!: GameData;
  private wheel!: WheelView;
  private rewardModal!: RewardModalView;

  private playStart!: Promise<void>;
  private pendingModalAction: Action | null = null;
  private unregisterSpinActions: Array<() => void> = [];

  async load(): Promise<void> {
    this.client = this.props.client;
    this.gameData = this.props.gameData;

    this.wheel = new WheelView(
      this.gameData.sectors,
      this.gameData.anticipationConfig,
      this.props.ticker,
      this.props.soundManager
    );
    this.rewardModal = new RewardModalView(this.props.ticker);

    this.wheel.on('spinHubClicked', () => {
      this.actionsHandler(Action[Action.PLAY]);
    });

    this.wheel.on('sectorHover', (sector: WheelSector | null) => {
      emitter.emit('game:sectorHover', sector);
    });

    this.rewardModal.on('actionClicked', () => {
      this.props.soundManager.playClick();
      const action = this.pendingModalAction ?? Action.FEATURE_START;
      this.actionsHandler(Action[action]);
    });

    this.wireSpinActions();

    this.view.addChild(this.wheel.view, this.rewardModal.view);
    this.playStart = this.setAction(Action.PLAY);
    this.resize(this.props.app.screen.width, this.props.app.screen.height);
  }

  async unload(): Promise<void> {
    this.stateMachine.stop();
  }

  protected initStates(): void {
    this.stateMachine.setStates({
      [MainSceneStates.INTRO]: async () => {
        emitter.emit('game:intro', this.gameData);
      },

      [MainSceneStates.IDLE]: async () => {
        this.rewardModal.hide();
        this.wheel.setHubState('idle');
        emitter.emit('game:idle', this.gameData);
        await this.playStart;
      },

      [MainSceneStates.PLAY_START]: async () => {
        const isBonusSpin = this.gameData.inFreeSpins() && !this.gameData.isFreeSpinFirst();
        this.wheel.setHubState(isBonusSpin ? 'auto' : 'spinning');

        if (!this.gameData.response) {
          this.client.requestRoundData();
        }

        // Trigger the Spin State Machine -> SpinStartState
        this.wheel.startSpin();
        emitter.emit('game:spinStart', {
          isFreeSpin: Boolean(this.gameData.currentSpin?.isFreeSpin),
          freeSpinsRemaining: this.gameData.freeSpinsRemaining,
        });
      },

      [MainSceneStates.RECEIVED_DATA]: async () => {
        if (!this.gameData.response) {
          const response = await this.client.awaitRoundResponse();
          if (!response) {
            console.warn('Round response was empty.');
            return MainSceneStates.ROUND_FINISH;
          }
          this.gameData.setRoundResponse(response);
        }

        const activeSpin = this.gameData.currentSpin;
        if (!activeSpin) {
          return MainSceneStates.ROUND_FINISH;
        }

        // Hand round spin data to the Wheel -> SpinStartState transitions to SpinWithDataState
        this.wheel.setSpinData(activeSpin);
        emitter.emit('game:spinData', activeSpin);
      },

      [MainSceneStates.SPIN_STOPPING]: async () => {
        // Trigger spin stopping state sequence (Delay -> Anticipation? -> Stop)
      },

      [MainSceneStates.SPIN_STOP]: async () => {
        await this.wheel.stopSpin();
        this.gameData.commitCurrentSpin();
        emitter.emit('game:spinStop', {
          spin: this.gameData.currentSpin,
          gameData: this.gameData,
        });
      },

      [MainSceneStates.SHOW_WINS]: async () => {
        const spin = this.gameData.currentSpin;
        if (!spin) return MainSceneStates.ROUND_FINISH;

        this.playOutcomeAudioAndCelebration(spin);
        emitter.emit('game:win', {
          spin,
          gameData: this.gameData,
        });

        if (spin.triggeredFreeSpins) {
          this.wheel.showFloatingWin('3 FREE SPINS!', 'bonus');
          return MainSceneStates.FREESPINS_ACTIVATE;
        }

        if (spin.sector.type === 'looseAll') {
          this.wheel.showFloatingWin('BANKRUPT', 'loss');
          await delay(900);
          return MainSceneStates.PLAY_FINISH;
        }

        if (spin.winAmount > 0) {
          this.wheel.showFloatingWin(
            `+${formatCurrency(spin.winAmount)}`,
            spin.isFreeSpin ? 'bonus' : 'win'
          );

          if (!spin.isFreeSpin && spin.winAmount >= 1500) {
            await this.awaitFeatureAction(Action.FEATURE_END, {
              badge: 'JACKPOT WIN',
              title: spin.sector.text,
              amount: spin.winAmount,
              subtitle: 'Click Collect or press Space to continue',
              buttonLabel: 'COLLECT',
            });
          }
        }

        return MainSceneStates.PLAY_FINISH;
      },

      [MainSceneStates.FREESPINS_RETRIGGER]: async () => {
        emitter.emit('game:freeSpinsRetrigger', this.gameData);
      },

      [MainSceneStates.FREESPINS_ACTIVATE]: async () => {
        const spin = this.gameData.currentSpin;
        const awarded = spin?.freeSpinsAwarded ?? 3;

        emitter.emit('game:freeSpinsIntro', {
          awarded,
          gameData: this.gameData,
        });

        await this.awaitFeatureAction(Action.FEATURE_START, {
          badge: 'BONUS UNLOCKED',
          title: 'FREE SPINS',
          amount: 0,
          subtitle: `${awarded} bonus spins awarded — click START to begin!`,
          buttonLabel: 'START',
        });

        return MainSceneStates.PLAY_FINISH;
      },

      [MainSceneStates.FREESPINS_END]: async () => {
        const totalBonus = this.gameData.freeSpinsTotalWon;
        this.wheel.celebrateWin(true);

        emitter.emit('game:freeSpinsEnd', {
          totalBonusWon: totalBonus,
          gameData: this.gameData,
        });

        await this.awaitFeatureAction(Action.FEATURE_END, {
          badge: 'BONUS COMPLETE',
          title: 'FREE SPINS WON',
          amount: totalBonus,
          subtitle: 'All free spins completed! Click Collect to claim.',
          buttonLabel: 'COLLECT',
        });

        return MainSceneStates.ROUND_FINISH;
      },

      [MainSceneStates.PLAY_FINISH]: async () => {
        if (this.gameData.nextSpin()) {
          await delay(550);
          return MainSceneStates.PLAY_START;
        }

        if (this.gameData.inFreeSpins()) {
          return MainSceneStates.FREESPINS_END;
        }

        return MainSceneStates.ROUND_FINISH;
      },

      [MainSceneStates.ROUND_FINISH]: async () => {
        this.rewardModal.hide();
        this.gameData.reset();
        emitter.emit('game:roundFinish', this.gameData);
        this.playStart = this.setAction(Action.PLAY);
        return MainSceneStates.IDLE;
      },
    });
  }

  actionsHandler(action: string): void {
    if (action === Action[Action.PLAY]) {
      if (this.stateMachine.currentState !== MainSceneStates.IDLE) {
        return;
      }
      this.resolveAction(Action.PLAY);
      return;
    }

    if (action === Action[Action.FEATURE_START]) {
      this.resolveAction(Action.FEATURE_START);
      return;
    }

    if (action === Action[Action.FEATURE_END]) {
      this.resolveAction(Action.FEATURE_END);
      return;
    }

    if (action === Action[Action.SKIP]) {
      this.skipHandler();
    }
  }

  protected skipHandler(): void {
    if (this.pendingModalAction !== null) {
      this.resolveAction(this.pendingModalAction);
    }
  }

  resize(width: number, height: number): void {
    this.wheel?.resize(width, height);
    this.rewardModal?.resize(width, height);
  }

  update(deltaMS: number): void {
    this.wheel?.update(deltaMS);
    this.rewardModal?.update(deltaMS);
  }

  override destroy(): void {
    for (const unreg of this.unregisterSpinActions) {
      unreg();
    }
    this.unregisterSpinActions = [];
    this.rewardModal?.destroy();
    this.wheel?.destroy();
    super.destroy();
  }

  private async awaitFeatureAction(
    action: Action,
    options: {
      badge: string;
      title: string;
      amount: number;
      subtitle?: string;
      buttonLabel: string;
    }
  ): Promise<void> {
    this.pendingModalAction = action;
    this.rewardModal.show(options);
    emitter.emit('game:claimPrompt', { ...options, action });

    const featurePromise = this.setAction(action);
    await featurePromise;

    this.pendingModalAction = null;
    this.rewardModal.hide();
  }

  private wireSpinActions(): void {
    const { spinsManager } = this.wheel;

    this.unregisterSpinActions.push(
      spinsManager.addSpinAction({
        id: 'main-spin-delay-notify',
        state: SpinStateId.DELAY,
        phase: 'start',
        callback: (ctx) => {
          emitter.emit('game:spinStopping', ctx.spinResult);
        },
      }),
      spinsManager.addSpinAction({
        id: 'main-anticipation-notify-head',
        state: SpinStateId.ANTICIPATION,
        phase: 'start',
        predicate: (ctx) =>
          ctx.anticipationConfig.enabled && Boolean(ctx.spinResult?.anticipation.trigger),
        callback: (ctx) => {
          emitter.emit('game:spinAnticipation', ctx.spinResult);
        },
      })
    );
  }

  private playOutcomeAudioAndCelebration(spin: SpinResult): void {
    if (spin.triggeredFreeSpins) {
      this.props.soundManager.playFreeSpins();
      this.wheel.celebrateWin(true);
      return;
    }
    if (spin.sector.type === 'looseAll') {
      this.props.soundManager.playBankrupt();
      return;
    }
    const isMajor = spin.winAmount >= 1000 || spin.sector.type === 'multiplier';
    this.props.soundManager.playWin(isMajor);
    this.wheel.celebrateWin(isMajor);
  }
}
