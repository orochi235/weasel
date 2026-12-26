// apps/site/demos/__tests__/platformerEntities.test.ts
import { describe, it, expect } from 'vitest';
import { parseLevel, TILE } from '../platformer/level';
import { BODY_H, BODY_W, createBodyState, type Body } from '../platformer/physics';
import {
  ENEMY_H, ENEMY_W, createCoins, createEnemies, resolveContacts, stepEnemy, type Enemy, type StepStart,
} from '../platformer/entities';

/** A geometry fixture: no spawn or goal needed. */
const fixture = (rows: string[]) => parseLevel(rows, { markers: 'optional' });

const LEDGE = fixture([
  '.......',
  '.......',
  '.#####.',
  '.......',
]);

describe('createEnemies', () => {
  it('stands each enemy on the floor under its tile', () => {
    const [e] = createEnemies(LEDGE, [{ x: 3.5 * TILE, y: 1.5 * TILE }]);
    expect(e.y + ENEMY_H / 2).toBe(2 * TILE);
  });

  it('drops an enemy placed in the air onto the floor below it', () => {
    const [e] = createEnemies(LEDGE, [{ x: 3.5 * TILE, y: 0.5 * TILE }]);
    expect(e.y + ENEMY_H / 2).toBe(2 * TILE);
  });

  it('leaves out an enemy with no floor anywhere below it', () => {
    expect(createEnemies(LEDGE, [{ x: 0.5 * TILE, y: 0.5 * TILE }])).toEqual([]);
  });

  describe('leaves out an enemy whose box would stand partly inside a blocking tile', () => {
    const FLOOR = fixture(['.....', '.....', '#####']);
    const WALLED = fixture(['.....', '#....', '#####']);
    const BLOCKED = fixture(['.....', '?....', '#####']);
    const y = 1.5 * TILE;

    it('the level\'s left edge', () => {
      expect(createEnemies(FLOOR, [{ x: ENEMY_W / 2 - 1, y }])).toEqual([]);
    });

    it('a solid tile', () => {
      expect(createEnemies(WALLED, [{ x: TILE + ENEMY_W / 2 - 1, y }])).toEqual([]);
    });

    it('a ? block', () => {
      expect(createEnemies(BLOCKED, [{ x: TILE + ENEMY_W / 2 - 1, y }])).toEqual([]);
    });

    it('but keeps one standing flush against it', () => {
      expect(createEnemies(FLOOR, [{ x: ENEMY_W / 2, y }])).toHaveLength(1);
      expect(createEnemies(WALLED, [{ x: TILE + ENEMY_W / 2, y }])).toHaveLength(1);
      expect(createEnemies(FLOOR, [{ x: 5 * TILE - ENEMY_W / 2, y }])).toHaveLength(1);
    });
  });
});

describe('stepEnemy', () => {
  it('walks along its platform', () => {
    let e = createEnemies(LEDGE, [{ x: 3.5 * TILE, y: 1.5 * TILE }])[0];
    const startX = e.x;
    for (let i = 0; i < 30; i++) e = stepEnemy(e, LEDGE, 1 / 60);
    expect(e.x).not.toBeCloseTo(startX, 3);
  });

  it('turns around at a ledge rather than walking off', () => {
    let e = createEnemies(LEDGE, [{ x: 5 * TILE, y: 1.5 * TILE }])[0];
    e = { ...e, vx: 40 };
    for (let i = 0; i < 600; i++) {
      e = stepEnemy(e, LEDGE, 1 / 60);
      expect(e.x).toBeGreaterThan(1 * TILE - 1);
      expect(e.x).toBeLessThan(6 * TILE + 1);
    }
  });

  it('turns around at a wall', () => {
    const BOXED = fixture(['.....', '#...#', '#####']);
    let e = createEnemies(BOXED, [{ x: 2.5 * TILE, y: 1.5 * TILE }])[0];
    e = { ...e, vx: 40 };
    let reversed = false;
    for (let i = 0; i < 600; i++) {
      const before = Math.sign(e.vx);
      e = stepEnemy(e, BOXED, 1 / 60);
      if (Math.sign(e.vx) !== before) reversed = true;
    }
    expect(reversed).toBe(true);
  });

  it('walks along a one-way platform', () => {
    const PLATFORM = fixture(['.......', '.......', '.=====.', '.......']);
    let e = createEnemies(PLATFORM, [{ x: 3.5 * TILE, y: 1.5 * TILE }])[0];
    const startX = e.x;
    for (let i = 0; i < 30; i++) e = stepEnemy(e, PLATFORM, 1 / 60);
    expect(e.x).not.toBeCloseTo(startX, 3);
  });

  it('turns around at a ? block, which stops the player too', () => {
    const BOXED = fixture(['.....', '?...?', '#####']);
    let e = createEnemies(BOXED, [{ x: 2.5 * TILE, y: 1.5 * TILE }])[0];
    e = { ...e, vx: 40 };
    for (let i = 0; i < 600; i++) {
      e = stepEnemy(e, BOXED, 1 / 60);
      expect(e.x + ENEMY_W / 2).toBeLessThanOrEqual(4 * TILE + 1);
      expect(e.x - ENEMY_W / 2).toBeGreaterThanOrEqual(TILE - 1);
    }
  });

  it('advances its animation phase', () => {
    let e = createEnemies(LEDGE, [{ x: 3.5 * TILE, y: 1.5 * TILE }])[0];
    const start = e.phase;
    e = stepEnemy(e, LEDGE, 1 / 60);
    expect(e.phase).toBeGreaterThan(start);
  });
});

describe('resolveContacts', () => {
  const at = (x: number, y: number) => createBodyState({ x, y }).body;
  const bottom = (b: Body) => b.y + b.height / 2;
  const enemyAt = (x: number, y: number): Enemy => ({ x, y, vx: 40, alive: true, phase: 0 });
  /** A step that began with the body's bottom at `bottom` and nothing moving sideways. */
  const from = (body: Body, bottom: number, enemies: Enemy[] = []): StepStart => ({ x: body.x, bottom, enemyX: enemies.map((e) => e.x) });

  it('reports a coin the player overlaps, once', () => {
    const coins = createCoins([{ x: 100, y: 100 }]);
    const hits = resolveContacts(at(100, 100), from(at(100, 100), 111), [], coins, 0);
    expect(hits).toEqual([{ kind: 'coin', index: 0 }]);
    coins[0].taken = true;
    expect(resolveContacts(at(100, 100), from(at(100, 100), 111), [], coins, 0)).toEqual([]);
  });

  it('takes a coin by its circle, not the square around it', () => {
    const corner = { x: 100 + BODY_W / 2, y: 100 + BODY_H / 2 };
    const takes = (dx: number, dy: number) =>
      resolveContacts(at(100, 100), from(at(100, 100), 111), [], createCoins([{ x: corner.x + dx, y: corner.y + dy }]), 0).length === 1;
    expect(takes(5, 5)).toBe(false);
    expect(takes(4, 4)).toBe(true);
    expect(takes(5, -5)).toBe(true);
  });

  it('reads a fall through an enemy\'s top as a stomp, however deep the step lands', () => {
    const enemies = [enemyAt(100, 100)];
    const top = 100 - ENEMY_H / 2;
    for (const depth of [0.5, 5, 7.5]) {
      const body = { ...at(100, top + depth - BODY_H / 2), vy: 900 };
      expect(resolveContacts(body, from(body, top + depth - 7.5, enemies), enemies, [], 0), `${depth} deep`).toEqual([{ kind: 'stomp', index: 0 }]);
    }
  });

  it('tells a descending player\'s way in at the side from one over the corner', () => {
    const enemies = [enemyAt(100, 100)];
    const top = 100 - ENEMY_H / 2;
    const body = { ...at(100 - (ENEMY_W + BODY_W) / 2 + 1, top + 4 - BODY_H / 2), vy: 300 };
    expect(resolveContacts(body, from(body, top + 1.5, enemies), enemies, [], 0)).toEqual([{ kind: 'hurt', index: 0 }]);
    expect(resolveContacts(body, from(body, top - 1, enemies), enemies, [], 0)).toEqual([{ kind: 'stomp', index: 0 }]);
  });

  describe('reads which came first, the feet crossing the top or the boxes meeting across', () => {
    const top = 100 - ENEMY_H / 2;
    const reach = (ENEMY_W + BODY_W) / 2;
    // The body ends the step 2 units below the top and 1 unit inside the walker's side, from 2 units above it, so
    // its feet reach the top halfway through.
    const end = { ...at(100 - reach + 1, top + 2 - BODY_H / 2), vy: 300 };
    const startBottom = top - 2;
    const kind = (start: StepStart) => resolveContacts(end, start, [enemyAt(100, 100)], [], 0)[0]?.kind;

    it('a player moving sideways into a walker: in from the side when the feet cross first', () => {
      // Starts 6 units further out: halfway, it is still 2 outside.
      expect(kind({ x: end.x - 6, bottom: startBottom, enemyX: [100] })).toBe('hurt');
    });

    it('a player moving sideways into a walker: a stomp when the boxes already met', () => {
      expect(kind({ x: end.x + 0.5, bottom: startBottom, enemyX: [100] })).toBe('stomp');
    });

    it('a walker moving into a falling player: in from the side when the feet cross first', () => {
      expect(kind({ x: end.x, bottom: startBottom, enemyX: [106] })).toBe('hurt');
    });

    it('a walker moving into a falling player: a stomp when the boxes already met', () => {
      expect(kind({ x: end.x, bottom: startBottom, enemyX: [99.5] })).toBe('stomp');
    });

    it('a stomp at an exact corner tie', () => {
      // Starting 4 further out, it is 1 outside halfway; starting 2 out, it touches exactly as the feet reach the top.
      expect(kind({ x: end.x - 4, bottom: startBottom, enemyX: [100] })).toBe('hurt');
      expect(kind({ x: end.x - 2, bottom: startBottom, enemyX: [100] })).toBe('stomp');
    });
  });

  it('reads a side collision as a hurt', () => {
    const enemies = [enemyAt(100, 100)];
    const body = { ...at(100 - ENEMY_W / 2 - 2, enemies[0].y), vy: 0 };
    expect(resolveContacts(body, from(body, bottom(body), enemies), enemies, [], 0)).toEqual([{ kind: 'hurt', index: 0 }]);
  });

  it('suppresses hurt while the player is invulnerable but still takes coins', () => {
    const enemies = [enemyAt(100, 100)];
    const coins = createCoins([{ x: 100, y: 100 }]);
    const body = { ...at(100 - ENEMY_W / 2 - 2, 100), vy: 0 };
    expect(resolveContacts(body, from(body, bottom(body), enemies), enemies, coins, 0.5)).toEqual([{ kind: 'coin', index: 0 }]);
  });

  it('ignores a dead enemy', () => {
    const enemies = [enemyAt(100, 100)];
    enemies[0].alive = false;
    expect(resolveContacts({ ...at(100, 100), vy: 0 }, from(at(100, 100), 111, enemies), enemies, [], 0)).toEqual([]);
  });
});
