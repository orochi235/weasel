import { MINUS_SIGN } from './number';
import { convertUnitValue, entryScale, unitScale, withSpellings, type Unit, type UnitSystem } from './units';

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

/** Where `m`'s exponent starts, when a name in `names` starts there and reads at least to the exponent's end. */
function namedExponent(m: RegExpExecArray, names: readonly string[]): number | undefined {
  const e = m[1]!.search(/[eE]/);
  if (e < 0 || names.length === 0) return undefined;
  const start = m.index + m[0].indexOf(m[1]!);
  const from = start + e;
  const through = m[1]!.length - e;
  return names.some((n) => n.length >= through && m.input.startsWith(n, from)) ? from : undefined;
}

function tokenize(text: string, names: readonly string[]): Token[] {
  const tokens: Token[] = [];
  let at = 0;
  const end = text.trimEnd().length;
  /** The unit name at `start`: the default lexing's, or a longer name the system carries there. */
  const unitAt = (start: number, lexed: string | undefined): string | undefined =>
    names.find((n) => n.length > (lexed?.length ?? 0) && text.startsWith(n, start)) ?? lexed;
  /** The unit a fraction ending at `start` is written onto: a name the system carries there, else the default
   *  lexing's, never a comma or an exponent (`4/2e3`); `undefined` when there is none, so the slash divides. */
  const fractionUnit = (start: number): string | undefined => {
    UNIT.lastIndex = start;
    const lexed = UNIT.exec(text)?.[0];
    const unit = unitAt(start, lexed);
    if (unit !== lexed) return unit;
    EXPONENT.lastIndex = start;
    return lexed === undefined || lexed.startsWith(',') || EXPONENT.test(text) ? undefined : lexed;
  };
  while (at < end) {
    FRACTION.lastIndex = at;
    const f = FRACTION.exec(text);
    const onto = f ? fractionUnit(FRACTION.lastIndex) : undefined;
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
    const exponentAt = namedExponent(m, names);
    if (exponentAt !== undefined) {
      // A name the system carries outranks an exponent it spells: `1E3` in a unit named `E3`.
      const unit = unitAt(exponentAt, undefined)!;
      at = exponentAt + unit.length;
      tokens.push({ kind: 'value', value: Number(m[1].slice(0, m[1].search(/[eE]/))), unit });
      continue;
    }
    const value = Number(m[1].replace(MINUS_SIGN, '-'));
    if (!Number.isFinite(value)) throw new Error(`unitExpr: '${m[1]}' is past the range of a number, in '${text}'`);
    if (m[2]?.startsWith(',') && /\d/.test(text[at - m[2].length + 1] ?? '')) {
      throw new Error(`unitExpr: '${text}' has a comma between digits; write a decimal point as '.', with no thousands separator`);
    }
    // A name the system carries outranks the default lexing where it reads further: `km/h`, `m2`.
    const start = at - (m[2]?.length ?? 0);
    const unit = unitAt(start, m[2]);
    if (unit !== undefined) at = start + unit.length;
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
 * `/` or a digit included: `5km/h`, `3m2`.
 */
export function parseUnitExpr(text: string, unitSystem?: UnitSystem): UnitExpr {
  const tokens = tokenize(text, unitSystem ? unusualNames(Object.keys(withSpellings(unitSystem.units))) : []);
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
    if (isOp('+')) {
      i++;
      return deeper(unary);
    }
    if (!isOp('-')) return primary();
    i++;
    const of = deeper(unary);
    // Folded into the literal so an offset unit keeps its meaning: −10degC is 263.15K.
    return of.op === 'value' ? { ...of, value: -of.value } : { op: 'neg', of };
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
  for (let k = spine.length - 1; k >= 0; k--) l = inRange(combine(spine[k]!.op, l, amountOf(resolveNode(spine[k]!.right, ctx, depth + 1))));
  return l;
}

/** `r`, held to the range of a number at every step: a later division would hide an overflow, `1e308 / (1e308 * 10)`. */
function inRange(r: Resolved): Resolved {
  if (!Number.isFinite(r.n)) throw new Error('unitExpr: the result is past the range of a number');
  return r;
}

function combine(op: BinaryExpr['op'], l: Resolved, r: Resolved): Resolved {
  switch (op) {
    case 'add':
      return { n: l.n + r.n, measure: l.measure || r.measure, offset: false };
    case 'sub':
      return { n: l.n - r.n, measure: l.measure || r.measure, offset: false };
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
    return { n: (value / 100) * ctx.percentOf, measure: true, offset: false };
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
