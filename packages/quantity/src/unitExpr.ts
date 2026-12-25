import { MINUS_SIGN } from './number';
import { addDecimals, convertUnitValue, entryScale, unitScale, withSpellings, type Unit, type UnitSystem } from './units';

/**
 * Arithmetic over values in different units, as plain data: `50% + 2ft`
 * parses once and resolves against whatever context it is handed, so a stored
 * expression follows a parent that resizes. `value` nodes are the leaves.
 */
export type UnitExpr =
  | { op: 'value'; value: number; unit?: Unit }
  | { op: 'neg'; of: UnitExpr }
  | { op: 'add' | 'sub' | 'mul' | 'div'; left: UnitExpr; right: UnitExpr };

type BinaryExpr = Extract<UnitExpr, { left: UnitExpr }>;

/** What a {@link UnitExpr} resolves against. */
export interface UnitExprContext {
  unitSystem?: UnitSystem;
  /** What `100%` is, in base units. A `%` term throws without it, unless the
   *  unit system carries a `%` unit of its own. */
  percentOf?: number;
}

type Token = { kind: 'value'; value: number; unit?: Unit } | { kind: 'op'; op: string };

/** A number as `parseNumber` reads one: `5.`, `.5` and `1e3` included. */
const TOKEN = /\s*(?:((?:\d+(?:\.\d*)?|\.\d+)(?:[eE][-+−]?\d+)?)\s*([^\s\d.+\-−*×/÷()]+)?|([+\-−*×/÷()]))/y;
/** A fraction written straight onto its unit, `3/4in`: whole numbers, no space around the `/` or before the unit. */
const FRACTION = /\s*(\d+)\/(\d+)/y;
const UNIT = /[^\s\d.+\-−*×/÷()]+/y;
const EXPONENT = /[eE][-+−]?\d/y;
const OPS: Record<string, string> = { [MINUS_SIGN]: '-', '×': '*', '÷': '/' };

/** How deeply an expression may nest parentheses and signs: far past any typed one, and short of the call stack. */
const MAX_DEPTH = 1000;

const hasUnit = (t: Token | undefined): boolean => t?.kind === 'value' && t.unit !== undefined;

/** `names` that hold a character a unit name otherwise cannot (an operator, a digit, a dot), longest first. */
function unusualNames(names: readonly string[]): string[] {
  return names.filter((n) => /[\s\d.+\-−*×/÷()]/.test(n)).sort((a, b) => b.length - a.length);
}

const COMPLETE_NUMBER = /^(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][-+−]?\d+)?$/;
const UNIT_CHAR = /[^\s\d.+\-−*×/÷()]/;

/** The names a unit system carries: the unusual ones, which lexing would split, and every one. */
interface Names {
  unusual: readonly string[];
  all: ReadonlySet<string>;
}

const NO_NAMES: Names = { unusual: [], all: new Set() };

/**
 * The carried name at `start` that ends there as a unit: not followed by a unit character. One ending in digits and
 * followed by more of a number gives those digits to the next term where the name without them is a unit too, as
 * `parseNumber` does: `3m20cm` with `m` and `m2` is 3 m and 20 cm, and with `m2` alone `2m23cm2` is 2 m2 and 3 cm2.
 */
function carriedUnitAt(text: string, start: number, names: Names): string | undefined {
  return names.unusual.find((name) => {
    if (!text.startsWith(name, start)) return false;
    const next = text.charAt(start + name.length);
    if (UNIT_CHAR.test(next)) return false;
    return !(/[\d.]/.test(next) && names.all.has(name.replace(/\d+$/, '')));
  });
}

function fractionUnit(text: string, start: number, names: Names): string | undefined {
  const named = carriedUnitAt(text, start, names);
  if (named !== undefined) return named;
  UNIT.lastIndex = start;
  const lexed = UNIT.exec(text)?.[0];
  EXPONENT.lastIndex = start;
  return lexed === undefined || lexed.startsWith(',') || EXPONENT.test(text) ? undefined : lexed;
}

function readLiteral(m: RegExpExecArray, end: number, names: Names): { number: string; unit?: string; end: number } {
  const number = m[1]!;
  const lexed = m[2];
  const afterSpace = end - (lexed?.length ?? 0);
  const named = carriedUnitAt(m.input, afterSpace, names);
  if (named !== undefined) return { number, unit: named, end: afterSpace + named.length };

  const start = m.index + m[0].indexOf(number);
  if (names.unusual.length > 0) {
    for (let split = number.length - 1; split > 0; split--) {
      const unit = carriedUnitAt(m.input, start + split, names);
      if (unit === undefined || split + unit.length < number.length) continue;
      const prefix = number.slice(0, split);
      if (COMPLETE_NUMBER.test(prefix)) return { number: prefix, unit, end: start + split + unit.length };
    }
  }
  return { number, unit: lexed, end };
}

function tokenize(text: string, names: Names): Token[] {
  const tokens: Token[] = [];
  let at = 0;
  const end = text.trimEnd().length;
  while (at < end) {
    FRACTION.lastIndex = at;
    const f = FRACTION.exec(text);
    const onto = f ? fractionUnit(text, FRACTION.lastIndex, names) : undefined;
    if (f && onto !== undefined) {
      const d = Number(f[2]);
      if (d === 0) throw new Error(`unitExpr: cannot divide by zero, in '${text}'`);
      if (!Number.isFinite(d)) throw new Error(`unitExpr: '${f[2]}' is past the range of a number, in '${text}'`);
      at = FRACTION.lastIndex + onto.length;
      const prev = tokens.at(-1);
      // A whole number before it makes a mixed number: `5 1/2in`.
      const whole = prev?.kind === 'value' && prev.unit === undefined && Number.isInteger(prev.value) ? tokens.pop()! as { value: number } : null;
      const value = (whole?.value ?? 0) + Number(f[1]) / d;
      if (!Number.isFinite(value)) throw new Error(`unitExpr: '${f[0].trim()}' is past the range of a number, in '${text}'`);
      tokens.push({ kind: 'value', value, unit: onto });
      continue;
    }
    TOKEN.lastIndex = at;
    const m = TOKEN.exec(text);
    if (!m) throw new Error(`unitExpr: cannot read '${text.slice(at).trim()}' in '${text}'`);
    at = TOKEN.lastIndex;
    if (m[1] === undefined) {
      const op = m[3]!;
      tokens.push({ kind: 'op', op: Object.hasOwn(OPS, op) ? OPS[op]! : op });
      continue;
    }
    const literal = readLiteral(m, at, names);
    const { unit } = literal;
    const value = Number(literal.number.replace(MINUS_SIGN, '-'));
    if (!Number.isFinite(value)) throw new Error(`unitExpr: '${literal.number}' is past the range of a number, in '${text}'`);
    if (unit?.startsWith(',') && /\d/.test(text[literal.end - unit.length + 1] ?? '')) {
      throw new Error(`unitExpr: '${text}' has a comma between digits; write a decimal point as '.', with no thousands separator`);
    }
    at = literal.end;
    tokens.push(unit === undefined ? { kind: 'value', value } : { kind: 'value', value, unit });
  }
  return tokens;
}

/**
 * Parse arithmetic over unit-tagged numbers: `+ - * /` (also `− × ÷`),
 * parentheses, and adjacent terms read as one compound value (`5ft 3in`),
 * with a leading sign carried across all of them; every term of one carries a
 * unit. A fraction of whole numbers written straight onto its unit is one
 * measure, `3/4in` is 0.75in, and a whole number before it makes a mixed
 * number, `5 1/2in`; with spaces, `3 / 4in` divides. A comma between digits
 * (`1,5cm`) throws: the decimal point is `.`. Throws on text it cannot read,
 * and on a literal past the range of a number. Unit names are not checked here — resolving does that — but a
 * `unitSystem` given lets a term's unit be any name it carries, one holding a
 * `/` or a digit included: `5km/h`, `3m2`. A carried name at a unit boundary takes precedence over
 * the default number and unit split. For example, `51/s` is five in `1/s` when the system carries it.
 */
export function parseUnitExpr(text: string, unitSystem?: UnitSystem): UnitExpr {
  const all = unitSystem ? Object.keys(withSpellings(unitSystem.units)) : undefined;
  const tokens = tokenize(text, all ? { unusual: unusualNames(all), all: new Set(all) } : NO_NAMES);
  let i = 0;
  const isOp = (op: string): boolean => {
    const t = tokens[i];
    return t !== undefined && t.kind === 'op' && t.op === op;
  };
  const fail = (): never => {
    throw new Error(`unitExpr: '${text}' is not a complete expression`);
  };
  // Each parenthesis and sign is a level of the parser's recursion and of the resolver's after it.
  let depth = 0;
  const deeper = <T>(read: () => T): T => {
    if (++depth > MAX_DEPTH) throw new Error(`unitExpr: '${text.slice(0, 40)}…' nests more than ${MAX_DEPTH} levels deep`);
    try {
      return read();
    } finally {
      depth--;
    }
  };

  const sum = (): UnitExpr => {
    let left = product();
    while (isOp('+') || isOp('-')) {
      const op = isOp('+') ? 'add' : 'sub';
      i++;
      left = { op, left, right: product() };
    }
    return left;
  };
  const product = (): UnitExpr => {
    let left = unary();
    while (isOp('*') || isOp('/')) {
      const op = isOp('*') ? 'mul' : 'div';
      i++;
      left = { op, left, right: unary() };
    }
    return left;
  };
  const unary = (): UnitExpr => {
    const minus = isOp('-');
    if (!minus && !isOp('+')) return primary();
    i++;
    const signsLiteral = tokens[i]?.kind === 'value';
    const of = deeper(unary);
    if (signsLiteral && of.op === 'value') return minus ? { ...of, value: -of.value } : of;
    return minus ? { op: 'neg', of } : { op: 'mul', left: { op: 'value', value: 1 }, right: of };
  };
  const primary = (): UnitExpr => {
    if (isOp('(')) {
      i++;
      const inner = deeper(sum);
      if (!isOp(')')) fail();
      i++;
      return inner;
    }
    const first = tokens[i];
    let left = literal();
    // A compound value is a run of measures: `5ft 3in`, never `5ft 3` or `2 3`.
    while (tokens[i]?.kind === 'value') {
      if (!hasUnit(first) || !hasUnit(tokens[i])) fail();
      left = { op: 'add', left, right: literal() };
    }
    return left;
  };
  const literal = (): UnitExpr => {
    const t = tokens[i];
    if (t === undefined || t.kind !== 'value') return fail();
    i++;
    return t.unit === undefined
      ? { op: 'value', value: t.value }
      : { op: 'value', value: t.value, unit: t.unit };
  };

  const expr = sum();
  if (i !== tokens.length) fail();
  return expr;
}

interface Resolved {
  n: number;
  /** A measure, in base units — as against a bare scalar. */
  measure: boolean;
  /** From a unit that puts zero somewhere else, so it is a point and not an amount. */
  offset: boolean;
}

function resolveNode(expr: UnitExpr, ctx: UnitExprContext, depth = 0): Resolved {
  if (expr.op === 'value') return inRange(resolveValue(expr.value, expr.unit, ctx));
  // A stored expression never passed through the parser's limit, so the resolver holds it to the same one.
  if (depth > MAX_DEPTH) throw new Error(`unitExpr: the expression nests more than ${MAX_DEPTH} levels deep`);
  if (expr.op === 'neg') {
    const of = amountOf(resolveNode(expr.of, ctx, depth + 1));
    return { ...of, n: -of.n };
  }
  // A run of terms is a left spine as long as the run, so it is walked in a loop; only the right side recurses.
  const spine: BinaryExpr[] = [];
  const seen = new Set<UnitExpr>();
  let at: UnitExpr = expr;
  while (at.op !== 'value' && at.op !== 'neg') {
    if (seen.has(at)) throw new Error('unitExpr: the expression contains itself');
    seen.add(at);
    spine.push(at);
    at = at.left;
  }
  let l = amountOf(resolveNode(at, ctx, depth + 1));
  for (let k = spine.length - 1; k >= 0; k--) {
    const { op, right } = spine[k]!;
    l = inRange(combine(op, l, amountOf(resolveNode(right, ctx, depth + levelsTo(op, right)))));
  }
  return l;
}

/** The levels the parser counts from a node to its right side: none for a product in a sum, which needs no
 *  parenthesis, and one for anything else, which a parenthesis or a sign put there. So a parsed expression
 *  resolves at any depth the parser takes. */
function levelsTo(op: BinaryExpr['op'], right: UnitExpr): number {
  return (op === 'add' || op === 'sub') && (right.op === 'mul' || right.op === 'div') ? 0 : 1;
}

/** `r`, held to the range of a number at every step: a later division would hide an overflow, `1e308 / (1e308 * 10)`. */
function inRange(r: Resolved): Resolved {
  if (!Number.isFinite(r.n)) throw new Error('unitExpr: the result is past the range of a number');
  return r;
}

function combine(op: BinaryExpr['op'], l: Resolved, r: Resolved): Resolved {
  switch (op) {
    case 'add':
      return { n: addDecimals(l.n, r.n), measure: l.measure || r.measure, offset: false };
    case 'sub':
      return { n: addDecimals(l.n, -r.n), measure: l.measure || r.measure, offset: false };
    case 'mul':
      if (l.measure && r.measure) throw new Error('unitExpr: cannot multiply two measures');
      return { n: l.n * r.n, measure: l.measure || r.measure, offset: false };
    case 'div':
      if (r.measure && !l.measure) throw new Error('unitExpr: cannot divide by a measure');
      if (r.n === 0) throw new Error('unitExpr: cannot divide by zero');
      return { n: l.n / r.n, measure: l.measure && !r.measure, offset: false };
  }
}

function amountOf(r: Resolved): Resolved {
  if (r.offset) {
    throw new Error('unitExpr: a unit with an offset names a point, and has no place in arithmetic');
  }
  return r;
}

function resolveValue(value: number, unit: Unit | undefined, ctx: UnitExprContext): Resolved {
  if (unit === undefined) return { n: value, measure: false, offset: false };
  const units = ctx.unitSystem ? withSpellings(ctx.unitSystem.units) : undefined;
  if (unit === '%' && units?.['%'] === undefined) {
    if (ctx.percentOf === undefined) {
      throw new Error(`unitExpr: ${value}% needs a percentOf to resolve against`);
    }
    // Multiplied first, as 7 / 100 is already inexact: 7% of 100 is 7, not 7.000000000000001.
    const product = (value * ctx.percentOf) / 100;
    return { n: Number.isFinite(product) ? product : (value / 100) * ctx.percentOf, measure: true, offset: false };
  }
  if (!ctx.unitSystem) throw new Error(`unitExpr: ${value}${unit} requires a UnitSystem`);
  let scale: ReturnType<typeof unitScale>;
  try {
    scale = unitScale(ctx.unitSystem, unit);
  } catch (e) {
    throw new Error(`unitExpr: ${e instanceof Error ? e.message : String(e)}`);
  }
  return { n: convertUnitValue(value, scale, entryScale(1)), measure: true, offset: scale.offset !== 0 };
}

/**
 * An expression's value in base units. A bare number beside `+` or `-` is
 * read as base units, as it is everywhere a `UnitValue` goes, and beside `*`
 * or `/` as a scalar. A measure over a measure is a scalar; a product of two
 * measures, or a scalar over a measure, throws, as do a division by zero and
 * a result, or any step toward it, past the range of a number.
 */
export function resolveUnitExpr(expr: UnitExpr | string, ctx: UnitExprContext = {}): number {
  return resolveNode(typeof expr === 'string' ? parseUnitExpr(expr, ctx.unitSystem) : expr, ctx).n;
}
