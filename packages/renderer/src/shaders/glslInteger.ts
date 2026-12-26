/**
 * Integer arithmetic in GLSL preprocessor conditions. Drivers differ in it: 32-bit signed throughout, 32-bit with
 * unsigned operations where an operand is unsigned, or 64-bit as C's preprocessor. Where they would disagree the
 * answer is `null`, so a shader whose meaning depends on the driver is left as written.
 */

/** An operand of a condition: an integer literal, an operator, or a value the kit cannot know. */
export interface Operand {
  text: string;
  unknown?: boolean;
}

/** A value under one integer model. */
interface Value {
  v: bigint;
  unsigned: boolean;
}
const UNKNOWN = 'unknown';
/** A value, one the kit cannot know, or `null` for an error the driver reports. */
type Result = Value | typeof UNKNOWN | null;

/**
 * How a driver may do preprocessor arithmetic: in 32-bit signed integers throughout, in 32-bit integers where a `u`
 * literal (or a hex or octal one past the signed range) makes an operation unsigned, or in 64-bit integers so.
 */
interface Model {
  bits: bigint;
  typed: boolean;
}
const MODELS: readonly Model[] = [{ bits: 32n, typed: false }, { bits: 32n, typed: true }, { bits: 64n, typed: true }];

function wrap(v: bigint, model: Model, unsigned: boolean): Value {
  return { v: unsigned ? BigInt.asUintN(Number(model.bits), v) : BigInt.asIntN(Number(model.bits), v), unsigned };
}

type Node =
  | { kind: 'literal'; value: bigint; unsigned: boolean; radix: boolean }
  | { kind: 'unknown' }
  | { kind: 'unary'; op: string; arg: Node }
  | { kind: 'binary'; op: string; left: Node; right: Node };

const PRECEDENCE = new Map<string, number>([
  ['||', 1], ['&&', 2], ['|', 3], ['^', 4], ['&', 5], ['==', 6], ['!=', 6],
  ['<', 7], ['<=', 7], ['>', 7], ['>=', 7], ['<<', 8], ['>>', 8], ['+', 9], ['-', 9], ['*', 10], ['/', 10], ['%', 10],
]);

function parse(tokens: readonly Operand[]): Node | null {
  let i = 0;
  const primary = (): Node | null => {
    const token = tokens[i++];
    if (!token) return null;
    if (token.unknown) return { kind: 'unknown' };
    if (token.text === '(') {
      const node = expression(1);
      return node && tokens[i++]?.text === ')' && !tokens[i - 1].unknown ? node : null;
    }
    if (/^[-+!~]$/.test(token.text)) {
      const arg = primary();
      return arg && { kind: 'unary', op: token.text, arg };
    }
    const literal = /^(0[xX][\da-fA-F]+|0[0-7]*|[1-9]\d*)([uU]?)$/.exec(token.text);
    if (!literal) return null;
    const value = BigInt(/^0[0-7]/.test(literal[1]) ? `0o${literal[1].slice(1)}` : literal[1]);
    // GLSL integers are 32 bits: a literal whose bit pattern does not fit is a compile error.
    if (value >= 1n << 32n) return null;
    return { kind: 'literal', value, unsigned: !!literal[2], radix: literal[1].length > 1 && literal[1][0] === '0' };
  };
  const expression = (minimum: number): Node | null => {
    let left = primary();
    for (let p = PRECEDENCE.get(tokens[i]?.text); left && p !== undefined && p >= minimum && !tokens[i].unknown;
      p = PRECEDENCE.get(tokens[i]?.text)) {
      const op = tokens[i++].text;
      const right = expression(p + 1);
      left = right && { kind: 'binary', op, left, right };
    }
    return left;
  };
  const node = expression(1);
  return node && i === tokens.length ? node : null;
}

function truth(model: Model, holds: boolean): Value {
  return wrap(holds ? 1n : 0n, model, false);
}

function run(node: Node, model: Model): Result {
  switch (node.kind) {
    case 'unknown':
      return UNKNOWN;
    case 'literal': {
      const max = (1n << (model.bits - 1n)) - 1n;
      return wrap(node.value, model, model.typed && (node.unsigned || (node.radix && node.value > max)));
    }
    case 'unary': {
      const a = run(node.arg, model);
      if (a === null || a === UNKNOWN) return a;
      if (node.op === '!') return truth(model, a.v === 0n);
      return wrap(node.op === '-' ? -a.v : node.op === '~' ? ~a.v : a.v, model, a.unsigned);
    }
    case 'binary':
      return binary(node.op, node.left, node.right, model);
  }
}

/** `||` and `&&` decided by one known side whatever the other; any other operator unknown if either side is. */
function binary(op: string, l: Node, r: Node, model: Model): Result {
  const a = run(l, model);
  if (a === null) return null;
  if (op === '||' || op === '&&') {
    const decides = op === '||' ? 1 : 0;
    if (a !== UNKNOWN && Number(a.v !== 0n) === decides) return truth(model, !!decides);
    const b = run(r, model);
    if (b === null) return null;
    if (b !== UNKNOWN && Number(b.v !== 0n) === decides) return truth(model, !!decides);
    return a === UNKNOWN || b === UNKNOWN ? UNKNOWN : truth(model, !decides);
  }
  const b = run(r, model);
  if (b === null || a === UNKNOWN || b === UNKNOWN) return b === null ? null : UNKNOWN;
  if (op === '<<' || op === '>>') {
    if (b.v < 0n || b.v >= model.bits) return UNKNOWN;
    return wrap(op === '<<' ? a.v << b.v : a.v >> b.v, model, a.unsigned);
  }
  const unsigned = a.unsigned || b.unsigned;
  const x = wrap(a.v, model, unsigned).v;
  const y = wrap(b.v, model, unsigned).v;
  switch (op) {
    case '==': return truth(model, x === y);
    case '!=': return truth(model, x !== y);
    case '<': return truth(model, x < y);
    case '<=': return truth(model, x <= y);
    case '>': return truth(model, x > y);
    case '>=': return truth(model, x >= y);
    case '/': case '%':
      if (y === 0n) return null;
      return wrap(op === '/' ? x / y : x % y, model, unsigned);
  }
  const v = op === '+' ? x + y : op === '-' ? x - y : op === '*' ? x * y : op === '&' ? x & y : op === '|' ? x | y : x ^ y;
  return wrap(v, model, unsigned);
}

/** The expression's value under each integer model, or `null` where it is malformed or its value unknown. */
export function evaluate(tokens: readonly Operand[]): bigint[] | null {
  const node = parse(tokens);
  if (!node) return null;
  const values: bigint[] = [];
  for (const model of MODELS) {
    const value = run(node, model);
    if (value === null || value === UNKNOWN) return null;
    values.push(value.v);
  }
  return values;
}

/** The value of an integer constant expression of literals and operators, `null` unless every integer model agrees. */
export function glslInteger(words: readonly string[]): number | null {
  const values = evaluate(words.map((text) => ({ text })));
  return values && values.every((v) => v === values[0]) ? Number(values[0]) : null;
}
