// apps/site/demos/platformer/entities.ts
import { blocksMotion, standable, TILE, tileAt, toCol, toRow, type Level, type Vec2 } from './level';
import type { Body } from './physics';

export const ENEMY_W = 18;
export const ENEMY_H = 16;
export const ENEMY_SPEED = 40;
export const COIN_R = 6;
/** Seconds of invulnerability granted by a hit. */
export const INVULN = 1.2;

export interface Enemy {
  x: number;
  y: number;
  vx: number;
  alive: boolean;
  /** Seconds, for the shared waddle cycle's per-enemy offset. */
  phase: number;
}

export interface Coin {
  x: number;
  y: number;
  taken: boolean;
}

export type Contact =
  | { kind: 'stomp'; index: number }
  | { kind: 'hurt'; index: number }
  | { kind: 'coin'; index: number };

/** The row an enemy at `at` stands in: the first open one at or below it with a
 *  floor under it, or null when its column has none (a pit). */
function standingRow(level: Level, at: Vec2): number | null {
  const cx = toCol(at.x);
  for (let cy = Math.max(0, toRow(at.y)); cy < level.rows; cy++) {
    if (!blocksMotion(tileAt(level, cx, cy)) && standable(tileAt(level, cx, cy + 1))) return cy;
  }
  return null;
}

/** Walkers have no gravity, so each one is placed on the first floor at or below
 *  `at`; one over a pit, with no floor below it at all, is left out. */
export const createEnemies = (level: Level, at: Vec2[]): Enemy[] =>
  at.flatMap((p, i) => {
    const row = standingRow(level, p);
    if (row === null) return [];
    return [{
      x: p.x,
      y: (row + 1) * TILE - ENEMY_H / 2,
      vx: i % 2 === 0 ? ENEMY_SPEED : -ENEMY_SPEED,
      alive: true,
      phase: i * 0.37,
    }];
  });

export const createCoins = (at: Vec2[]): Coin[] => at.map((p) => ({ x: p.x, y: p.y, taken: false }));

/**
 * Walkers reverse at a wall or a ledge (no floor tile ahead). The floor probe
 * is a fixed `toRow(e.y) + 1`, not `ENEMY_H`-derived — a height-based offset
 * lands back in the enemy's own row and it reverses in place every frame.
 */
export function stepEnemy(e: Enemy, level: Level, dt: number): Enemy {
  const nextX = e.x + e.vx * dt;
  const ahead = e.vx > 0 ? nextX + ENEMY_W / 2 : nextX - ENEMY_W / 2;
  // The same tiles that stop and hold the player stop and hold a walker.
  const wall = blocksMotion(tileAt(level, toCol(ahead), toRow(e.y)));
  const floorAhead = standable(tileAt(level, toCol(ahead), toRow(e.y) + 1));
  if (wall || !floorAhead) {
    return { ...e, vx: -e.vx, phase: e.phase + dt };
  }
  return { ...e, x: nextX, phase: e.phase + dt };
}

const overlaps = (ax: number, ay: number, aw: number, ah: number, bx: number, by: number, bw: number, bh: number) =>
  Math.abs(ax - bx) < (aw + bw) / 2 && Math.abs(ay - by) < (ah + bh) / 2;

/**
 * What the body meets after a step. `prevBottom` is its bottom edge before the
 * step's move: a stomp comes in through a walker's top, and any other way in hurts.
 *
 * Invulnerability suppresses a hurt contact but never blocks a coin. The first
 * hurt grants invulnerability, so a step yields at most one.
 */
export function resolveContacts(body: Body, prevBottom: number, enemies: Enemy[], coins: Coin[], invuln: number): Contact[] {
  const out: Contact[] = [];
  let hurt = invuln > 0;
  enemies.forEach((e, index) => {
    if (!e.alive) return;
    if (!overlaps(body.x, body.y, body.width, body.height, e.x, e.y, ENEMY_W, ENEMY_H)) return;
    if (body.vy > 0 && prevBottom <= e.y - ENEMY_H / 2 + 0.001) out.push({ kind: 'stomp', index });
    else if (!hurt) {
      hurt = true;
      out.push({ kind: 'hurt', index });
    }
  });
  coins.forEach((c, index) => {
    if (c.taken) return;
    const dx = Math.max(Math.abs(c.x - body.x) - body.width / 2, 0);
    const dy = Math.max(Math.abs(c.y - body.y) - body.height / 2, 0);
    if (Math.hypot(dx, dy) < COIN_R) {
      out.push({ kind: 'coin', index });
    }
  });
  return out;
}

/** True when the player's box covers the goal tile's center. */
export const atGoal = (body: Body, goal: Vec2): boolean =>
  overlaps(body.x, body.y, body.width, body.height, goal.x, goal.y, TILE, TILE);
