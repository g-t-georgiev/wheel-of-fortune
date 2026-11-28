import type { AnticipationRuleConfig, WheelSector } from './types.js';

export const FREE_SPINS_SECTOR_INDEX = 5;
export const FREE_SPINS_AWARD_COUNT = 3;
export const CYCLE_LENGTH = 10;

// Per README specification: in every 10 spins, land 3 times on primary target sector
// and 2 times on secondary target sector, never consecutively on those two sectors.
export const CYCLE_PRIMARY_TARGET_IDX = 2;
export const CYCLE_PRIMARY_TARGET_COUNT = 3;
export const CYCLE_SECONDARY_TARGET_IDX = 10;
export const CYCLE_SECONDARY_TARGET_COUNT = 2;

export const SPIN_DURATION_MS = 5000;
export const AUTOPLAY_IDLE_DELAY_MS = 1200;
export const BASE_ROTATIONS_COUNT = 5;

export const DEFAULT_ANTICIPATION_CONFIG: AnticipationRuleConfig = {
  enabled: true,
  triggerSectorTypes: ['freeSpins', 'multiplier'],
  minCashAmount: 1500,
  delayDurationMs: 550,
  anticipationDurationMs: 2200,
  stopSettleDurationMs: 1450,
};

export const WHEEL_SECTORS: WheelSector[] = [
  {
    id: 1,
    value: '100',
    text: '$100',
    type: 'cash',
    amount: 100,
    color: '#F8FAFC',
    backgroundColor: '#B91C1C',
  },
  {
    id: 2,
    value: '500',
    text: '$500',
    type: 'cash',
    amount: 500,
    color: '#F8FAFC',
    backgroundColor: '#1D4ED8',
  },
  {
    id: 3,
    value: '1000',
    text: '$1000',
    type: 'cash',
    amount: 1000,
    color: '#0F172A',
    backgroundColor: '#F59E0B',
  },
  {
    id: 4,
    value: '250',
    text: '$250',
    type: 'cash',
    amount: 250,
    color: '#F8FAFC',
    backgroundColor: '#047857',
  },
  {
    id: 5,
    value: 'looseAll',
    text: 'BANKRUPT',
    type: 'looseAll',
    amount: 0,
    color: '#F8FAFC',
    backgroundColor: '#111827',
  },
  {
    id: 6,
    value: 'freeSpins',
    text: 'FREE SPINS',
    type: 'freeSpins',
    amount: 0,
    color: '#0F172A',
    backgroundColor: '#FDE047',
  },
  {
    id: 7,
    value: '750',
    text: '$750',
    type: 'cash',
    amount: 750,
    color: '#F8FAFC',
    backgroundColor: '#7C3AED',
  },
  {
    id: 8,
    value: '150',
    text: '$150',
    type: 'cash',
    amount: 150,
    color: '#0F172A',
    backgroundColor: '#FDA4AF',
  },
  {
    id: 9,
    value: '2000',
    text: '$2000',
    type: 'cash',
    amount: 2000,
    color: '#F8FAFC',
    backgroundColor: '#EA580C',
  },
  {
    id: 10,
    value: '300',
    text: '$300',
    type: 'cash',
    amount: 300,
    color: '#0F172A',
    backgroundColor: '#E2E8F0',
  },
  {
    id: 11,
    value: '1500',
    text: '$1500',
    type: 'cash',
    amount: 1500,
    color: '#F8FAFC',
    backgroundColor: '#0F766E',
  },
  {
    id: 12,
    value: '2x',
    text: '2X BONUS',
    type: 'multiplier',
    amount: 400,
    multiplier: 2,
    color: '#0F172A',
    backgroundColor: '#86EFAC',
  },
  {
    id: 13,
    value: '400',
    text: '$400',
    type: 'cash',
    amount: 400,
    color: '#F8FAFC',
    backgroundColor: '#1E3A8A',
  },
  {
    id: 14,
    value: '5000',
    text: '$5000',
    type: 'cash',
    amount: 5000,
    color: '#F8FAFC',
    backgroundColor: '#7F1D1D',
  },
  {
    id: 15,
    value: '200',
    text: '$200',
    type: 'cash',
    amount: 200,
    color: '#0F172A',
    backgroundColor: '#FB923C',
  },
  {
    id: 16,
    value: '600',
    text: '$600',
    type: 'cash',
    amount: 600,
    color: '#F8FAFC',
    backgroundColor: '#6D28D9',
  },
];
