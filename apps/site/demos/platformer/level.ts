// apps/site/demos/platformer/level.ts
import { polygonFromPoints } from '@weasel-js/geom';

/** Side length of one tile, in world units. */
export const TILE = 24;

export const EMPTY = 0;
export const SOLID = 1;
export const ONEWAY = 2;
export const SPIKE = 3;
/** A `?` block: solid on all sides, like `SOLID`, but physics reports which
 *  cell a ceiling hit landed on so the demo can tell a bonk from ordinary
 *  ceiling. */
export const QUESTION = 4;

/** A spike's outline within its tile: what is drawn, and what hurts. */
export const SPIKE_PATH = polygonFromPoints([
  { x: 0, y: TILE },
  { x: TILE / 2, y: TILE * 0.15 },
  { x: TILE, y: TILE },
]);

export interface Vec2 {
  x: number;
  y: number;
}

export interface Level {
  cols: number;
  rows: number;
  /** Geometry only, row-major, `cols * rows` entries. */
  tiles: Uint8Array;
  spawn: Vec2;
  goal: Vec2;
  coins: Vec2[];
  enemies: Vec2[];
  widthPx: number;
  heightPx: number;
}

const GEOMETRY: Record<string, number> = { '#': SOLID, '=': ONEWAY, '^': SPIKE, '?': QUESTION };
const ENTITIES = new Set(['S', 'G', 'o', 'e']);

export interface ParseLevelOptions {
  /** `'required'` (the default): a level has exactly one `S` and one `G`.
   *  `'optional'`: at most one of each, the missing one at (0, 0) — for a
   *  fixture that tests geometry alone. */
  markers?: 'required' | 'optional';
}

/**
 * `#` solid, `=` one-way platform, `^` spike, `?` question block (solid, but
 * bonkable from below), `o` coin, `e` enemy, `S` spawn, `G` goal, `.` air.
 * Entity glyphs leave air behind in the tile grid.
 */
export function parseLevel(lines: string[], options: ParseLevelOptions = {}): Level {
  const cols = lines[0]?.length ?? 0;
  if (lines.some((r) => r.length !== cols)) {
    throw new Error('parseLevel: ragged rows — every row must be the same length');
  }
  const level: Level = {
    cols,
    rows: lines.length,
    tiles: new Uint8Array(cols * lines.length),
    spawn: { x: 0, y: 0 },
    goal: { x: 0, y: 0 },
    coins: [],
    enemies: [],
    widthPx: cols * TILE,
    heightPx: lines.length * TILE,
  };
  const center = (cx: number, cy: number): Vec2 => ({ x: (cx + 0.5) * TILE, y: (cy + 0.5) * TILE });
  // Where each marker was found, so a second one can name the first.
  const seen: Record<'S' | 'G', [number, number] | null> = { S: null, G: null };

  lines.forEach((row, cy) => {
    for (let cx = 0; cx < cols; cx++) {
      const ch = row[cx];
      const geom = GEOMETRY[ch];
      if (geom !== undefined) {
        level.tiles[cy * cols + cx] = geom;
        continue;
      }
      // A mistyped glyph would otherwise become air, and an 80-wide hand-authored
      // level makes that typo invisible until something falls through the floor.
      if (ch !== '.' && !ENTITIES.has(ch)) {
        throw new Error(`parseLevel: unknown glyph "${ch}" at column ${cx}, row ${cy}`);
      }
      if (ch === 'S' || ch === 'G') {
        const first = seen[ch];
        if (first) {
          throw new Error(
            `parseLevel: a second "${ch}" at column ${cx}, row ${cy}; the first is at column ${first[0]}, row ${first[1]}`,
          );
        }
        seen[ch] = [cx, cy];
        if (ch === 'S') level.spawn = center(cx, cy);
        else level.goal = center(cx, cy);
      } else if (ch === 'o') level.coins.push(center(cx, cy));
      else if (ch === 'e') level.enemies.push(center(cx, cy));
    }
  });
  // A level with no spawn starts the player half outside its corner, and no
  // goal puts the flagpole at x = 0: both as invisible as a typo until played.
  if ((options.markers ?? 'required') === 'required') {
    for (const [ch, name] of [['S', 'spawn'], ['G', 'goal']] as const) {
      if (!seen[ch]) throw new Error(`parseLevel: no "${ch}" (${name}) in the level`);
    }
  }
  return level;
}

/**
 * The left and right edges read SOLID at every row, above and below the level
 * too, so a body can never walk out of it. Above and below read EMPTY: a jump near the ceiling is free, and falling off
 * the bottom must actually fall — a solid lower edge would catch the player on
 * an invisible floor and the out-of-bounds death could never fire.
 */
export function tileAt(level: Level, cx: number, cy: number): number {
  if (cx < 0 || cx >= level.cols) return SOLID;
  if (cy < 0 || cy >= level.rows) return EMPTY;
  return level.tiles[cy * level.cols + cx];
}

/** A tile no body passes through, from any side. */
export const blocksMotion = (t: number): boolean => t === SOLID || t === QUESTION;

/** A tile a body can stand on: a blocking one or a one-way platform. */
export const standable = (t: number): boolean => blocksMotion(t) || t === ONEWAY;

/** World x/y → tile column/row. */
export const toCol = (x: number): number => Math.floor(x / TILE);
export const toRow = (y: number): number => Math.floor(y / TILE);
