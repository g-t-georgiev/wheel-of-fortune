import { describe, expect, it } from 'vite-plus/test';
import { DEFAULT_ANTICIPATION_CONFIG, WHEEL_SECTORS, type SpinResult } from '@wheel/shared';
import { Deferred } from '../../apps/web/src/utils';
import { SpinStateId, type SpinContext } from '../../apps/web/src/wheel/SpinActions';
import { SpinsManager } from '../../apps/web/src/wheel/SpinsManager';

function createContext(overrides: Partial<SpinContext> = {}): SpinContext {
  return {
    sectorsCount: WHEEL_SECTORS.length,
    currentRotation: 0,
    angularVelocity: 0,
    spinResult: null,
    stopRequested: false,
    isAnticipating: false,
    anticipationIntensity: 0,
    anticipationConfig: {
      ...DEFAULT_ANTICIPATION_CONFIG,
      delayDurationMs: 50,
      anticipationDurationMs: 80,
      stopSettleDurationMs: 80,
    },
    stopDeferred: new Deferred<void>(),
    targetAngle: null,
    onRotationTick: (rot) => {
      void rot;
    },
    onWinnerSettled: () => {},
    ...overrides,
  };
}

function makeSpinResult(sectorIdx: number, triggerAnticipation: boolean): SpinResult {
  const sector = WHEEL_SECTORS[sectorIdx];
  return {
    spinIndex: 0,
    sectorIdx,
    sector,
    winAmount: sector.amount,
    delta: sector.amount,
    isFreeSpin: false,
    triggeredFreeSpins: sector.type === 'freeSpins',
    freeSpinsAwarded: sector.type === 'freeSpins' ? 3 : 0,
    anticipation: {
      trigger: triggerAnticipation,
      reason: triggerAnticipation ? 'freeSpins' : 'none',
      intensity: triggerAnticipation ? 1 : 0,
    },
    balanceAfter: sector.amount,
  };
}

describe('SpinsManager & SpinStateMachine', () => {
  it('transitions through START -> WITH_DATA -> DELAY -> ANTICIPATION -> STOP -> IDLE and fires predicate-filtered spin actions', () => {
    const trace: string[] = [];
    const ctx = createContext();
    ctx.onRotationTick = (rot) => {
      ctx.currentRotation = rot;
    };

    const manager = new SpinsManager(ctx);
    manager.addSpinAction({
      id: 'trace-anticipation-true',
      state: SpinStateId.ANTICIPATION,
      phase: 'start',
      predicate: (c) => Boolean(c.spinResult?.anticipation.trigger),
      callback: () => trace.push('anticipation:start'),
    });
    manager.addSpinAction({
      id: 'trace-anticipation-filtered-out',
      state: SpinStateId.ANTICIPATION,
      phase: 'start',
      predicate: () => false,
      callback: () => trace.push('should-not-fire'),
    });
    manager.addSpinAction({
      id: 'trace-stop-end',
      state: SpinStateId.STOP,
      phase: 'end',
      callback: () => trace.push('stop:end'),
    });

    manager.transitionTo(SpinStateId.START);
    expect(manager.currentState).toBe(SpinStateId.START);

    for (let i = 0; i < 40; i++) {
      manager.update(16);
    }

    ctx.spinResult = makeSpinResult(5, true);
    ctx.stopRequested = true;

    for (let i = 0; i < 320; i++) {
      manager.update(20);
      if (manager.currentState === SpinStateId.IDLE) break;
    }

    expect(manager.currentState).toBe(SpinStateId.IDLE);
    expect(trace).toEqual(['anticipation:start', 'stop:end']);
  });

  it('skips ANTICIPATION when anticipation rule does not trigger', () => {
    let anticipationFired = false;
    const ctx = createContext();
    ctx.onRotationTick = (rot) => {
      ctx.currentRotation = rot;
    };

    const manager = new SpinsManager(ctx);
    const unregister = manager.addSpinAction({
      id: 'watch-anticipation',
      state: SpinStateId.ANTICIPATION,
      phase: 'start',
      callback: () => {
        anticipationFired = true;
      },
    });

    manager.transitionTo(SpinStateId.START);
    for (let i = 0; i < 40; i++) manager.update(20);

    ctx.spinResult = makeSpinResult(0, false);
    ctx.stopRequested = true;

    for (let i = 0; i < 320; i++) {
      manager.update(20);
      if (manager.currentState === SpinStateId.IDLE) break;
    }

    expect(anticipationFired).toBe(false);
    expect(manager.currentState).toBe(SpinStateId.IDLE);
    unregister();
  });
});
