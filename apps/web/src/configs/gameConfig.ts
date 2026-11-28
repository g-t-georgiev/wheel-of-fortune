import { DEFAULT_ANTICIPATION_CONFIG, type AnticipationRuleConfig } from '@wheel/shared';

export interface WheelSpinPhysicsConfig {
  accelerationMs: number;
  cruiseAngularVelocityRadPerSec: number;
  minCruiseSpins: number;
  anticipationSpeedRadPerSec: number;
  preloadRevealMs: number;
  freeSpinsAutoStartDelayMs: number;
}

export interface GameConfig {
  container: {
    width: number;
    height: number;
  };
  spin: WheelSpinPhysicsConfig;
  anticipation: AnticipationRuleConfig;
}

const gameConfig: GameConfig = {
  container: {
    width: 720,
    height: 540,
  },
  spin: {
    accelerationMs: 420,
    cruiseAngularVelocityRadPerSec: Math.PI * 5.2,
    minCruiseSpins: 2,
    anticipationSpeedRadPerSec: Math.PI * 1.15,
    preloadRevealMs: 560,
    freeSpinsAutoStartDelayMs: 1400,
  },
  anticipation: {
    ...DEFAULT_ANTICIPATION_CONFIG,
  },
};

export default gameConfig;
