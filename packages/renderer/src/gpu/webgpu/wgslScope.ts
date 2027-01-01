/** What the names and constant expressions of a WGSL module stand for. */
import { createPart } from '@weasel-js/registry';
import { parseExpression, type WgslExpression, type WgslName, type WgslSpan } from './wgslExpression';
import { WgslLexer, WgslSyntaxError } from './wgslLexer';
import type { WgslAttribute, WgslDeclaration, WgslModule } from './wgslModule';

/** A type with every alias followed. */
export interface WgslResolvedType extends WgslSpan {
  readonly name: string;
  readonly args: readonly WgslExpression[];
  /** What the module declares under `name`; unset for one of WGSL's own types. */
  readonly declared?: WgslDeclaration;
}

/** `int` is an AbstractInt, which takes the type of what it meets. */
type ValueType = 'int' | 'i32' | 'u32' | 'bool';

interface Value {
  readonly type: ValueType;
  /** 0 or 1 for a bool. */
  readonly v: bigint;
}

const MIN_INT = -(1n << 63n);
const MAX_INT = (1n << 63n) - 1n;

/** `v` as a value of `type`: wrapped to 32 bits as concrete arithmetic is, and undefined for an AbstractInt past 64. */
function valueOf(type: ValueType, v: bigint): Value | undefined {
  if (type === 'i32') return { type, v: BigInt.asIntN(32, v) };
  if (type === 'u32') return { type, v: BigInt.asUintN(32, v) };
  return v < MIN_INT || v > MAX_INT ? undefined : { type, v };
}

function bool(b: boolean): Value {
  return { type: 'bool', v: b ? 1n : 0n };
}

/** `value` where `type` is wanted and nothing converts it by name: only an AbstractInt that fits goes. */
function implicitly(value: Value | undefined, type: ValueType): Value | undefined {
  if (!value || value.type === type) return value;
  if (value.type !== 'int' || type === 'bool') return undefined;
  const fitted = valueOf(type, value.v);
  return fitted?.v === value.v ? fitted : undefined;
}

/** Both values in the type they share, or undefined where they share none. */
function agreed(a: Value, b: Value): readonly [Value, Value] | undefined {
  const type = a.type === 'int' ? b.type : a.type;
  const left = implicitly(a, type);
  const right = implicitly(b, type);
  return left && right && [left, right];
}

/** A short run of digits as a number, without the cost of a bigint: nearly every attribute's argument is one. */
function plainDigits(text: string): number | undefined {
  if (text.length > 9) return undefined;
  let n = 0;
  for (let i = 0; i < text.length; i++) {
    const digit = text.charCodeAt(i) - 48;
    if (digit < 0 || digit > 9) return undefined;
    n = n * 10 + digit;
  }
  return n;
}

function literal(text: string): Value | undefined {
  const m = /^(0[xX][0-9a-fA-F]+|\d+)([iu]?)$/.exec(text);
  return m ? implicitly({ type: 'int', v: BigInt(m[1]) }, m[2] === 'i' ? 'i32' : m[2] === 'u' ? 'u32' : 'int') : undefined;
}

function shifted(op: string, left: Value, by: Value): Value | undefined {
  if (left.type === 'bool' || by.type === 'bool' || by.type === 'i32') return undefined;
  if (by.v < 0n || by.v >= (left.type === 'int' ? 64n : 32n)) return undefined;
  return valueOf(left.type, op === '<<' ? left.v << by.v : left.v >> by.v);
}

function compared(op: string, a: bigint, b: bigint): boolean | undefined {
  switch (op) {
    case '==': return a === b;
    case '!=': return a !== b;
    case '<': return a < b;
    case '<=': return a <= b;
    case '>': return a > b;
    case '>=': return a >= b;
    default: return undefined;
  }
}

function combined(op: string, left: Value, right: Value): Value | undefined {
  if (op === '<<' || op === '>>') return shifted(op, left, right);
  const pair = agreed(left, right);
  if (!pair) return undefined;
  const [{ type, v: a }, { v: b }] = pair;
  const order = compared(op, a, b);
  if (order !== undefined) return type === 'bool' && op !== '==' && op !== '!=' ? undefined : bool(order);
  if (op === '&') return valueOf(type, a & b);
  if (op === '|') return valueOf(type, a | b);
  if (type === 'bool') return undefined;
  switch (op) {
    case '^': return valueOf(type, a ^ b);
    case '+': return valueOf(type, a + b);
    case '-': return valueOf(type, a - b);
    case '*': return valueOf(type, a * b);
    case '/': return b === 0n ? undefined : valueOf(type, a / b);
    case '%': return b === 0n ? undefined : valueOf(type, a % b);
    default: return undefined;
  }
}

/** `i32(x)`, `u32(x)`, or `bool(x)`, which reads a concrete integer's bits and refuses an AbstractInt that does not fit. */
function converted(type: ValueType, value: Value): Value | undefined {
  if (type === 'bool') return bool(value.v !== 0n);
  return value.type === 'int' ? implicitly(value, type) : valueOf(type, value.v);
}

function called(name: string, args: readonly Value[]): Value | undefined {
  const [a, b, c] = args;
  const count = args.length;
  if (name === 'i32' || name === 'u32' || name === 'bool') {
    return count === 0 ? valueOf(name, 0n) : count === 1 ? converted(name, a) : undefined;
  }
  if (name === 'select' && count === 3) return c.type === 'bool' ? agreed(a, b)?.[Number(c.v)] : undefined;
  if (args.some((v) => v.type === 'bool')) return undefined;
  if (name === 'abs' && count === 1) return valueOf(a.type, a.v < 0n ? -a.v : a.v);
  if (name === 'sign' && count === 1) return a.type === 'u32' ? undefined : valueOf(a.type, a.v < 0n ? -1n : a.v > 0n ? 1n : 0n);
  if ((name === 'min' || name === 'max') && count === 2) {
    const pair = agreed(a, b);
    return pair && pair[(pair[0].v < pair[1].v) === (name === 'min') ? 0 : 1];
  }
  if (name === 'clamp' && count === 3) {
    const atLeast = called('max', [a, b]);
    return atLeast && called('min', [atLeast, c]);
  }
  return undefined;
}

export class WgslScope {
  private readonly constants = new Map<string, Value | undefined>();

  constructor(readonly module: WgslModule) {}

  /** `span` as the source spells it. */
  text(span: WgslSpan): string {
    return this.module.source.slice(span.start, span.end);
  }

  /** The type `type` names, through every alias between. */
  resolve(type: WgslName): WgslResolvedType {
    let at = type;
    for (let i = 0; i <= this.module.declarations.length; i++) {
      const declared = this.module.byName.get(at.name);
      if (declared?.kind !== 'alias') {
        return { name: at.name, args: at.args, declared, start: at.start, end: at.end };
      }
      at = declared.type;
    }
    throw new Error(`WGSL: alias ${type.name} names itself`);
  }

  /** What `e` comes to, or undefined where it is not an integer constant expression this reads. */
  int(e: WgslExpression): number | undefined {
    const plain = e.kind === 'number' ? plainDigits(e.text) : undefined;
    if (plain !== undefined) return plain;
    const value = this.evaluate(e);
    return value && value.type !== 'bool' ? Number(value.v) : undefined;
  }

  /** The argument of the attribute `name` among `attributes`, undefined where it is not there. Throws for one that is
   *  not a constant integer of at least `least`. */
  attribute(attributes: readonly WgslAttribute[], name: string, least = 0): number | undefined {
    if (attributes.length === 0) return undefined;
    const attribute = attributes.find((a) => a.name === name);
    if (!attribute) return undefined;
    const value = attribute.args.length === 1 ? this.int(attribute.args[0]) : undefined;
    if (value === undefined || value < least) {
      throw new Error(`WGSL: cannot read ${this.text(attribute)}; give it an integer constant expression of ${least} or more`);
    }
    return value;
  }

  private evaluate(e: WgslExpression): Value | undefined {
    switch (e.kind) {
      case 'number': return literal(e.text);
      case 'part': return undefined;
      case 'name': return this.constant(e.name);
      case 'unary': {
        const value = this.evaluate(e.operand);
        if (!value) return undefined;
        if (e.op === '!') return value.type === 'bool' ? bool(value.v === 0n) : undefined;
        if (value.type === 'bool') return undefined;
        if (e.op === '~') return valueOf(value.type, ~value.v);
        return e.op === '-' && value.type !== 'u32' ? valueOf(value.type, -value.v) : undefined;
      }
      case 'binary': {
        const left = this.evaluate(e.left);
        if (!left) return undefined;
        if (e.op === '&&' || e.op === '||') {
          if (left.type !== 'bool') return undefined;
          if ((left.v === 1n) === (e.op === '||')) return left;
          const right = this.evaluate(e.right);
          return right?.type === 'bool' ? right : undefined;
        }
        const right = this.evaluate(e.right);
        return right && combined(e.op, left, right);
      }
      case 'call': {
        const callee = this.resolve(e.callee);
        if (callee.declared || callee.args.length > 0) return undefined;
        const args: Value[] = [];
        for (const arg of e.args) {
          const value = this.evaluate(arg);
          if (!value) return undefined;
          args.push(value);
        }
        return called(callee.name, args);
      }
    }
  }

  private constant(name: string): Value | undefined {
    const declared = this.module.byName.get(name);
    if (!declared) return name === 'true' ? bool(true) : name === 'false' ? bool(false) : undefined;
    if (declared.kind !== 'const') return undefined;
    if (this.constants.has(name)) return this.constants.get(name);
    // Unreadable while it is being read, so one that names itself ends there.
    this.constants.set(name, undefined);
    let value: Value | undefined;
    try {
      value = this.evaluate(parseExpression(new WgslLexer(this.module.source, declared.value)));
    } catch (e) {
      if (!(e instanceof WgslSyntaxError)) throw e;
    }
    if (declared.type && value) {
      const type = this.resolve(declared.type);
      const known = !type.declared && (type.name === 'i32' || type.name === 'u32' || type.name === 'bool');
      value = known ? implicitly(value, type.name as ValueType) : undefined;
    }
    this.constants.set(name, value);
    return value;
  }
}

export const scopeOf = createPart((module: WgslModule) => new WgslScope(module));
