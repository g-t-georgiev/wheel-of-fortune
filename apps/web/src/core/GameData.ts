import type {
  AnticipationRuleConfig,
  SpinHistoryEntry,
  SpinResult,
  WheelSector,
} from '@wheel/shared';
import type { RequestType, RoundResponseData } from './client/types';

export class GameData {
  #response: RoundResponseData<RequestType.Spin> | null = null;
  #initResponse: RoundResponseData<RequestType.Default>;
  #spins: SpinResult[] = [];
  #spinIndex: number = -1;

  #balance: number;
  #bestWin: number;
  #winStreak: number;
  #cycleSpinIndex: number;
  #cycleLength: number;
  #history: SpinHistoryEntry[];
  #freeSpinsTotalWon: number = 0;

  constructor(initResponse: RoundResponseData<RequestType.Default>) {
    this.#initResponse = initResponse;
    this.#balance = initResponse.balance;
    this.#bestWin = initResponse.bestWin;
    this.#winStreak = initResponse.winStreak;
    this.#cycleSpinIndex = initResponse.cycleSpinIndex;
    this.#cycleLength = initResponse.cycleLength;
    this.#history = [...initResponse.history];
  }

  get initResponse(): RoundResponseData<RequestType.Default> {
    return this.#initResponse;
  }

  get response(): RoundResponseData<RequestType.Spin> | null {
    return this.#response;
  }

  get sectors(): WheelSector[] {
    return this.#initResponse.sectors;
  }

  get anticipationConfig(): AnticipationRuleConfig {
    return this.#initResponse.anticipationConfig;
  }

  get currentSpin(): SpinResult | undefined {
    return this.#spins[this.#spinIndex];
  }

  get spinIndex(): number {
    return this.#spinIndex;
  }

  get totalSpinsInRound(): number {
    return this.#spins.length;
  }

  get freeSpinsRemaining(): number {
    if (!this.inFreeSpins()) return 0;
    return Math.max(0, this.#spins.length - 1 - this.#spinIndex);
  }

  get freeSpinsTotalWon(): number {
    return this.#freeSpinsTotalWon;
  }

  get balance(): number {
    return this.#balance;
  }

  get bestWin(): number {
    return this.#bestWin;
  }

  get winStreak(): number {
    return this.#winStreak;
  }

  get cycleSpinIndex(): number {
    return this.#cycleSpinIndex;
  }

  get cycleLength(): number {
    return this.#cycleLength;
  }

  get history(): SpinHistoryEntry[] {
    return this.#history;
  }

  setRoundResponse(response: RoundResponseData<RequestType.Spin>): void {
    this.#response = response;
    this.#spins = Array.isArray(response.spins) ? response.spins : [];
    this.#spinIndex = 0;
    this.#freeSpinsTotalWon = 0;
  }

  /** Commits the settled spin's balance/stats after wheel animation finishes. */
  commitCurrentSpin(): void {
    const spin = this.currentSpin;
    if (!spin || !this.#response) return;

    this.#balance = spin.balanceAfter;
    if (spin.isFreeSpin) {
      this.#freeSpinsTotalWon += Math.max(0, spin.winAmount);
    }

    if (!this.hasNextSpins()) {
      this.#bestWin = this.#response.bestWin;
      this.#winStreak = this.#response.winStreak;
      this.#cycleSpinIndex = this.#response.cycleSpinIndex;
      this.#cycleLength = this.#response.cycleLength;
      this.#history = [...this.#response.history];
    }
  }

  inFreeSpins(): boolean {
    return this.#spins.length > 1;
  }

  hasNextSpins(): boolean {
    return this.#spinIndex + 1 < this.#spins.length;
  }

  nextSpin(): SpinResult | null {
    if (!this.hasNextSpins()) return null;
    this.#spinIndex += 1;
    return this.#spins[this.#spinIndex];
  }

  isFreeSpinFirst(): boolean {
    return this.#spinIndex === 0;
  }

  reset(): void {
    this.#response = null;
    this.#spins = [];
    this.#spinIndex = -1;
    this.#freeSpinsTotalWon = 0;
  }

  applySessionReset(initResponse: RoundResponseData<RequestType.Default>): void {
    this.#initResponse = initResponse;
    this.#balance = initResponse.balance;
    this.#bestWin = initResponse.bestWin;
    this.#winStreak = initResponse.winStreak;
    this.#cycleSpinIndex = initResponse.cycleSpinIndex;
    this.#cycleLength = initResponse.cycleLength;
    this.#history = [...initResponse.history];
    this.reset();
  }
}
