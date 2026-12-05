import { MINUS_SIGN } from './number';
import { unitScale, withSpellings, type Unit, type UnitSystem } from './units';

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
const OPS: Record<string, string> = { [MINUS_SIGN]: '-', '×': '*', '÷': '/' };

/** How deeply an expression may nest parentheses and signs: far past any typed one, and short of the call stack. */
const MAX_DEPTH = 1000;

const hasUnit = (t: Token | undefined): boolean => t?.kind === 'value' && t.unit !== undefined;

/** `names` that hold a character a unit name otherwise cannot (an operator, a digit, a dot), longest first. */
function unusualNames(names: readonly string[]): string[] {
  return names.filter((n) => /[\s\d.+\-−*×/÷()]/.test(n)).sort((a, b) => b.length - a.length);
}

function tokenize(text: string, names: readonly string[]): Token[] {
  const tokens: Token[] = [];
  let at = 0;
  const end = text.trimEnd().length;
  while (at < end) {
    TOKEN.lastIndex = at;
    const m = TOKEN.exec(text);
    if (!m) throw new Error(`unitExpr: cannot read '${text.slice(at).trim()}' in '${text}'`);
    at = TOKEN.lastIndex;
    if (m[1] === undefined) {
      const op = m[3]!;
      tokens.push({ kind: 'op', op: Object.hasOwn(OPS, op) ? OPS[op]! : op });
      continue;
    }
    const value = Number(m[1].replace(MINUS_SIGN, '-'));
    if (!Number.isFinite(value)) throw new Error(`unitExpr: '${m[1]}' is past the range of a number, in '${text}'`);
    let unit = m[2];
    // A name the system carries outranks the default lexing where it reads further: `km/h`, `m2`.
    const start = at - (unit?.length ?? 0);
    const named = names.find((n) => n.length > (unit?.length ?? 0) && text.startsWith(n, start));
    if (named !== undefined) {
      unit = named;
      at = start + named.length;
    }
    tokens.push(unit === undefined ? { kind: 'value', value } : { kind: 'value', value, unit });
  }
  return tokens;
}

/**
 * Parse arithmetic over unit-tagged numbers: `+ - * /` (also `− × ÷`),
 * parentheses, and adjacent terms read as one compound value (`5ft 3in`),
 * with a leading sign carried across all of them; every term of one carries a
 * unit. Throws on text it cannot read, and on a literal past the range of a
 * number. Unit names are not checked here — resolving does that — but a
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
  if (expr.op === 'value') return resolveValue(expr.value, expr.unit, ctx);
  // A stored expression never passed through the parser's limit, so the resolver holds it to the same one.
  if (depth > MAX_DEPTH) throw new Error(`unitExpr: the expression nests more than ${MAX_DEPTH} levels deep`);
  if (expr.op === 'neg') {
    const of = amountOf(resolveNode(expr.of, ctx, depth + 1));
    return { ...of, n: -of.n };
  }
  // A run of terms is a left spine as long as the run, so it is walked in a loop; only the right side recurses.
  const spine: BinaryExpr[] = [];
  let at: UnitExpr = expr;
  while (at.op !== 'value' && at.op !== 'neg') {
    spine.push(at);
    at = at.left;
  }
  let l = amountOf(resolveNode(at, ctx, depth + 1));
  for (let k = spine.length - 1; k >= 0; k--) l = combine(spine[k]!.op, l, amountOf(resolveNode(spine[k]!.right, ctx, depth + 1)));
  return l;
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
  return { n: value * scale.factor + scale.offset, measure: true, offset: scale.offset !== 0 };
}

/**
 * An expression's value in base units. A bare number beside `+` or `-` is
 * read as base units, as it is everywhere a `UnitValue` goes, and beside `*`
 * or `/` as a scalar. A measure over a measure is a scalar; a product of two
 * measures, or a scalar over a measure, throws, as do a division by zero and
 * a result past the range of a number.
 */
export function resolveUnitExpr(expr: UnitExpr | string, ctx: UnitExprContext = {}): number {
  const n = resolveNode(typeof expr === 'string' ? parseUnitExpr(expr, ctx.unitSystem) : expr, ctx).n;
  if (!Number.isFinite(n)) throw new Error('unitExpr: the result is past the range of a number');
  return n;
}
