export type SectorType = 'cash' | 'freeSpins' | 'multiplier' | 'looseAll';

export interface WheelSector {
  id: number;
  value: string;
  text: string;
  type: SectorType;
  amount: number;
  multiplier?: number;
  color: string;
  backgroundColor: string;
}

export interface AnticipationRuleConfig {
  enabled: boolean;
  triggerSectorTypes: SectorType[];
  minCashAmount: number;
  delayDurationMs: number;
  anticipationDurationMs: number;
  stopSettleDurationMs: number;
}

export interface SpinAnticipationPayload {
  trigger: boolean;
  reason: 'jackpot' | 'freeSpins' | 'multiplier' | 'none';
  intensity: number;
}

export interface SpinHistoryEntry {
  spinNumber: number;
  sectorIdx: number;
  sectorId: number;
  label: string;
  type: SectorType;
  delta: number;
  balanceAfter: number;
  isFreeSpin: boolean;
  timestamp: string;
}

export interface SpinResult {
  spinIndex: number;
  sectorIdx: number;
  sector: WheelSector;
  winAmount: number;
  delta: number;
  isFreeSpin: boolean;
  triggeredFreeSpins: boolean;
  freeSpinsAwarded: number;
  anticipation: SpinAnticipationPayload;
  balanceAfter: number;
}

export interface InitResponseData {
  sessionId: string;
  sectors: WheelSector[];
  balance: number;
  bet: number;
  cycleLength: number;
  cycleSpinIndex: number;
  bestWin: number;
  winStreak: number;
  anticipationConfig: AnticipationRuleConfig;
  history: SpinHistoryEntry[];
}

export interface SpinResponseData {
  roundId: string;
  sessionId: string;
  spins: SpinResult[];
  roundWin: number;
  freeSpinsTotalWin: number;
  freeSpinsAwarded: number;
  balanceAfter: number;
  bestWin: number;
  winStreak: number;
  cycleSpinIndex: number;
  cycleLength: number;
  history: SpinHistoryEntry[];
}
