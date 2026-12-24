// apps/site/demos/platformer/physics.ts
import { pathIntersectsRect } from '@weasel-js/geom';
import { blocksMotion, ONEWAY, QUESTION, SPIKE, SPIKE_PATH, TILE, tileAt, toCol, toRow, type Level, type Vec2 } from './level';

/** Fixed simulation step, in seconds. The render loop accumulates into it. */
export const STEP = 1 / 120;

export const GRAVITY = 1800;
export const MAX_FALL = 900;
export const MOVE_SPEED = 170;
export const JUMP_SPEED = 580;
/** Releasing jump mid-rise clips upward velocity to this, giving variable height. */
export const JUMP_CUT = 140;
/** Seconds after walking off a ledge during which a jump still works. */
export const COYOTE = 0.09;
/** Seconds a jump press is remembered while airborne. */
export const JUMP_BUFFER = 0.12;

export const BODY_W = 14;
export const BODY_H = 22;

export interface Body {
  /** Center x. */
  x: number;
  /** Center y. */
  y: number;
  vx: number;
  vy: number;
  width: number;
  height: number;
  onGround: boolean;
  /** Last non-zero horizontal facing: 1 right, -1 left. */
  facing: 1 | -1;
}

export interface Input {
  left: boolean;
  right: boolean;
  jumpHeld: boolean;
  jumpPressed: boolean;
}

export interface BodyState {
  body: Body;
  coyote: number;
  jumpBuffer: number;
  /** True only on the step a jump launched. */
  jumped: boolean;
  /** True only on the step the body touched down. */
  landed: boolean;
  /** Set only on the step a ceiling hit lands on a `?` block. */
  bonk: { cx: number; cy: number } | null;
  /** Seconds left during which `vx` is the body's own, set by {@link applyImpulse},
   *  and input does not steer it. */
  carry: number;
  /** True while the body rises from a jump the player launched. Releasing jump
   *  clips only that, never an impulse's rise. */
  cuttable: boolean;
}

export function createBodyState(at: Vec2): BodyState {
  return {
    body: { x: at.x, y: at.y, vx: 0, vy: 0, width: BODY_W, height: BODY_H, onGround: false, facing: 1 },
    coyote: 0,
    jumpBuffer: 0,
    jumped: false,
    landed: false,
    bonk: null,
    carry: 0,
    cuttable: false,
  };
}

/**
 * Velocity imposed on the body from outside: a knockback, a bounce. Input sets
 * `vx` afresh every step, so a horizontal push lasts only if `carry` holds it,
 * for that many seconds.
 */
export function applyImpulse(s: BodyState, v: { vx?: number; vy?: number }, carry = 0): BodyState {
  // An upward push leaves the ground, so no coyote jump can replace it.
  const lifts = v.vy !== undefined && v.vy < 0;
  return {
    ...s,
    body: { ...s.body, vx: v.vx ?? s.body.vx, vy: v.vy ?? s.body.vy, onGround: !lifts && s.body.onGround },
    coyote: lifts ? 0 : s.coyote,
    carry: Math.max(s.carry, carry),
    cuttable: v.vy === undefined && s.cuttable,
  };
}

const left = (b: Body) => b.x - b.width / 2;
const right = (b: Body) => b.x + b.width / 2;
const top = (b: Body) => b.y - b.height / 2;
const bottom = (b: Body) => b.y + b.height / 2;

/** Push the body out of solid tiles along x. Mutates. */
function resolveX(b: Body, level: Level): void {
  const r0 = toRow(top(b));
  const r1 = toRow(bottom(b) - 0.001);
  for (let cy = r0; cy <= r1; cy++) {
    if (b.vx > 0) {
      const cx = toCol(right(b) - 0.001);
      if (blocksMotion(tileAt(level, cx, cy))) {
        b.x = cx * TILE - b.width / 2;
        b.vx = 0;
        break;
      }
    } else if (b.vx < 0) {
      const cx = toCol(left(b));
      if (blocksMotion(tileAt(level, cx, cy))) {
        b.x = (cx + 1) * TILE + b.width / 2;
        b.vx = 0;
        break;
      }
    }
  }
}

interface YHit {
  kind: 'floor' | 'ceiling';
  cx: number;
  cy: number;
  tile: number;
}

/** `prevBottom` is the body's bottom edge before the move — a one-way platform
 *  only blocks a body that was entirely above it. */
function resolveY(b: Body, level: Level, prevBottom: number): YHit | null {
  const c0 = toCol(left(b));
  const c1 = toCol(right(b) - 0.001);
  if (b.vy > 0) {
    const cy = toRow(bottom(b) - 0.001);
    for (let cx = c0; cx <= c1; cx++) {
      const t = tileAt(level, cx, cy);
      if (blocksMotion(t) || (t === ONEWAY && prevBottom <= cy * TILE + 0.001)) {
        b.y = cy * TILE - b.height / 2;
        b.vy = 0;
        return { kind: 'floor', cx, cy, tile: t };
      }
    }
  } else if (b.vy < 0) {
    // A head under two blocks has struck both; a `?` among them is the hit
    // that counts, whichever column comes first.
    const cy = toRow(top(b));
    let struck = -1;
    for (let cx = c0; cx <= c1; cx++) {
      const t = tileAt(level, cx, cy);
      if (t === QUESTION) {
        struck = cx;
        break;
      }
      if (struck < 0 && blocksMotion(t)) struck = cx;
    }
    if (struck >= 0) {
      b.y = (cy + 1) * TILE + b.height / 2;
      b.vy = 0;
      return { kind: 'ceiling', cx: struck, cy, tile: tileAt(level, struck, cy) };
    }
  }
  return null;
}

export function stepBody(s: BodyState, level: Level, input: Input, dt: number): BodyState {
  const b: Body = { ...s.body };
  // The launch reads both windows as the step finds them, so one still open at touchdown is open here.
  const launch = (input.jumpPressed || s.jumpBuffer > 0) && (b.onGround || s.coyote > 0);
  let coyote = b.onGround ? COYOTE : Math.max(0, s.coyote - dt);
  let jumpBuffer = input.jumpPressed ? JUMP_BUFFER : Math.max(0, s.jumpBuffer - dt);
  let jumped = false;
  let cuttable = s.cuttable;

  const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  if (s.carry <= 0) b.vx = dir * MOVE_SPEED;
  const carry = Math.max(0, s.carry - dt);
  if (dir !== 0) b.facing = dir > 0 ? 1 : -1;

  if (launch) {
    b.vy = -JUMP_SPEED;
    jumped = true;
    cuttable = true;
    jumpBuffer = 0;
    coyote = 0;
    b.onGround = false;
  }
  if (cuttable && !input.jumpHeld && b.vy < -JUMP_CUT) b.vy = -JUMP_CUT;

  b.vy = Math.min(b.vy + GRAVITY * dt, MAX_FALL);

  const prevBottom = bottom(b);
  b.x += b.vx * dt;
  resolveX(b, level);
  b.y += b.vy * dt;
  const hit = resolveY(b, level, prevBottom);

  const wasOnGround = s.body.onGround;
  b.onGround = hit?.kind === 'floor';
  const bonk = hit?.kind === 'ceiling' && hit.tile === QUESTION ? { cx: hit.cx, cy: hit.cy } : null;

  return { body: b, coyote, jumpBuffer, jumped, landed: b.onGround && !wasOnGround, bonk, carry,
    cuttable: cuttable && b.vy < 0,
  };
}

/** Whether the body meets a spike as drawn; the air beside its slopes is safe. */
export function spikeOverlap(b: Body, level: Level): boolean {
  for (let cy = toRow(top(b)); cy <= toRow(bottom(b) - 0.001); cy++) {
    for (let cx = toCol(left(b)); cx <= toCol(right(b) - 0.001); cx++) {
      if (tileAt(level, cx, cy) !== SPIKE) continue;
      const box = {
        x: left(b) - cx * TILE, y: top(b) - cy * TILE, width: b.width - 0.001, height: b.height - 0.001,
      };
      if (pathIntersectsRect(SPIKE_PATH, box)) return true;
    }
  }
  return false;
}

