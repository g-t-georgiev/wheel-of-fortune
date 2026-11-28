import type { Application, Ticker } from '../engine';
import type { SoundManager } from '../audio/SoundManager';
import type { ClientWrapper } from './client';
import type { GameData } from './GameData';

export interface SceneProps {
  app: Application;
  ticker: Ticker;
  client: ClientWrapper;
  gameData: GameData;
  soundManager: SoundManager;
}

export type { ClientWrapper } from './client';
