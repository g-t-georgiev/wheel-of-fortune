import { describe, expect, it } from 'vite-plus/test';
import {
  CYCLE_LENGTH,
  CYCLE_PRIMARY_TARGET_COUNT,
  CYCLE_PRIMARY_TARGET_IDX,
  CYCLE_SECONDARY_TARGET_COUNT,
  CYCLE_SECONDARY_TARGET_IDX,
  FREE_SPINS_AWARD_COUNT,
  FREE_SPINS_SECTOR_INDEX,
  GameEngine,
} from '@wheel/shared';

function isConstrainedTarget(sectorIdx: number): boolean {
  return sectorIdx === CYCLE_PRIMARY_TARGET_IDX || sectorIdx === CYCLE_SECONDARY_TARGET_IDX;
}

describe('GameEngine', () => {
  it('guarantees 3 primary and 2 secondary targets per 10-spin cycle without consecutive targets', () => {
    const engine = new GameEngine();
    const sessionId = 'unit-cycle-test';

    let previousPrimaryIdx: number | null = null;

    for (let cycle = 0; cycle < 3; cycle++) {
      let primaryTargetHits = 0;
      let secondaryTargetHits = 0;

      for (let i = 0; i < CYCLE_LENGTH; i++) {
        const round = engine.playRound(sessionId);
        const firstSpin = round.spins[0];
        expect(firstSpin).toBeDefined();

        if (firstSpin.sectorIdx === CYCLE_PRIMARY_TARGET_IDX) primaryTargetHits += 1;
        if (firstSpin.sectorIdx === CYCLE_SECONDARY_TARGET_IDX) secondaryTargetHits += 1;

        if (previousPrimaryIdx !== null) {
          expect(
            isConstrainedTarget(previousPrimaryIdx) && isConstrainedTarget(firstSpin.sectorIdx)
          ).toBe(false);
        }
        previousPrimaryIdx = firstSpin.sectorIdx;
      }

      expect(primaryTargetHits).toBe(CYCLE_PRIMARY_TARGET_COUNT);
      expect(secondaryTargetHits).toBe(CYCLE_SECONDARY_TARGET_COUNT);
    }
  });

  it('triggers 3 automatic free spins when landing on FREE SPINS within a cycle', () => {
    const engine = new GameEngine();
    const sessionId = 'unit-fs-test';

    let freeSpinRound = null;
    for (let i = 0; i < CYCLE_LENGTH; i++) {
      const round = engine.playRound(sessionId);
      if (round.spins[0].sectorIdx === FREE_SPINS_SECTOR_INDEX) {
        freeSpinRound = round;
        break;
      }
    }

    expect(freeSpinRound).not.toBeNull();
    expect(freeSpinRound!.spins).toHaveLength(1 + FREE_SPINS_AWARD_COUNT);
    expect(freeSpinRound!.spins[0].triggeredFreeSpins).toBe(true);
    expect(freeSpinRound!.freeSpinsAwarded).toBe(FREE_SPINS_AWARD_COUNT);

    for (let idx = 1; idx <= FREE_SPINS_AWARD_COUNT; idx++) {
      expect(freeSpinRound!.spins[idx].isFreeSpin).toBe(true);
      expect(freeSpinRound!.spins[idx].triggeredFreeSpins).toBe(false);
    }
  });

  it('resets session balance, history, and cycle progress cleanly', () => {
    const engine = new GameEngine();
    const sessionId = 'unit-reset-test';

    engine.playRound(sessionId);
    engine.playRound(sessionId);

    const resetInit = engine.resetSession(sessionId);
    expect(resetInit.sessionId).toBe(sessionId);
    expect(resetInit.balance).toBe(0);
    expect(resetInit.cycleSpinIndex).toBe(0);
    expect(resetInit.bestWin).toBe(0);
    expect(resetInit.history).toHaveLength(0);
  });
});
