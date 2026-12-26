// apps/site/demos/platformer/entities.ts
import { lerp } from '@weasel-js/geom';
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
 *  floor under its centre column, or null when that column has none (a pit) or
 *  the walker's box, `ENEMY_W` wide, would reach into a blocking tile of that row. */
function standingRow(level: Level, at: Vec2): number | null {
  const cx = toCol(at.x);
  for (let cy = Math.max(0, toRow(at.y)); cy < level.rows; cy++) {
    if (!blocksMotion(tileAt(level, cx, cy)) && standable(tileAt(level, cx, cy + 1))) {
      return boxClear(level, at.x, cy) ? cy : null;
    }
  }
  return null;
}

/** Whether every column a walker centred at `x` spans in row `cy`, from its left
 *  edge up to but not including its right one, lets a body through. */
function boxClear(level: Level, x: number, cy: number): boolean {
  const last = Math.ceil((x + ENEMY_W / 2) / TILE) - 1;
  for (let c = toCol(x - ENEMY_W / 2); c <= last; c++) {
    if (blocksMotion(tileAt(level, c, cy))) return false;
  }
  return true;
}

/** Walkers have no gravity, so each one is placed on the first floor at or below
 *  `at`. One over a pit, with no floor below it at all, is left out, and so is one
 *  whose box would stand partly inside a wall, a `?` block or the level's edge. */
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

/** Whether the body and walker `index` overlap or touch horizontally at the
 *  fraction of the step where the body's feet reach the walker's top, reading both
 *  as moving in a straight line from where the step began. */
function overTopAtCrossing(body: Body, bottom: number, start: StepStart, e: Enemy, index: number): boolean {
  const top = e.y - ENEMY_H / 2;
  const fall = bottom - start.bottom;
  const t = fall > 0 ? Math.min(1, Math.max(0, (top - start.bottom) / fall)) : 0;
  const gap = lerp(start.x - (start.enemyX[index] ?? e.x), body.x - e.x, t);
  return Math.abs(gap) <= (body.width + ENEMY_W) / 2;
}

const overlaps = (ax: number, ay: number, aw: number, ah: number, bx: number, by: number, bw: number, bh: number) =>
  Math.abs(ax - bx) < (aw + bw) / 2 && Math.abs(ay - by) < (ah + bh) / 2;

/** Where a step began: the body's x and bottom edge, and each walker's x (by
 *  index, as `enemies` lists them), all before the step moved anything. */
export interface StepStart {
  x: number;
  bottom: number;
  enemyX: readonly number[];
}

/**
 * What the body meets after a step that began at `start`. A stomp comes in
 * through a walker's top, and any other way in hurts: the body must be falling,
 * its feet must start the step at or above the top, and at the moment within the
 * step its feet reach the top, the two boxes must already overlap or touch
 * horizontally. A body that drops past the top beside the walker and only then
 * meets it, by either one moving across, came in through the side.
 *
 * Invulnerability suppresses a hurt contact but never blocks a coin. The first
 * hurt grants invulnerability, so a step yields at most one.
 */
export function resolveContacts(body: Body, start: StepStart, enemies: Enemy[], coins: Coin[], invuln: number): Contact[] {
  const out: Contact[] = [];
  let hurt = invuln > 0;
  const bottom = body.y + body.height / 2;
  enemies.forEach((e, index) => {
    if (!e.alive) return;
    if (!overlaps(body.x, body.y, body.width, body.height, e.x, e.y, ENEMY_W, ENEMY_H)) return;
    if (body.vy > 0 && start.bottom <= e.y - ENEMY_H / 2 + 0.001 && overTopAtCrossing(body, bottom, start, e, index)) {
      out.push({ kind: 'stomp', index });
    } else if (!hurt) {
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
