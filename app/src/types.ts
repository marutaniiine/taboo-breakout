export interface Block {
  x: number;
  y: number;
  width: number;
  height: number;
  alive: boolean;
  taboo: boolean;
  hp: number;
  maxHp: number;
  color: string;
}

export interface Ball {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
}

export interface Paddle {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

export type GameState = 'title' | 'playing' | 'paused' | 'levelClear' | 'tabooBreak' | 'gameover' | 'cleared';

export interface LevelConfig {
  rows: number;
  cols: number;
  tabooRow: number;
  tabooCol: number;
  ballSpeed: number;
  hpMap?: number[][];
  label: string;
  hint: string;
}
