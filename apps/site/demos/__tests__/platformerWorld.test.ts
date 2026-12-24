// apps/site/demos/__tests__/platformerWorld.test.ts
import { describe, it, expect } from 'vitest';
import { SOLID, TILE, tileAt, toCol, toRow } from '../platformer/level';
import { WORLD } from '../platformer/worldLevel';
import { advanceWorld, frameWorld, freshGame, NO_HOOKS, POLE, stepEnding, stepWorld, type GameRefs } from '../platformer/world';
import { BODY_H, STEP } from '../platformer/physics';
import { CLIPS } from '../platformer/clips';

describe('WORLD', () => {
  it('is 80 by 16 tiles', () => {
    expect(WORLD.cols).toBe(80);
    expect(WORLD.rows).toBe(16);
  });

  it('spawns the player standing on solid ground', () => {
    const below = tileAt(WORLD, toCol(WORLD.spawn.x), toRow(WORLD.spawn.y) + 1);
    expect(below).toBe(SOLID);
  });

  it('has a goal to the right of the spawn', () => {
    expect(WORLD.goal.x).toBeGreaterThan(WORLD.spawn.x + 40 * TILE);
  });

  it('has coins and enemies to find', () => {
    expect(WORLD.coins.length).toBeGreaterThanOrEqual(6);
    expect(WORLD.enemies.length).toBeGreaterThanOrEqual(3);
  });

  it('gives every enemy solid ground under its feet', () => {
    for (const e of WORLD.enemies) {
      expect(tileAt(WORLD, toCol(e.x), toRow(e.y) + 1), `enemy at ${e.x},${e.y}`).toBe(SOLID);
    }
  });
});

describe('stepWorld — damage', () => {
  const idle = { left: false, right: false, jumpHeld: false, jumpPressed: false };
  const ows = (g: GameRefs) => g.callouts.filter((c) => c.text === 'ow');

  it('says ow when an enemy hits the player', () => {
    const g = freshGame();
    const { x, y } = g.player.body;
    g.enemies = [{ x, y, vx: 0, alive: true, phase: 0 }];
    const lives = g.lives;
    stepWorld(g, idle, NO_HOOKS);
    expect(g.lives).toBe(lives - 1);
    expect(ows(g)).toHaveLength(1);
  });

  it('plays the whole hurt clip after a hit', () => {
    const g = freshGame();
    const { x, y } = g.player.body;
    g.enemies = [{ x, y, vx: 0, alive: true, phase: 0 }];
    stepWorld(g, idle, NO_HOOKS);
    let reached = 0;
    for (let i = 0; i < 120 && g.anim.current === 'hurt'; i++) {
      reached = g.anim.phase;
      stepWorld(g, idle, NO_HOOKS);
    }
    expect(g.anim.current).not.toBe('hurt');
    expect(reached).toBeCloseTo(CLIPS.hurt.duration, 6);
  });

  it('costs one life when two enemies touch the player in one step', () => {
    const g = freshGame();
    const { x, y } = g.player.body;
    g.enemies = [{ x, y, vx: 0, alive: true, phase: 0 }, { x: x + 2, y, vx: 0, alive: true, phase: 0 }];
    stepWorld(g, idle, NO_HOOKS);
    expect(g.lives).toBe(2);
    expect(ows(g)).toHaveLength(1);
  });

  it('ducks the music when the player falls out of the level', () => {
    const g = freshGame();
    g.player = { ...g.player, body: { ...g.player.body, y: WORLD.heightPx + 200 } };
    let ducks = 0;
    stepWorld(g, idle, { ...NO_HOOKS, duck: () => ducks++ });
    expect(g.lives).toBe(2);
    expect(ducks).toBe(1);
  });

  /** The player just under WORLD's first `?` block (column 3, row 12), rising into it. */
  const underBlock = (g: GameRefs) => {
    g.player = { ...g.player, body: { ...g.player.body, x: 3.5 * TILE, y: 13 * TILE + BODY_H / 2 + 1, vy: -400 } };
  };

  it('costs a life for a bonk', () => {
    const g = freshGame();
    underBlock(g);
    stepWorld(g, { ...idle, jumpHeld: true }, NO_HOOKS);
    expect(g.lives).toBe(2);
    expect(ows(g)).toHaveLength(1);
  });

  it('costs no life for a bonk while invulnerable, though it still knocks', () => {
    const g = freshGame();
    underBlock(g);
    g.invuln = 1;
    let bonks = 0;
    stepWorld(g, { ...idle, jumpHeld: true }, { ...NO_HOOKS, bonk: () => { bonks++; } });
    expect(bonks).toBe(1);
    expect(g.lives).toBe(3);
    expect(ows(g)).toHaveLength(0);
  });

  it('costs a life for landing in spikes', () => {
    const g = freshGame();
    // WORLD's first spikes are at columns 20 and 21 of row 14.
    g.player = { ...g.player, body: { ...g.player.body, x: 20.5 * TILE, y: 14.5 * TILE } };
    stepWorld(g, idle, NO_HOOKS);
    expect(g.lives).toBe(2);
    expect(ows(g)).toHaveLength(1);
  });

  it('knocks the player away from the enemy that hit them, whatever key is held', () => {
    const g = freshGame();
    const { x, y } = g.player.body;
    // The enemy is just left of the player, who is running into it.
    g.enemies = [{ x: x - 10, y, vx: 0, alive: true, phase: 0 }];
    const run = { ...idle, left: true };
    stepWorld(g, run, NO_HOOKS);
    expect(g.lives).toBe(2);
    for (let i = 0; i < 10; i++) stepWorld(g, run, NO_HOOKS);
    expect(g.player.body.x).toBeGreaterThan(x);
  });

  it('bounces the player clear of spikes with jump released', () => {
    const g = freshGame();
    g.player = { ...g.player, body: { ...g.player.body, x: 20.5 * TILE, y: 14.5 * TILE } };
    const start = g.player.body.y;
    let top = start;
    for (let i = 0; i < 30; i++) {
      stepWorld(g, idle, NO_HOOKS);
      top = Math.min(top, g.player.body.y);
    }
    // -300 against gravity 1800 rises 25 units; clipped to the jump cut it would rise 5.
    expect(start - top).toBeGreaterThan(20);
  });

  it('says ow when the player falls out of the level', () => {
    const g = freshGame();
    g.player = { ...g.player, body: { ...g.player.body, y: WORLD.heightPx + 200 } };
    stepWorld(g, idle, NO_HOOKS);
    expect(ows(g)).toHaveLength(1);
  });
});

describe('advanceWorld', () => {
  const idle = { left: false, right: false, jumpHeld: false, jumpPressed: false };

  it('stops stepping at the step that decides the run', () => {
    const g = freshGame();
    g.lives = 1;
    const { x, y } = g.player.body;
    g.enemies = [{ x, y, vx: 0, alive: true, phase: 0 }];
    // A coin the player would reach a few steps after the hit.
    g.coins = [{ x, y: y - 20, taken: false }];
    const elapsed = g.elapsed;
    const clock = g.clock;
    advanceWorld(g, 0.1, () => idle, NO_HOOKS);
    expect(g.outcome).toBe('lost');
    expect(g.elapsed).toBeCloseTo(elapsed + STEP, 9);
    expect(g.score).toBe(0);
    expect(g.lives).toBe(0);
    // The rest of the frame goes to the ending.
    expect(g.clock).toBeCloseTo(clock + 0.1, 9);
    expect(g.accumulator).toBe(0);
  });
});

describe('stepEnding', () => {
  const idle = { left: false, right: false, jumpHeld: false, jumpPressed: false };

  it('lets the last hit\'s callout expire after the run is lost', () => {
    const g = freshGame();
    g.lives = 1;
    const { x, y } = g.player.body;
    g.enemies = [{ x, y, vx: 0, alive: true, phase: 0 }];
    stepWorld(g, idle, NO_HOOKS);
    expect(g.outcome).toBe('lost');
    expect(g.callouts).toHaveLength(1);
    for (let i = 0; i < 120; i++) stepEnding(g, 1 / 60, NO_HOOKS);
    expect(g.callouts).toHaveLength(0);
  });

  it('keeps the clock the shake jitters on running after the run is decided', () => {
    const g = freshGame();
    g.outcome = 'won';
    const clock = g.clock;
    stepEnding(g, 0.1, NO_HOOKS);
    expect(g.clock).toBeCloseTo(clock + 0.1, 9);
  });
});

describe('stepEnding on the slide', () => {
  /** A won run with the player `above` world units over the foot of the pole. */
  const sliding = (above: number) => {
    const g = freshGame();
    g.outcome = 'won';
    g.slide = { y: POLE.baseY - BODY_H / 2 - above, done: false };
    return g;
  };

  it('starts the ending clock at the landing, however the time is cut into frames', () => {
    // 1.8 units take 0.02 s at 90 a second.
    for (const frames of [[0.1], [0.015, 0.045, 0.04]]) {
      const g = sliding(1.8);
      let goals = 0;
      const hooks = { ...NO_HOOKS, sound: (name: string) => { if (name === 'goal') goals++; } };
      for (const dt of frames) stepEnding(g, dt, hooks);
      expect(g.ended).toBeCloseTo(0.08, 9);
      expect(goals).toBe(1);
    }
  });

  it('settles into the grip after a catch at the foot of the pole', () => {
    const g = sliding(0);
    for (let i = 0; i < 60; i++) stepEnding(g, 1 / 60, NO_HOOKS);
    expect(g.anim.current).toBe('pole');
    expect(g.anim.phase).toBe(CLIPS.pole.duration);
    expect(g.anim.fade).toBe(1);
  });

  it('holds the ending clock at 0 until the slide lands', () => {
    const g = sliding(60);
    stepEnding(g, 0.1, NO_HOOKS);
    expect(g.slide!.done).toBe(false);
    expect(g.ended).toBe(0);
  });
});

describe('frameWorld', () => {
  it('spends a jump pressed while paused instead of firing it on the resume', () => {
    const g = freshGame();
    let pressed = true;
    const input = () => {
      const jumpPressed = pressed;
      pressed = false;
      return { left: false, right: false, jumpHeld: false, jumpPressed };
    };
    let jumps = 0;
    const hooks = { ...NO_HOOKS, sound: (name: string) => { if (name === 'jump') jumps++; } };
    expect(frameWorld(g, STEP, false, input, hooks)).toBe(false);
    for (let i = 0; i < 30; i++) frameWorld(g, STEP, true, input, hooks);
    expect(jumps).toBe(0);
  });

  const idle = { left: false, right: false, jumpHeld: false, jumpPressed: false };

  it('answers that the run is live on a frame too short for a step, and not while paused', () => {
    const g = freshGame();
    expect(frameWorld(g, STEP / 2, true, () => idle, NO_HOOKS)).toBe(true);
    expect(g.elapsed).toBe(0);
    expect(frameWorld(g, STEP / 2, false, () => idle, NO_HOOKS)).toBe(false);
  });

  it('answers that the run is over on the frame that decides it, reading input once', () => {
    const g = freshGame();
    g.lives = 1;
    const { x, y } = g.player.body;
    g.enemies = [{ x, y, vx: 0, alive: true, phase: 0 }];
    let reads = 0;
    expect(frameWorld(g, STEP, true, () => { reads++; return idle; }, NO_HOOKS)).toBe(false);
    expect(g.outcome).toBe('lost');
    expect(reads).toBe(1);
  });
});
