import type { CssToken, CssTokens } from './cssTokens';

/** What a CSS numeric value measures. */
type CssType = 'number' | 'resolution' | 'angle' | 'length' | 'time' | 'frequency';

const UNITS: readonly (readonly [CssType, RegExp])[] = [
  ['resolution', /^(?:x|dppx|dpi|dpcm)$/],
  ['angle', /^(?:deg|grad|rad|turn)$/],
  ['length', /^(?:px|cm|mm|q|in|pt|pc|r?(?:em|ex|ch|cap|ic|lh)|[sld]?v(?:w|h|i|b|min|max)|cq(?:w|h|i|b|min|max))$/],
  ['time', /^m?s$/],
  ['frequency', /^k?hz$/],
];

const unitType = (unit: string): CssType | undefined => UNITS.find(([, units]) => units.test(unit))?.[0];

const CONSTANTS = new Set(['e', 'pi', 'infinity', '-infinity', 'nan']);
const ROUNDING = new Set(['nearest', 'up', 'down', 'to-zero']);

/** A math function's type from its arguments' types, or undefined for arguments it does not take. */
type Signature = (args: readonly CssType[]) => CssType | undefined;

/** The one type `args` share, where there are `least` to `most` of them. */
const alike = (args: readonly CssType[], least: number, most: number): CssType | undefined =>
  args.length >= least && args.length <= most && args.every((a) => a === args[0]) ? args[0] : undefined;

const same = (least: number, most = least): Signature => (args) => alike(args, least, most);
const numeric = (to: CssType, least = 1, most = least): Signature => (args) =>
  (alike(args, least, most) === 'number' ? to : undefined);
const trig: Signature = (args) => {
  const type = alike(args, 1, 1);
  return type === 'number' || type === 'angle' ? 'number' : undefined;
};

const FUNCTIONS = new Map<string, Signature>([
  ['calc', same(1)],
  ['abs', same(1)],
  ['min', same(1, Infinity)],
  ['max', same(1, Infinity)],
  ['hypot', same(1, Infinity)],
  ['clamp', same(3)],
  ['mod', same(2)],
  ['rem', same(2)],
  // The interval may be left out only for a plain number.
  ['round', (args) => alike(args, 2, 2) ?? numeric('number')(args)],
  ['sign', (args) => alike(args, 1, 1) && 'number'],
  ['sin', trig],
  ['cos', trig],
  ['tan', trig],
  ['asin', numeric('angle')],
  ['acos', numeric('angle')],
  ['atan', numeric('angle')],
  ['atan2', (args) => alike(args, 2, 2) && 'angle'],
  ['pow', numeric('number', 2)],
  ['sqrt', numeric('number')],
  ['exp', numeric('number')],
  ['log', numeric('number', 1, 2)],
]);

/** Reads a math function whose name is next. */
function mathFunction(t: CssTokens, name: string, signature: Signature): CssType | undefined {
  t.take('function');
  const strategy = t.peek();
  if (name === 'round' && strategy?.kind === 'ident' && ROUNDING.has(strategy.value)) {
    t.take('ident');
    if (!t.take(',')) return undefined;
  }
  const args: CssType[] = [];
  do {
    const type = sum(t);
    if (!type) return undefined;
    args.push(type);
  } while (t.take(','));
  return t.take(')') ? signature(args) : undefined;
}

function operand(t: CssTokens): CssType | undefined {
  const next = t.peek();
  switch (next?.kind) {
    case 'number':
      t.take('number');
      return 'number';
    case 'dimension':
      t.take('dimension');
      return unitType(next.value);
    case 'ident':
      return CONSTANTS.has(next.value) && t.take('ident') ? 'number' : undefined;
    case '(': {
      t.take('(');
      const type = sum(t);
      return t.take(')') ? type : undefined;
    }
    case 'function': {
      const signature = FUNCTIONS.get(next.value);
      return signature && mathFunction(t, next.value, signature);
    }
    default:
      return undefined;
  }
}

function product(t: CssTokens): CssType | undefined {
  let type = operand(t);
  while (type) {
    const divides = t.take('/');
    if (!divides && !t.take('*')) return type;
    const right = operand(t);
    if (!right) return undefined;
    if (divides && right === type) type = 'number';
    else if (!divides && type === 'number') type = right;
    else if (right !== 'number') return undefined;
  }
  return undefined;
}

const isSign = (token: CssToken | undefined): token is CssToken => token?.kind === '+' || token?.kind === '-';

function sum(t: CssTokens): CssType | undefined {
  const type = product(t);
  for (let sign = t.peek(); type && isSign(sign); sign = t.peek()) {
    t.take(sign.kind);
    // CSS wants whitespace on both sides, or `1 -2` would be a difference.
    if (!sign.spaced || !t.peek()?.spaced || product(t) !== type) return undefined;
  }
  return type;
}

/**
 * Reads a CSS value of type `want`, a literal or a math function. `absent` when the next token starts neither, with
 * nothing read; `invalid` when it starts one that CSS refuses or that is of another type.
 */
export function readCssValue(t: CssTokens, want: 'number' | 'resolution'): 'valid' | 'invalid' | 'absent' {
  const next = t.peek();
  const starts = next?.kind === 'number' || next?.kind === 'dimension' || (next?.kind === 'function' && FUNCTIONS.has(next.value));
  if (!starts) return 'absent';
  // A literal resolution cannot be negative; a calculated one is clamped.
  if (want === 'resolution' && (next.number ?? 0) < 0) return 'invalid';
  return operand(t) === want ? 'valid' : 'invalid';
}
