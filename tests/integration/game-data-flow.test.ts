import { describe, expect, it } from 'vite-plus/test';
import { CYCLE_LENGTH, FREE_SPINS_AWARD_COUNT, GameEngine } from '@wheel/shared';
import { GameData } from '../../apps/web/src/core/GameData';

describe('GameData + GameEngine round & Free Spins integration', () => {
  it('consumes a complete 10-spin cycle including Free Spins queue and resets cleanly', () => {
    const engine = new GameEngine();
    const sessionId = 'integration-gamedata';
    const init = engine.getInitData(sessionId);
    const gameData = new GameData(init);

    let sawFreeSpins = false;

    for (let i = 0; i < CYCLE_LENGTH; i++) {
      const response = engine.playRound(sessionId);
      gameData.setRoundResponse(response);

      if (response.spins[0].triggeredFreeSpins) {
        sawFreeSpins = true;
        expect(gameData.inFreeSpins()).toBe(true);
        expect(gameData.isFreeSpinFirst()).toBe(true);
        expect(gameData.freeSpinsRemaining).toBe(FREE_SPINS_AWARD_COUNT);

        gameData.commitCurrentSpin();
        let bonusSpinsPlayed = 0;
        while (gameData.nextSpin()) {
          bonusSpinsPlayed += 1;
          gameData.commitCurrentSpin();
        }

        expect(bonusSpinsPlayed).toBe(FREE_SPINS_AWARD_COUNT);
        expect(gameData.freeSpinsRemaining).toBe(0);
        expect(gameData.freeSpinsTotalWon).toBe(response.freeSpinsTotalWin);
      } else {
        expect(gameData.inFreeSpins()).toBe(false);
        gameData.commitCurrentSpin();
        expect(gameData.nextSpin()).toBeNull();
      }

      expect(gameData.balance).toBe(response.balanceAfter);
      gameData.reset();
      expect(gameData.currentSpin).toBeUndefined();
      expect(gameData.inFreeSpins()).toBe(false);
    }

    expect(sawFreeSpins).toBe(true);
  });
});
