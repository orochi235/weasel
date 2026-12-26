// apps/site/demos/platformer/world.ts
import { pushCallout, stepCallouts, type Callout } from './callouts';
import { createCamera, type Camera } from './camera';
import {
  createCoins,
  createEnemies,
  resolveContacts,
  stepEnemy,
  INVULN,
  type Coin,
  type Enemy,
} from './entities';
import { flagpoleAt, grabsPole, SLIDE_SPEED, type Flagpole } from './flagpole';
import { TILE, type Vec2 } from './level';
import {
  applyImpulse, createBodyState, spikeOverlap, stepBody, STEP, type BodyState, type Input,
} from './physics';
import { createAnimState, nextAnimState, type AnimState } from './animState';
import { CLIPS } from './clips';
import type { SoundName } from './sfx';
import { WORLD } from './worldLevel';

/** How long a bonk callout stays up. */
const OW_CALLOUT_TTL = 0.9;
const COINS_PER_LIFE = 5;
const HEALTHCARE_CALLOUT_TTL = 1.6;
/** An enemy hit's push away from the enemy: its speed, and how long it holds. */
const KNOCKBACK_SPEED = 120;
const KNOCKBACK_CARRY = 0.2;
/** Seconds the player stays in the hurt pose: the whole clip, recovery included. */
const HURT_HOLD = CLIPS.hurt.duration / 1000;
/** Seconds of screen shake after a first or second bonk. */
export const SHAKE_DURATION = 0.25;
/** World units of camera jitter at the shake's peak. */
export const SHAKE_MAGNITUDE = 3;

export interface GameRefs {
  camera: Camera;
  player: BodyState;
  anim: AnimState;
  /** Seconds of remaining invulnerability. */
  invuln: number;
  /** Accumulated real time not yet consumed by a fixed step. */
  accumulator: number;
  enemies: Enemy[];
  coins: Coin[];
  lives: number;
  score: number;
  elapsed: number;
  outcome: 'playing' | 'won' | 'lost';
  /** Seconds of screen shake remaining. */
  shake: number;
  /** Non-null once the pole is caught: the descent, in world units. */
  slide: { y: number; done: boolean } | null;
  /** Seconds since the run was lost, or since the slide reached the ground. Its own clock: `elapsed`
   *  stops with the simulation, and the ending needs to keep fading after that. */
  ended: number;
  /** Seconds of presentation time: it advances in `stepWorld` and `stepEnding`
   *  alike, so what moves on it (callouts, the shake's jitter) keeps moving
   *  after the run is decided, when `elapsed` stops. */
  clock: number;
  /** Born, aged and expired on `clock`. */
  callouts: Callout[];
}

/**
 * Everything the simulation wants to tell the presentation layer. Each demo
 * supplies its own — audio, blur and shake are rendering concerns, and a
 * headless test passes no-ops.
 */
export interface WorldHooks {
  sound(name: SoundName, gain?: number): void;
  /** A sound with a place in the world, for the engine to spatialize. */
  soundAt(name: SoundName, at: Vec2, gain?: number): void;
  /** Drop the music bed under a hit. */
  duck(): void;
  /** A head knock landed. */
  bonk(): void;
  /** The pole was caught, the hard way. */
  flagImpact(): void;
}

export const NO_HOOKS: WorldHooks = {
  sound: () => {},
  soundAt: () => {},
  duck: () => {},
  bonk: () => {},
  flagImpact: () => {},
};

export const freshGame = (): GameRefs => ({
  camera: createCamera(WORLD.spawn),
  player: createBodyState(WORLD.spawn),
  anim: createAnimState(),
  invuln: 0,
  accumulator: 0,
  enemies: createEnemies(WORLD, WORLD.enemies),
  coins: createCoins(WORLD.coins),
  lives: 3,
  score: 0,
  elapsed: 0,
  outcome: 'playing',
  shake: 0,
  slide: null,
  ended: 0,
  clock: 0,
  callouts: [],
});

/** Every hit the player takes says so, from just above the player's head. */
function sayOw(g: GameRefs): void {
  const { x, y, height } = g.player.body;
  g.callouts = pushCallout(g.callouts, {
    text: 'ow',
    anchor: { kind: 'world', at: { x, y: y - height / 2 } },
    bornAt: g.clock,
    ttl: OW_CALLOUT_TTL,
  });
}

/** One fixed step of simulation. Mutates `g` in place. */
export function stepWorld(g: GameRefs, step: Input, hooks: WorldHooks): void {
  const start = {
    x: g.player.body.x,
    bottom: g.player.body.y + g.player.body.height / 2,
    enemyX: g.enemies.map((e) => e.x),
  };
  g.player = stepBody(g.player, WORLD, step, STEP);
  if (g.player.jumped) hooks.sound('jump', 0.6);
  if (g.player.landed) hooks.sound('land', 0.5);
  g.invuln = Math.max(0, g.invuln - STEP);
  if (spikeOverlap(g.player.body, WORLD) && g.invuln <= 0) {
    g.invuln = INVULN;
    g.lives--;
    g.player = applyImpulse(g.player, { vy: -300 });
    hooks.sound('hurt');
    hooks.duck();
    sayOw(g);
  }

  g.elapsed += STEP;
  g.clock += STEP;
  g.shake = Math.max(0, g.shake - STEP);
  g.callouts = stepCallouts(g.callouts, g.clock);

  // A bonk requires the ceiling branch of resolveY to have actually fired
  // this step — walking under a `?` block never sets it. It always knocks, but
  // like every other hit it costs a life only outside invulnerability.
  if (g.player.bonk && g.outcome === 'playing') {
    const at = { x: (g.player.bonk.cx + 0.5) * TILE, y: (g.player.bonk.cy + 0.5) * TILE };
    hooks.soundAt('hurt', at, 0.7);
    g.shake = SHAKE_DURATION;
    hooks.bonk();
    if (g.invuln <= 0) {
      sayOw(g);
      g.lives--;
      g.invuln = INVULN;
      hooks.duck();
    }
  }

  g.enemies = g.enemies.map((e) => stepEnemy(e, WORLD, STEP));

  for (const hit of resolveContacts(g.player.body, start, g.enemies, g.coins, g.invuln)) {
    if (hit.kind === 'coin') {
      g.coins[hit.index].taken = true;
      g.score++;
      hooks.sound('coin', 0.5);
      if (g.score % COINS_PER_LIFE === 0) {
        g.lives++;
        g.callouts = pushCallout(g.callouts, {
          text: 'FREE HEALTHCARE',
          anchor: { kind: 'screen' },
          bornAt: g.clock,
          ttl: HEALTHCARE_CALLOUT_TTL,
        });
      }
    } else if (hit.kind === 'stomp') {
      const victim = g.enemies[hit.index];
      g.enemies[hit.index].alive = false;
      g.player = applyImpulse(g.player, { vy: -300 });
      hooks.soundAt('stomp', { x: victim.x, y: victim.y }, 0.7);
    } else {
      g.invuln = INVULN;
      g.lives--;
      const away = Math.sign(g.player.body.x - g.enemies[hit.index].x) || -g.player.body.facing;
      g.player = applyImpulse(g.player, { vx: away * KNOCKBACK_SPEED, vy: -280 }, KNOCKBACK_CARRY);
      hooks.sound('hurt');
      hooks.duck();
      sayOw(g);
    }
  }

  // Falling out of the level costs a life and returns to the spawn.
  if (g.player.body.y > WORLD.heightPx + 100) {
    g.lives--;
    g.player = createBodyState(WORLD.spawn);
    g.camera = createCamera(WORLD.spawn);
    g.invuln = INVULN;
    hooks.sound('hurt');
    hooks.duck();
    sayOw(g);
  }

  if (g.lives <= 0 && g.outcome === 'playing') {
    g.outcome = 'lost';
  } else if (grabsPole(g.player.body, POLE) && g.outcome === 'playing') {
    g.outcome = 'won';
    // Centred on the pole, which is the joke: it goes between the legs.
    g.player = {
      ...g.player,
      body: { ...g.player.body, x: POLE.x, vx: 0, vy: 0 },
    };
    g.slide = { y: g.player.body.y, done: false };
    g.shake = SHAKE_DURATION;
    hooks.flagImpact();
  }

  g.anim = nextAnimState(
    g.anim,
    {
      onGround: g.player.body.onGround,
      vx: g.player.body.vx,
      vy: g.player.body.vy,
      hurt: g.invuln > INVULN - HURT_HOLD,
      onPole: g.slide !== null,
    },
    STEP,
  );
}

export const POLE: Flagpole = flagpoleAt(WORLD.goal);

/**
 * The run is over; only the flagpole slide and the player's grip on it still move. Kept apart from
 * `stepWorld` because it must keep running after the simulation stops.
 */
export function stepEnding(g: GameRefs, dt: number, hooks: WorldHooks): void {
  g.clock += dt;
  g.shake = Math.max(0, g.shake - dt);
  g.callouts = stepCallouts(g.callouts, g.clock);
  if (g.slide) {
    // The grip goes on settling after the feet are down.
    g.anim = nextAnimState(g.anim, { onGround: false, vx: 0, vy: 0, hurt: false, onPole: true }, dt);
  }
  if (!g.slide || g.slide.done) {
    // `ended` drives the ending card's fade, so it starts at the landing rather
    // than at the impact — the slide is the beat, and a card over it hides it.
    g.ended += dt;
    return;
  }

  const floor = POLE.baseY - g.player.body.height / 2;
  const sliding = Math.min(Math.max((floor - g.slide.y) / SLIDE_SPEED, 0), dt);
  const y = Math.min(g.slide.y + SLIDE_SPEED * dt, floor);
  g.slide = { y, done: y >= floor };
  if (g.slide.done) g.ended += dt - sliding;
  g.player = { ...g.player, body: { ...g.player.body, y, x: POLE.x } };
  if (g.slide.done) hooks.sound('goal', 0.9);
}

/**
 * Consume `frame` seconds of real time as whole fixed steps. `nextInput` is
 * called once per step rather than once per frame, so a jump press is consumed
 * by exactly one step even when a slow frame runs several. The step that decides
 * the run is the last: the rest of the frame belongs to `stepEnding`.
 */
export function advanceWorld(
  g: GameRefs,
  frame: number,
  nextInput: () => Input,
  hooks: WorldHooks,
): void {
  g.accumulator += frame;
  while (g.accumulator >= STEP && g.outcome === 'playing') {
    g.accumulator -= STEP;
    stepWorld(g, nextInput(), hooks);
  }
  if (g.outcome === 'playing') return;
  const rest = g.accumulator;
  g.accumulator = 0;
  stepEnding(g, rest, hooks);
}

/**
 * One frame of the run: the ending once it is decided, the simulation while it
 * plays and is `running`. Returns whether the run is live after it: running and
 * undecided, even on a frame too short to reach a fixed step. A frame that does
 * not simulate still reads the input, so a jump pressed while paused is spent
 * there rather than fired on the resume.
 */
export function frameWorld(
  g: GameRefs,
  frame: number,
  running: boolean,
  nextInput: () => Input,
  hooks: WorldHooks,
): boolean {
  if (g.outcome !== 'playing') stepEnding(g, frame, hooks);
  if (running && g.outcome === 'playing') advanceWorld(g, frame, nextInput, hooks);
  else nextInput();
  return running && g.outcome === 'playing';
}
