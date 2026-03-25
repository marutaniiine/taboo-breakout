import type { LevelConfig } from './types';

export const LEVELS: LevelConfig[] = [
  {
    rows: 4,
    cols: 8,
    tabooRow: 0,
    tabooCol: 4,
    ballSpeed: 5,
    label: 'Level 1',
    hint: '⚠️ 金色のブロックは絶対に壊すな！',
  },
  {
    rows: 5,
    cols: 9,
    tabooRow: 2,
    tabooCol: 4,
    ballSpeed: 5.5,
    label: 'Level 2',
    hint: '真ん中にいる…狙いにくいが気をつけろ',
  },
  {
    rows: 5,
    cols: 10,
    tabooRow: 4,
    tabooCol: 5,
    ballSpeed: 6,
    label: 'Level 3',
    hint: '最下段！ボールが通りやすい危険ゾーン',
  },
  {
    rows: 6,
    cols: 10,
    tabooRow: 3,
    tabooCol: 0,
    ballSpeed: 6.5,
    label: 'Level 4',
    hint: '端にいる。壁バウンドに注意！',
  },
  {
    rows: 6,
    cols: 10,
    tabooRow: 5,
    tabooCol: 9,
    ballSpeed: 7,
    label: 'Level 5',
    hint: '最終レベル。隅に潜む禁断ブロック…',
  },
];

export const BLOCK_COLORS = [
  '#ff6b6b',
  '#ff9f43',
  '#ffd32a',
  '#0be881',
  '#0fbcf9',
  '#575fcf',
  '#ef5777',
  '#3c40c4',
];

export function getBlockColor(row: number): string {
  return BLOCK_COLORS[row % BLOCK_COLORS.length];
}
