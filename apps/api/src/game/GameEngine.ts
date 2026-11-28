import crypto from 'node:crypto';
import {
  CYCLE_LENGTH,
  CYCLE_PRIMARY_TARGET_COUNT,
  CYCLE_PRIMARY_TARGET_IDX,
  CYCLE_SECONDARY_TARGET_COUNT,
  CYCLE_SECONDARY_TARGET_IDX,
  DEFAULT_ANTICIPATION_CONFIG,
  FREE_SPINS_AWARD_COUNT,
  FREE_SPINS_SECTOR_INDEX,
  WHEEL_SECTORS,
  type InitResponseData,
  type SpinAnticipationPayload,
  type SpinHistoryEntry,
  type SpinResponseData,
  type SpinResult,
  type WheelSector,
} from '@wheel/shared';

interface SessionData {
  sessionId: string;
  balance: number;
  bet: number;
  totalSpins: number;
  cycleQueue: number[];
  cycleSpinIndex: number;
  lastSectorIdx: number | null;
  bestWin: number;
  winStreak: number;
  history: SpinHistoryEntry[];
  updatedAt: number;
}

const SESSION_TTL_MS = 1000 * 60 * 60 * 6;
const MAX_HISTORY_ENTRIES = 50;

function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function isConstrainedTarget(sectorIdx: number): boolean {
  return sectorIdx === CYCLE_PRIMARY_TARGET_IDX || sectorIdx === CYCLE_SECONDARY_TARGET_IDX;
}

function evaluateAnticipation(sector: WheelSector): SpinAnticipationPayload {
  const cfg = DEFAULT_ANTICIPATION_CONFIG;
  if (!cfg.enabled) {
    return { trigger: false, reason: 'none', intensity: 0 };
  }

  if (sector.type === 'freeSpins' && cfg.triggerSectorTypes.includes('freeSpins')) {
    return { trigger: true, reason: 'freeSpins', intensity: 1.0 };
  }

  if (sector.type === 'multiplier' && cfg.triggerSectorTypes.includes('multiplier')) {
    return { trigger: true, reason: 'multiplier', intensity: 0.85 };
  }

  if (sector.type === 'cash' && sector.amount >= cfg.minCashAmount) {
    const intensity = Math.min(1, 0.65 + (sector.amount / 5000) * 0.35);
    return { trigger: true, reason: 'jackpot', intensity };
  }

  return { trigger: false, reason: 'none', intensity: 0 };
}

export class GameEngine {
  private readonly sectors: WheelSector[] = WHEEL_SECTORS;
  private readonly sessions = new Map<string, SessionData>();

  getSectors(): WheelSector[] {
    return this.sectors;
  }

  getOrCreateSession(sessionId?: string): SessionData {
    this.pruneExpiredSessions();

    if (sessionId && this.sessions.has(sessionId)) {
      const existing = this.sessions.get(sessionId)!;
      existing.updatedAt = Date.now();
      return existing;
    }

    const id = sessionId && sessionId.trim().length > 0 ? sessionId.trim() : crypto.randomUUID();
    const session = this.createInitialSession(id);
    this.sessions.set(id, session);
    return session;
  }

  getInitData(sessionId?: string): InitResponseData {
    const session = this.getOrCreateSession(sessionId);
    return this.toInitResponse(session);
  }

  resetSession(sessionId?: string): InitResponseData {
    const id = sessionId && sessionId.trim().length > 0 ? sessionId.trim() : crypto.randomUUID();
    const fresh = this.createInitialSession(id);
    this.sessions.set(id, fresh);
    return this.toInitResponse(fresh);
  }

  /**
   * Executes a complete game round following slot-game contract semantics:
   * - Returns `spins[]`: single entry for standard spins, or `[triggerSpin, ...freeSpins]`
   *   when landing on `FREE SPINS` so the client state machine can play them sequentially.
   */
  playRound(sessionId?: string): SpinResponseData {
    const session = this.getOrCreateSession(sessionId);
    const roundId = crypto.randomUUID();
    const spins: SpinResult[] = [];
    let roundWin = 0;
    let freeSpinsTotalWin = 0;
    let freeSpinsAwarded = 0;

    if (session.cycleQueue.length === 0) {
      session.cycleQueue = this.buildCycleQueue(session.lastSectorIdx);
      session.cycleSpinIndex = 0;
    }

    const primarySectorIdx = session.cycleQueue.shift()!;
    session.cycleSpinIndex += 1;

    const primarySpin = this.resolveSingleSpin(session, primarySectorIdx, 0, false);
    spins.push(primarySpin);
    roundWin += Math.max(0, primarySpin.winAmount);

    if (primarySpin.triggeredFreeSpins) {
      freeSpinsAwarded = primarySpin.freeSpinsAwarded;
      for (let i = 1; i <= freeSpinsAwarded; i++) {
        const bonusSectorIdx = this.pickFreeSpinSectorIndex();
        const bonusSpin = this.resolveSingleSpin(session, bonusSectorIdx, i, true);
        spins.push(bonusSpin);
        freeSpinsTotalWin += Math.max(0, bonusSpin.winAmount);
        roundWin += Math.max(0, bonusSpin.winAmount);
      }
    }

    session.updatedAt = Date.now();

    return {
      roundId,
      sessionId: session.sessionId,
      spins,
      roundWin,
      freeSpinsTotalWin,
      freeSpinsAwarded,
      balanceAfter: session.balance,
      bestWin: session.bestWin,
      winStreak: session.winStreak,
      cycleSpinIndex: session.cycleSpinIndex,
      cycleLength: CYCLE_LENGTH,
      history: session.history,
    };
  }

  private resolveSingleSpin(
    session: SessionData,
    sectorIdx: number,
    spinIndex: number,
    isFreeSpin: boolean
  ): SpinResult {
    const sector = this.sectors[sectorIdx];
    session.totalSpins += 1;
    session.lastSectorIdx = sectorIdx;

    let winAmount = 0;
    let delta = 0;
    let triggeredFreeSpins = false;
    let freeSpinsAwarded = 0;

    switch (sector.type) {
      case 'cash': {
        winAmount = sector.amount;
        delta = winAmount;
        session.balance += delta;
        session.bestWin = Math.max(session.bestWin, delta);
        session.winStreak += 1;
        break;
      }
      case 'multiplier': {
        const mult = sector.multiplier ?? 2;
        const baseAward = session.balance > 0 ? session.balance * (mult - 1) : sector.amount;
        winAmount = Math.max(sector.amount, baseAward);
        delta = winAmount;
        session.balance += delta;
        session.bestWin = Math.max(session.bestWin, delta);
        session.winStreak += 1;
        break;
      }
      case 'freeSpins': {
        triggeredFreeSpins = true;
        freeSpinsAwarded = FREE_SPINS_AWARD_COUNT;
        session.winStreak += 1;
        break;
      }
      case 'looseAll': {
        delta = -session.balance;
        winAmount = 0;
        session.balance = 0;
        session.winStreak = 0;
        break;
      }
    }

    const historyEntry: SpinHistoryEntry = {
      spinNumber: session.totalSpins,
      sectorIdx,
      sectorId: sector.id,
      label: sector.text,
      type: sector.type,
      delta,
      balanceAfter: session.balance,
      isFreeSpin,
      timestamp: new Date().toISOString(),
    };

    session.history = [historyEntry, ...session.history].slice(0, MAX_HISTORY_ENTRIES);

    return {
      spinIndex,
      sectorIdx,
      sector,
      winAmount,
      delta,
      isFreeSpin,
      triggeredFreeSpins,
      freeSpinsAwarded,
      anticipation: evaluateAnticipation(sector),
      balanceAfter: session.balance,
    };
  }

  private createInitialSession(sessionId: string): SessionData {
    return {
      sessionId,
      balance: 0,
      bet: 100,
      totalSpins: 0,
      cycleQueue: this.buildCycleQueue(null),
      cycleSpinIndex: 0,
      lastSectorIdx: null,
      bestWin: 0,
      winStreak: 0,
      history: [],
      updatedAt: Date.now(),
    };
  }

  private toInitResponse(session: SessionData): InitResponseData {
    return {
      sessionId: session.sessionId,
      sectors: this.sectors,
      balance: session.balance,
      bet: session.bet,
      cycleLength: CYCLE_LENGTH,
      cycleSpinIndex: session.cycleSpinIndex,
      bestWin: session.bestWin,
      winStreak: session.winStreak,
      anticipationConfig: DEFAULT_ANTICIPATION_CONFIG,
      history: session.history,
    };
  }

  /**
   * Generates a 10-spin cycle containing:
   * - CYCLE_PRIMARY_TARGET_COUNT (3) occurrences of CYCLE_PRIMARY_TARGET_IDX
   * - CYCLE_SECONDARY_TARGET_COUNT (2) occurrences of CYCLE_SECONDARY_TARGET_IDX
   * - Remaining 5 slots from other sectors (including Free Spins chance)
   * Guaranteeing that constrained target sectors never appear consecutively.
   */
  private buildCycleQueue(previousSectorIdx: number | null): number[] {
    const targets = shuffleArray([
      ...Array(CYCLE_PRIMARY_TARGET_COUNT).fill(CYCLE_PRIMARY_TARGET_IDX),
      ...Array(CYCLE_SECONDARY_TARGET_COUNT).fill(CYCLE_SECONDARY_TARGET_IDX),
    ]);

    const otherCandidates = this.sectors
      .map((_, idx) => idx)
      .filter((idx) => !isConstrainedTarget(idx));

    const fillerCount = CYCLE_LENGTH - targets.length;
    const fillers: number[] = [FREE_SPINS_SECTOR_INDEX];
    while (fillers.length < fillerCount) {
      const pick = otherCandidates[Math.floor(Math.random() * otherCandidates.length)];
      fillers.push(pick);
    }
    const shuffledFillers = shuffleArray(fillers);

    const startWithFiller =
      previousSectorIdx !== null && isConstrainedTarget(previousSectorIdx)
        ? true
        : Math.random() < 0.5;

    const queue: number[] = [];
    for (let i = 0; i < targets.length; i++) {
      if (startWithFiller) {
        queue.push(shuffledFillers[i], targets[i]);
      } else {
        queue.push(targets[i], shuffledFillers[i]);
      }
    }

    return queue;
  }

  private pickFreeSpinSectorIndex(): number {
    const prizeIndices = this.sectors
      .map((sector, idx) => ({ sector, idx }))
      .filter(({ sector }) => sector.type === 'cash' || sector.type === 'multiplier')
      .map(({ idx }) => idx);

    return prizeIndices[Math.floor(Math.random() * prizeIndices.length)];
  }

  private pruneExpiredSessions(): void {
    const now = Date.now();
    for (const [id, session] of this.sessions.entries()) {
      if (now - session.updatedAt > SESSION_TTL_MS) {
        this.sessions.delete(id);
      }
    }
  }
}
