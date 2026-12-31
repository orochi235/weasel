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

type Operator = { kind: 'unary' | 'binary'; op: string };

type Instruction =
  | { kind: 'literal'; value: bigint; unsigned: boolean; radix: boolean }
  | { kind: 'unknown' }
  | Operator;

const PRECEDENCE = new Map<string, number>([
  ['||', 1], ['&&', 2], ['|', 3], ['^', 4], ['&', 5], ['==', 6], ['!=', 6],
  ['<', 7], ['<=', 7], ['>', 7], ['>=', 7], ['<<', 8], ['>>', 8], ['+', 9], ['-', 9], ['*', 10], ['/', 10], ['%', 10],
]);

function literalOf(text: string): Instruction | null {
  const literal = /^(0[xX][\da-fA-F]+|0[0-7]*|[1-9]\d*)([uU]?)$/.exec(text);
  if (!literal) return null;
  const value = BigInt(/^0[0-7]/.test(literal[1]) ? `0o${literal[1].slice(1)}` : literal[1]);
  if (value >= 1n << 32n) return null;
  return { kind: 'literal', value, unsigned: !!literal[2], radix: literal[1].length > 1 && literal[1][0] === '0' };
}

function parse(tokens: readonly Operand[]): Instruction[] | null {
  const output: Instruction[] = [];
  const operators: (Operator | '(')[] = [];
  let needsOperand = true;
  for (const { text, unknown } of tokens) {
    if (needsOperand) {
      if (!unknown && text === '(') operators.push('(');
      else if (!unknown && /^[-+!~]$/.test(text)) operators.push({ kind: 'unary', op: text });
      else {
        const operand: Instruction | null = unknown ? { kind: 'unknown' } : literalOf(text);
        if (!operand) return null;
        output.push(operand);
        needsOperand = false;
      }
      continue;
    }
    if (unknown) return null;
    if (text === ')') {
      let top = operators.pop();
      while (top && top !== '(') {
        output.push(top);
        top = operators.pop();
      }
      if (top !== '(') return null;
      continue;
    }
    const precedence = PRECEDENCE.get(text);
    if (precedence === undefined) return null;
    let top = operators.at(-1);
    while (top && top !== '(' && (top.kind === 'unary' || PRECEDENCE.get(top.op)! >= precedence)) {
      output.push(top);
      operators.pop();
      top = operators.at(-1);
    }
    operators.push({ kind: 'binary', op: text });
    needsOperand = true;
  }
  if (needsOperand) return null;
  for (let top = operators.pop(); top; top = operators.pop()) {
    if (top === '(') return null;
    output.push(top);
  }
  return output;
}

function truth(model: Model, holds: boolean): Value {
  return wrap(holds ? 1n : 0n, model, false);
}

function unary(op: string, a: Result, model: Model): Result {
  if (a === null || a === UNKNOWN) return a;
  if (op === '!') return truth(model, a.v === 0n);
  return wrap(op === '-' ? -a.v : op === '~' ? ~a.v : a.v, model, a.unsigned);
}

function run(instructions: readonly Instruction[], model: Model): Result {
  const stack: Result[] = [];
  const max = (1n << (model.bits - 1n)) - 1n;
  for (const instruction of instructions) {
    switch (instruction.kind) {
      case 'unknown':
        stack.push(UNKNOWN);
        break;
      case 'literal': {
        const { value, unsigned, radix } = instruction;
        stack.push(wrap(value, model, model.typed && (unsigned || (radix && value > max))));
        break;
      }
      case 'unary':
        stack.push(unary(instruction.op, stack.pop()!, model));
        break;
      case 'binary': {
        const right = stack.pop()!;
        stack.push(binary(instruction.op, stack.pop()!, right, model));
        break;
      }
    }
  }
  return stack[0];
}

/** A decisive left operand suppresses errors in the right operand. */
function binary(op: string, a: Result, b: Result, model: Model): Result {
  if (a === null) return null;
  if (op === '||' || op === '&&') {
    const decides = op === '||';
    if (a !== UNKNOWN && (a.v !== 0n) === decides) return truth(model, decides);
    if (b === null) return null;
    if (b !== UNKNOWN && (b.v !== 0n) === decides) return truth(model, decides);
    return a === UNKNOWN || b === UNKNOWN ? UNKNOWN : truth(model, !decides);
  }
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
  const instructions = parse(tokens);
  if (!instructions) return null;
  const values: bigint[] = [];
  for (const model of MODELS) {
    const value = run(instructions, model);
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
