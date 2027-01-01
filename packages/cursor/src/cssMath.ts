import type { CssToken, CssTokens } from './cssTokens';

/** The base dimensions CSS types a value by, in the order a {@link CssType} lists their exponents. `flex` is left
 *  out: a math function refuses `fr`. A percentage resolves against nothing in a hotspot or a resolution, so it keeps
 *  its own type, which division cancels as it cancels a length. */
const BASES = ['resolution', 'angle', 'length', 'time', 'frequency', 'percent'] as const;

/** What a CSS numeric value measures: an exponent per base dimension, as typed arithmetic multiplies and divides
 *  them. All zero is a number. */
type CssType = readonly number[];

const NUMBER: CssType = BASES.map(() => 0);
const dimension = (base: (typeof BASES)[number]): CssType => BASES.map((b) => (b === base ? 1 : 0));
const RESOLUTION = dimension('resolution');
const ANGLE = dimension('angle');
const PERCENTAGE = dimension('percent');

const sameType = (a: CssType, b: CssType): boolean => a.every((e, i) => e === b[i]);

const UNITS: readonly (readonly [CssType, RegExp])[] = [
  [RESOLUTION, /^(?:x|dppx|dpi|dpcm)$/],
  [ANGLE, /^(?:deg|grad|rad|turn)$/],
  [dimension('length'), /^(?:px|cm|mm|q|in|pt|pc|r?(?:em|ex|ch|cap|ic|lh)|[sld]?v(?:w|h|i|b|min|max)|cq(?:w|h|i|b|min|max))$/],
  [dimension('time'), /^m?s$/],
  [dimension('frequency'), /^k?hz$/],
];

const unitType = (unit: string): CssType | undefined => UNITS.find(([, units]) => units.test(unit))?.[0];

const CONSTANTS = new Set(['e', 'pi', 'infinity', '-infinity', 'nan']);
const ROUNDING = new Set(['nearest', 'up', 'down', 'to-zero']);

/** A math function's type from its arguments' types, or undefined for arguments it does not take. A `clamp` bound
 *  left open as `none` is null. */
type Signature = (args: readonly (CssType | null)[]) => CssType | undefined;

/** The one type `args` share, where there are `least` to `most` of them. */
const alike = (args: readonly (CssType | null)[], least: number, most: number): CssType | undefined => {
  const [first] = args;
  return first && args.length >= least && args.length <= most && args.every((a) => a && sameType(a, first))
    ? first : undefined;
};

/** `clamp(min, value, max)`, where either bound or both may be `none`: the type the expressions share. */
const clamp: Signature = (args) => {
  if (args.length !== 3 || !args[1]) return undefined;
  const given = args.filter((a): a is CssType => a !== null);
  return alike(given, 1, 3);
};

const same = (least: number, most = least): Signature => (args) => alike(args, least, most);
const numeric = (to: CssType, least = 1, most = least): Signature => (args) => {
  const type = alike(args, least, most);
  return type && sameType(type, NUMBER) ? to : undefined;
};
const trig: Signature = (args) => {
  const type = alike(args, 1, 1);
  return type && (sameType(type, NUMBER) || sameType(type, ANGLE)) ? NUMBER : undefined;
};

const FUNCTIONS = new Map<string, Signature>([
  ['calc', same(1)],
  ['-webkit-calc', same(1)],
  ['abs', same(1)],
  ['min', same(1, Infinity)],
  ['max', same(1, Infinity)],
  ['hypot', same(1, Infinity)],
  ['clamp', clamp],
  ['mod', same(2)],
  ['rem', same(2)],
  // The interval may be left out only for a plain number.
  ['round', (args) => alike(args, 2, 2) ?? numeric(NUMBER)(args)],
  ['sign', (args) => alike(args, 1, 1) && NUMBER],
  ['sin', trig],
  ['cos', trig],
  ['tan', trig],
  ['asin', numeric(ANGLE)],
  ['acos', numeric(ANGLE)],
  ['atan', numeric(ANGLE)],
  ['atan2', (args) => alike(args, 2, 2) && ANGLE],
  ['pow', numeric(NUMBER, 2)],
  ['sqrt', numeric(NUMBER)],
  ['exp', numeric(NUMBER)],
  ['log', numeric(NUMBER, 1, 2)],
]);

function literal(t: CssTokens, next: CssToken): CssType | undefined {
  switch (next.kind) {
    case 'number':
      t.take('number');
      return NUMBER;
    case 'percentage':
      t.take('percentage');
      return PERCENTAGE;
    case 'dimension':
      t.take('dimension');
      return unitType(next.value);
    case 'ident':
      return CONSTANTS.has(next.value) && t.take('ident') ? NUMBER : undefined;
    default:
      return undefined;
  }
}

const parenthesized = same(1);

interface Frame {
  readonly signature: Signature;
  readonly clamp: boolean;
  readonly args: (CssType | null)[];
  sum?: CssType;
  product?: CssType;
  operator?: '*' | '/';
}

function openFrame(t: CssTokens, next: CssToken): Frame | undefined {
  const signature = next.kind === '(' ? parenthesized : FUNCTIONS.get(next.value);
  if (!signature) return undefined;
  t.take(next.kind);
  const strategy = t.peek();
  if (next.value === 'round' && strategy?.kind === 'ident' && ROUNDING.has(strategy.value)) {
    t.take('ident');
    if (!t.take(',')) return undefined;
  }
  return { signature, clamp: next.value === 'clamp', args: [] };
}

/** Typed products add or subtract exponents. Sums require matching types. */
function finishProduct(frame: Frame): boolean {
  if (!frame.product || (frame.sum && !sameType(frame.sum, frame.product))) return false;
  frame.sum = frame.product;
  delete frame.product;
  return true;
}

function finishArgument(frame: Frame, type: CssType | null): void {
  frame.args.push(type);
  delete frame.sum;
}

function mathType(t: CssTokens, first: CssToken): CssType | undefined {
  const root = openFrame(t, first);
  if (!root) return undefined;
  const frames = [root];
  let frame = root;
  let operand: CssType | undefined;
  while (true) {
    const next = t.peek();
    if (!next) return undefined;
    if (!operand) {
      if (next.kind === '(' || next.kind === 'function') {
        const child = openFrame(t, next);
        if (!child) return undefined;
        frames.push(child);
        frame = child;
        continue;
      }
      if (frame.clamp && !frame.sum && !frame.product && t.take('ident', 'none')) {
        finishArgument(frame, null);
      } else {
        operand = literal(t, next);
        if (!operand) return undefined;
      }
    }
    if (operand) {
      const right = operand;
      frame.product = frame.product?.map((e, i) => frame.operator === '/' ? e - right[i]! : e + right[i]!) ?? right;
      operand = undefined;
      const op = t.peek();
      if (op?.kind === '*' || op?.kind === '/') {
        frame.operator = op.kind;
        t.take(op.kind);
        continue;
      }
      if (!finishProduct(frame)) return undefined;
      if (op?.kind === '+' || op?.kind === '-') {
        t.take(op.kind);
        if (!op.spaced || !t.peek()?.spaced) return undefined;
        continue;
      }
      finishArgument(frame, frame.sum!);
    }
    if (t.take(',')) {
      if (frame.signature === parenthesized) return undefined;
      continue;
    }
    if (!t.take(')')) return undefined;
    operand = frame.signature(frame.args);
    if (!operand) return undefined;
    frames.pop();
    const parent = frames.at(-1);
    if (!parent) return operand;
    frame = parent;
  }
}

/**
 * Reads a CSS value of type `want`, a literal or a math function. `absent` when the next token starts neither, with
 * nothing read; `invalid` when it starts one that CSS refuses or that is of another type.
 */
export function readCssValue(t: CssTokens, want: 'number' | 'resolution'): 'valid' | 'invalid' | 'absent' {
  const next = t.peek();
  const starts = next?.kind === 'number' || next?.kind === 'dimension' || next?.kind === 'percentage'
    || (next?.kind === 'function' && FUNCTIONS.has(next.value));
  if (!starts) return 'absent';
  // A literal resolution cannot be negative; a calculated one is clamped.
  if (want === 'resolution' && (next.number ?? 0) < 0) return 'invalid';
  const type = next.kind === 'function' ? mathType(t, next) : literal(t, next);
  return type && sameType(type, want === 'number' ? NUMBER : RESOLUTION) ? 'valid' : 'invalid';
}
