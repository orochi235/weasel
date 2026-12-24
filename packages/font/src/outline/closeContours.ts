import { getOwn } from '@weasel-js/registry';

/**
 * Close every contour of a glyph's path data.
 *
 * A glyph contour is closed by definition, but not every serializer writes
 * the `Z` that says so, and the omission is invisible until someone *strokes*
 * the outline: a fill closes the contour implicitly, while a stroke leaves the
 * closing edge unpainted, with a cap at each loose end. Normalized here rather
 * than in one parser so it covers every consumer-supplied `OutlineParser`.
 */
export function closeContours(d: string): string {
  const moves = movesIn(d);
  let out = '';
  let start = 0;
  for (const move of moves ?? looseMovesIn(d)) {
    if (move.at === 0) continue;
    const contour = d.slice(start, move.at).trimEnd();
    if (!move.relative || closed(contour)) {
      out += closeOne(contour);
      start = move.at;
    } else if (!moves) {
      // Path data this cannot read: a `Z` would move every contour after it.
      out += contour;
      start = move.at;
    } else {
      // A `Z` returns the pen to the contour's start, which the relative `m` is then measured from: its first step
      // grows by the way back, so every contour after it stays where it was.
      out += `${closeOne(contour)}m${num(move.dx + move.penX - move.startX)} ${num(move.dy + move.penY - move.startY)}`;
      start = move.firstPairEnd;
      if (d[start] === '.') out += ' ';
    }
  }
  return out + closeOne(d.slice(start).trimEnd());
}

/** Each `M` and `m` of path data {@link movesIn} cannot read, with nothing known of the pen. */
function looseMovesIn(d: string): Move[] {
  const moves: Move[] = [];
  for (let i = 0; i < d.length; i++) {
    if (d[i] !== 'M' && d[i] !== 'm') continue;
    moves.push({ at: i, relative: d[i] === 'm', dx: 0, dy: 0, firstPairEnd: i, penX: 0, penY: 0, startX: 0, startY: 0 });
  }
  return moves;
}

const closed = (contour: string): boolean => /[Zz]$/.test(contour);

function closeOne(contour: string): string {
  return contour.length === 0 || closed(contour) ? contour : `${contour}Z`;
}

const num = (v: number): string => String(Math.round(v * 1e9) / 1e9);

/** A moveto in path data: where it is, its first step, and the pen and contour start it moves from. */
interface Move {
  at: number;
  relative: boolean;
  dx: number;
  dy: number;
  /** Where the moveto's first coordinate pair ends in the path data. */
  firstPairEnd: number;
  penX: number;
  penY: number;
  startX: number;
  startY: number;
}

/** Coordinates each command takes per repetition; an arc's fourth and fifth are one-character flags. */
const ARITY: Record<string, number> = { M: 2, L: 2, T: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, A: 7, Z: 0 };
const NUMBER = /[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/y;

/** Every moveto of `d`, tracking the pen through the commands between them; `null` when `d` is not path data. */
function movesIn(d: string): Move[] | null {
  const moves: Move[] = [];
  let i = 0;
  let x = 0;
  let y = 0;
  let sx = 0;
  let sy = 0;
  const skip = (): void => {
    while (i < d.length && /[\s,]/.test(d[i]!)) i++;
  };
  const value = (flag: boolean): number | null => {
    skip();
    if (flag) return d[i] === '0' || d[i] === '1' ? Number(d[i++]) : null;
    NUMBER.lastIndex = i;
    const m = NUMBER.exec(d);
    if (!m) return null;
    i += m[0].length;
    return Number(m[0]);
  };
  for (skip(); i < d.length; skip()) {
    const letter = d[i]!;
    const op = letter.toUpperCase();
    const arity = getOwn(ARITY, op);
    if (arity === undefined) return null;
    const at = i++;
    const relative = letter !== op;
    if (op === 'Z') {
      [x, y] = [sx, sy];
      continue;
    }
    for (let rep = 0; ; rep++) {
      skip();
      if (rep > 0 && !/[-+.\d]/.test(d[i] ?? '')) break;
      const args: number[] = [];
      for (let k = 0; k < arity; k++) {
        const v = value(op === 'A' && (k === 3 || k === 4));
        if (v === null) return null;
        args.push(v);
      }
      const [ox, oy] = relative ? [x, y] : [0, 0];
      if (op === 'M' && rep === 0) {
        moves.push({ at, relative, dx: args[0]!, dy: args[1]!, firstPairEnd: i, penX: x, penY: y, startX: sx, startY: sy });
      }
      if (op === 'H') x = ox + args[0]!;
      else if (op === 'V') y = oy + args[0]!;
      else [x, y] = [ox + args[arity - 2]!, oy + args[arity - 1]!];
      if (op === 'M' && rep === 0) [sx, sy] = [x, y];
    }
  }
  return moves;
}
