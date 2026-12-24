// apps/site/demos/__tests__/platformerPhysics.test.ts
import { describe, it, expect } from 'vitest';
import { parseLevel, TILE } from '../platformer/level';
import { BODY_H, BODY_W, COYOTE, JUMP_BUFFER, STEP, applyImpulse, createBodyState, spikeOverlap, stepBody, type BodyState, type Input } from '../platformer/physics';

/** A geometry fixture: no spawn or goal needed. */
const fixture = (rows: string[]) => parseLevel(rows, { markers: 'optional' });

const FLAT = fixture([
  '.....',
  '.....',
  '.....',
  '#####',
]);

const IDLE: Input = { left: false, right: false, jumpHeld: false, jumpPressed: false };

/** Run `n` fixed steps and return the final state. */
function run(state: BodyState, input = IDLE, n = 120) {
  let s = state;
  for (let i = 0; i < n; i++) s = stepBody(s, FLAT, input, STEP);
  return s;
}

describe('stepBody gravity and floor', () => {
  it('accelerates a falling body downward', () => {
    const start = createBodyState({ x: 2 * TILE, y: TILE });
    const after = stepBody(start, FLAT, IDLE, STEP);
    expect(after.body.vy).toBeGreaterThan(0);
    expect(after.body.y).toBeGreaterThan(start.body.y);
  });

  it('lands on the floor and stops falling', () => {
    const s = run(createBodyState({ x: 2 * TILE, y: TILE }));
    expect(s.body.onGround).toBe(true);
    expect(s.body.vy).toBe(0);
    // The floor is row 3, so its top edge is at 3 * TILE; the body rests on it.
    expect(s.body.y + s.body.height / 2).toBeCloseTo(3 * TILE, 3);
  });

  it('reports the landing frame exactly once', () => {
    let s = createBodyState({ x: 2 * TILE, y: TILE });
    let landings = 0;
    for (let i = 0; i < 240; i++) {
      s = stepBody(s, FLAT, IDLE, STEP);
      if (s.landed) landings++;
    }
    expect(landings).toBe(1);
  });

  it('caps fall speed', () => {
    let s = createBodyState({ x: 2 * TILE, y: -400 * TILE });
    for (let i = 0; i < 600; i++) s = stepBody(s, FLAT, IDLE, STEP);
    expect(s.body.vy).toBeLessThanOrEqual(900);
  });
});

const WALLS = fixture([
  '.......',
  '.......',
  '..###..',
  '.......',
  '.#...#.',
  '.#...#.',
  '#######',
]);

const RIGHT: Input = { left: false, right: true, jumpHeld: false, jumpPressed: false };
const JUMP: Input = { left: false, right: false, jumpHeld: true, jumpPressed: true };

function settle(level = WALLS, at = { x: 3 * TILE, y: 3 * TILE }) {
  let s = createBodyState(at);
  for (let i = 0; i < 240; i++) s = stepBody(s, level, IDLE, STEP);
  return s;
}

describe('stepBody walls', () => {
  it('stops at a wall instead of passing through it', () => {
    let s = settle();
    for (let i = 0; i < 240; i++) s = stepBody(s, WALLS, RIGHT, STEP);
    // The wall column is 5, so its left face is at 5 * TILE.
    expect(s.body.x + s.body.width / 2).toBeCloseTo(5 * TILE, 3);
  });

  it('stops rising at a ceiling', () => {
    let s = createBodyState({ x: 3 * TILE, y: 5 * TILE });
    for (let i = 0; i < 240; i++) s = stepBody(s, WALLS, IDLE, STEP);
    for (let i = 0; i < 120; i++) s = stepBody(s, WALLS, JUMP, STEP);
    expect(s.body.y - s.body.height / 2).toBeGreaterThanOrEqual(3 * TILE - 0.01);
  });
});

describe('one-way platforms', () => {
  const ONEWAY_LEVEL = fixture([
    '.....',
    '.....',
    '.....',
    '.===.',
    '.....',
    '#####',
  ]);

  it('catches a body falling onto it', () => {
    let s = createBodyState({ x: 2 * TILE, y: 0 });
    for (let i = 0; i < 240; i++) s = stepBody(s, ONEWAY_LEVEL, IDLE, STEP);
    expect(s.body.onGround).toBe(true);
    expect(s.body.y + s.body.height / 2).toBeCloseTo(3 * TILE, 3);
  });

  it('lets a body jump up through it', () => {
    // Start resting on the floor below the platform.
    let s = createBodyState({ x: 2 * TILE, y: 4.5 * TILE });
    for (let i = 0; i < 120; i++) s = stepBody(s, ONEWAY_LEVEL, IDLE, STEP);
    expect(s.body.y + s.body.height / 2).toBeCloseTo(5 * TILE, 3);
    let minTop = Infinity;
    s = stepBody(s, ONEWAY_LEVEL, JUMP, STEP);
    for (let i = 0; i < 60; i++) {
      s = stepBody(s, ONEWAY_LEVEL, { ...JUMP, jumpPressed: false }, STEP);
      minTop = Math.min(minTop, s.body.y - s.body.height / 2);
    }
    // It got above the platform's top rather than being stopped under it.
    expect(minTop).toBeLessThan(3 * TILE);
  });
});

describe('jump feel', () => {
  it('allows a jump shortly after walking off a ledge', () => {
    const LEDGE = fixture(['.....', '.....', '.....', '##...', '.....']);
    let s = createBodyState({ x: 1.5 * TILE, y: 2 * TILE });
    for (let i = 0; i < 120; i++) s = stepBody(s, LEDGE, IDLE, STEP);
    expect(s.body.onGround).toBe(true);
    let steps = 0;
    while (s.body.onGround && steps < 60) {
      s = stepBody(s, LEDGE, RIGHT, STEP);
      steps++;
    }
    expect(s.body.onGround).toBe(false);
    expect(s.coyote).toBeGreaterThan(0);
    s = stepBody(s, LEDGE, { ...RIGHT, jumpHeld: true, jumpPressed: true }, STEP);
    expect(s.jumped).toBe(true);
    expect(s.body.vy).toBeLessThan(0);
  });

  it('stands on a ledge edge instead of sliding off it', () => {
    const LEDGE = fixture(['.....', '.....', '.....', '###..']);
    // Overhangs the edge by 5 of its 14px width — normal play on 24px tiles.
    let s = createBodyState({ x: 3 * TILE - 2, y: 2 * TILE });
    for (let i = 0; i < 200; i++) s = stepBody(s, LEDGE, IDLE, STEP);
    expect(s.body.onGround).toBe(true);
  });

  it('refuses a jump once coyote time has fully decayed', () => {
    const LEDGE = fixture(['.....', '.....', '.....', '##...', '.....']);
    let s = createBodyState({ x: 1.5 * TILE, y: 2 * TILE });
    for (let i = 0; i < 120; i++) s = stepBody(s, LEDGE, IDLE, STEP);
    let steps = 0;
    while (s.body.onGround && steps < 60) {
      s = stepBody(s, LEDGE, RIGHT, STEP);
      steps++;
    }
    expect(s.body.onGround).toBe(false);
    for (let i = 0; i < Math.ceil(COYOTE / STEP) + 2; i++) s = stepBody(s, LEDGE, IDLE, STEP);
    expect(s.coyote).toBe(0);
    s = stepBody(s, LEDGE, { left: false, right: false, jumpHeld: true, jumpPressed: true }, STEP);
    expect(s.jumped).toBe(false);
    expect(s.body.vy).toBeGreaterThanOrEqual(0);
  });

  it('drops a buffered jump once the buffer window has fully elapsed', () => {
    let s = createBodyState({ x: 2 * TILE, y: -30 * TILE });
    s = stepBody(s, FLAT, { left: false, right: false, jumpHeld: false, jumpPressed: true }, STEP);
    for (let i = 0; i < Math.ceil(JUMP_BUFFER / STEP) + 2; i++) s = stepBody(s, FLAT, IDLE, STEP);
    expect(s.jumpBuffer).toBe(0);
    let landedWithJump = false;
    let steps = 0;
    while (!s.body.onGround && steps < 1000) {
      s = stepBody(s, FLAT, IDLE, STEP);
      if (s.landed && s.jumped) landedWithJump = true;
      steps++;
    }
    expect(s.body.onGround).toBe(true);
    expect(landedWithJump).toBe(false);
  });

  it('buffers a jump pressed just before landing', () => {
    // Column 0 clears WALLS' overhang (cols 2-4 at row 2) and pillars (cols 1
    // and 5 at rows 4-5), so this falls straight to the row-6 floor.
    let s = createBodyState({ x: 0.5 * TILE, y: 0 });
    // Fall until one step above the floor, pressing jump early.
    let pressed = false;
    let jumpedAfterLanding = false;
    for (let i = 0; i < 240; i++) {
      const airborneAndClose = !s.body.onGround && s.body.vy > 0 && s.body.y > 4.5 * TILE;
      const input: Input =
        airborneAndClose && !pressed
          ? (pressed = true, { left: false, right: false, jumpHeld: true, jumpPressed: true })
          : { left: false, right: false, jumpHeld: pressed, jumpPressed: false };
      s = stepBody(s, WALLS, input, STEP);
      if (s.jumped && pressed) jumpedAfterLanding = true;
    }
    expect(pressed).toBe(true);
    expect(jumpedAfterLanding).toBe(true);
  });

  it('launches a jump whose buffer is still open at touchdown, and none that closed before it', () => {
    const start = createBodyState({ x: 2 * TILE, y: 0 });
    let landing = 0;
    for (let s = start; !s.landed; landing++) s = stepBody(s, FLAT, IDLE, STEP);
    /** Whether a press made `lead` steps before the touchdown step launches. */
    const launches = (lead: number) => {
      let s = start;
      for (let i = 1; i <= landing + 2; i++) {
        s = stepBody(s, FLAT, { ...IDLE, jumpPressed: i === landing - lead }, STEP);
        if (s.jumped) return true;
      }
      return false;
    };
    const open = Math.floor(JUMP_BUFFER / STEP);
    expect(landing).toBeGreaterThan(open + 1);
    expect(launches(open)).toBe(true);
    expect(launches(open + 1)).toBe(false);
  });

  it('cuts the jump short when the button is released', () => {
    let tall = createBodyState({ x: 3 * TILE, y: 5 * TILE });
    for (let i = 0; i < 120; i++) tall = stepBody(tall, WALLS, IDLE, STEP);
    const held = (() => {
      let s = stepBody(tall, WALLS, JUMP, STEP);
      let min = Infinity;
      for (let i = 0; i < 90; i++) {
        s = stepBody(s, WALLS, { ...JUMP, jumpPressed: false }, STEP);
        min = Math.min(min, s.body.y);
      }
      return min;
    })();
    const tapped = (() => {
      let s = stepBody(tall, WALLS, JUMP, STEP);
      let min = Infinity;
      for (let i = 0; i < 90; i++) {
        s = stepBody(s, WALLS, IDLE, STEP);
        min = Math.min(min, s.body.y);
      }
      return min;
    })();
    expect(tapped).toBeGreaterThan(held);
  });
});

describe('spikeOverlap', () => {
  it('detects a body standing in spikes', () => {
    const SPIKY = fixture(['.....', '..^..', '#####']);
    const on = createBodyState({ x: 2.5 * TILE, y: 1.5 * TILE });
    const off = createBodyState({ x: 0.5 * TILE, y: 1.5 * TILE });
    expect(spikeOverlap(on.body, SPIKY)).toBe(true);
    expect(spikeOverlap(off.body, SPIKY)).toBe(false);
  });

  it('spares a body in the air above the drawn spike or beside its slopes', () => {
    const SPIKY = fixture(['.....', '..^..', '#####']);
    /** A body with its feet `feet` below the spike tile's top. */
    const at = (x: number, feet: number) => createBodyState({ x, y: TILE + feet - BODY_H / 2 }).body;
    // The tip is 3.6 below the tile's top.
    expect(spikeOverlap(at(2.5 * TILE, 3), SPIKY)).toBe(false);
    expect(spikeOverlap(at(2.5 * TILE, 5), SPIKY)).toBe(true);
    // Reaching 3 units into the tile, over the foot of the slope.
    const beside = 2 * TILE + 3 - BODY_W / 2;
    expect(spikeOverlap(at(beside, 12), SPIKY)).toBe(false);
    expect(spikeOverlap(at(beside, TILE), SPIKY)).toBe(true);
  });
});

describe('? blocks and bonks', () => {
  // Row 0: a `?` at col 2. Rows 1-3: open air. Row 4: floor.
  const BONK_LEVEL = fixture([
    '..?..',
    '.....',
    '.....',
    '.....',
    '#####',
  ]);
  const JUMP: Input = { left: false, right: false, jumpHeld: true, jumpPressed: true };
  const JUMP_HELD: Input = { left: false, right: false, jumpHeld: true, jumpPressed: false };

  it('blocks horizontal motion, same as SOLID', () => {
    // A `?` wall two tiles tall — tall enough that a grounded body's own
    // height (which pokes up into the row above the floor) still meets it.
    const WALL = fixture(['.......', '.......', '.......', '.......', '..?....', '..?....', '#######']);
    let s = createBodyState({ x: 0.5 * TILE, y: 3 * TILE });
    const RIGHT: Input = { left: false, right: true, jumpHeld: false, jumpPressed: false };
    for (let i = 0; i < 240; i++) s = stepBody(s, WALL, RIGHT, STEP);
    // The `?` column is 2, so its left face is at 2 * TILE.
    expect(s.body.x + s.body.width / 2).toBeCloseTo(2 * TILE, 3);
  });

  it('reports a bonk with the struck cell on a real upward hit', () => {
    let s = createBodyState({ x: 2.5 * TILE, y: 4 * TILE });
    for (let i = 0; i < 60; i++) s = stepBody(s, BONK_LEVEL, { left: false, right: false, jumpHeld: false, jumpPressed: false }, STEP);
    expect(s.body.onGround).toBe(true);
    s = stepBody(s, BONK_LEVEL, JUMP, STEP);
    let bonked: BodyState['bonk'] = null;
    for (let i = 0; i < 120 && !bonked; i++) {
      s = stepBody(s, BONK_LEVEL, JUMP_HELD, STEP);
      if (s.bonk) bonked = s.bonk;
    }
    expect(bonked).toEqual({ cx: 2, cy: 0 });
  });

  it('bonks a `?` the head strikes beside a solid block', () => {
    const STRADDLE = fixture(['.#?..', '.....', '.....', '.....', '#####']);
    // Straddling columns 1 and 2, rising into both.
    let s = createBodyState({ x: 2 * TILE, y: TILE + BODY_H / 2 + 1 });
    s = { ...s, body: { ...s.body, vy: -400 } };
    s = stepBody(s, STRADDLE, JUMP_HELD, STEP);
    expect(s.bonk).toEqual({ cx: 2, cy: 0 });
  });

  it('never bonks while merely walking under the block', () => {
    let s = createBodyState({ x: 0.5 * TILE, y: 3.5 * TILE });
    const RIGHT: Input = { left: false, right: true, jumpHeld: false, jumpPressed: false };
    let sawBonk = false;
    for (let i = 0; i < 300; i++) {
      s = stepBody(s, BONK_LEVEL, RIGHT, STEP);
      if (s.bonk) sawBonk = true;
    }
    expect(sawBonk).toBe(false);
  });

  it('clears bonk on every step it did not just happen', () => {
    let s = createBodyState({ x: 2.5 * TILE, y: 4 * TILE });
    for (let i = 0; i < 60; i++) s = stepBody(s, BONK_LEVEL, { left: false, right: false, jumpHeld: false, jumpPressed: false }, STEP);
    s = stepBody(s, BONK_LEVEL, JUMP, STEP);
    for (let i = 0; i < 120 && !s.bonk; i++) s = stepBody(s, BONK_LEVEL, JUMP_HELD, STEP);
    expect(s.bonk).not.toBeNull();
    s = stepBody(s, BONK_LEVEL, JUMP_HELD, STEP);
    expect(s.bonk).toBeNull();
  });
});

describe('applyImpulse', () => {
  it('lifts a grounded body off the ground, so a jump pressed in the next step does not replace the bounce', () => {
    const grounded = run(createBodyState({ x: 2 * TILE, y: TILE }));
    expect(grounded.body.onGround).toBe(true);
    const bounced = applyImpulse(grounded, { vy: -300 });
    expect(bounced.body.onGround).toBe(false);
    const next = stepBody(bounced, FLAT, { ...IDLE, jumpPressed: true, jumpHeld: true }, STEP);
    expect(next.jumped).toBe(false);
    expect(next.body.vy).toBeGreaterThan(-300 - 1);
  });
});
