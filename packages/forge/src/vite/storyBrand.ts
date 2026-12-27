import type * as t from '@babel/types';
import { isLiteralValue } from './ast.ts';
import { globalName, isFn, type Method, returnedBy, rootOf, type Scope, wrapperNamed } from './nativeExports.ts';
import { literalSteps, objectCall, type Part, partsOf, reach, writtenTo } from './objectParts.ts';

/** Which brands a value may carry, one bit each: more than one where nothing here can tell which it does. */
type Marks = number;
const NONE = 1;
const META = 2;
const STORY = 4;
const ANY = NONE | META | STORY;

/** The brand forge's loader reads off a value, by where the value holds it: a copy carries only its `own`. */
export interface Brand {
  own: Marks;
  /** What it inherits. */
  proto: Marks;
}

export const BRANDS = {
  none: { own: NONE, proto: NONE },
  meta: { own: META, proto: NONE },
  story: { own: STORY, proto: NONE },
  unknown: { own: ANY, proto: ANY },
} as const satisfies Record<string, Brand>;

/** `below` with `above` over it, which decides wherever it is branded. */
const over = (below: Marks, above: Marks): Marks => (above & ~NONE) | (above & NONE ? below : 0);

/** The brand reading a value finds. */
const seen = ({ own, proto }: Brand): Marks => over(proto, own);

const either = (a: Brand, b: Brand): Brand => ({ own: a.own | b.own, proto: a.proto | b.proto });

/** Whether a value of `brand` may be a story; one nothing found the brand of may. */
export const isStoryBrand = (brand: Brand | undefined): boolean => brand === undefined || (seen(brand) & STORY) !== 0;

const MAX_DEPTH = 16;

/** `base` once each of `parts` is done to it in turn. */
function made(base: Brand, parts: readonly Part[], depth: number): Brand {
  let { own, proto } = base;
  for (const part of parts) {
    if (part.kind === 'spread') own = over(own, brandOf(part.node, part.at, depth + 1).own);
    if (part.kind === 'proto') proto = seen(brandOf(part.node, part.at, depth + 1));
  }
  return { own, proto };
}

/** What calling `fn` hands back. */
function returnedBrand(fn: Method | Parameters<typeof returnedBy>[0], scope: Scope, depth: number): Brand {
  const returned = returnedBy(fn, scope).map(({ node, scope: at }) => brandOf(node, at, depth + 1));
  // A body that may run off its end hands back nothing.
  const falls = fn.body.type === 'BlockStatement' && fn.body.body.at(-1)?.type !== 'ReturnStatement';
  return [...returned, ...(falls || returned.length === 0 ? [BRANDS.none] : [])].reduce(either);
}

/**
 * The brand of what calling `callee` hands back: a function by what it returns, an import by what following it found, and
 * anything else by whether it can be called.
 */
export function callBrand(callee: t.Node | undefined, scope: Scope, depth = 0): Brand {
  if (depth > MAX_DEPTH) return BRANDS.unknown;
  const { name, node, at, unsure, absent, method } = reach(callee, scope);
  if (unsure || !node) return BRANDS.unknown;
  if (absent) return BRANDS.none;
  if (method) return method.node.kind === 'method' ? returnedBrand(method.node, method.at, depth) : BRANDS.unknown;
  if (name !== undefined) {
    const wrapper = wrapperNamed({ name, at });
    if (wrapper) return BRANDS[wrapper];
    if (at.imports.has(rootOf(name)) && !at.locals?.has(rootOf(name))) return at.foreign?.call(name)?.brand ?? BRANDS.unknown;
    return globalName({ name, at })?.includes('.') ? BRANDS.none : BRANDS.unknown;
  }
  if (isFn(node)) return returnedBrand(node, at, depth);
  return isLiteralValue(node, at.bindings) ? BRANDS.none : BRANDS.unknown;
}

/** The brand of `node`, an expression no reference leads past, as it is made. */
function valueBrand(node: t.Node, scope: Scope, depth: number): Brand {
  const read = (each: t.Node) => brandOf(each, scope, depth + 1);
  switch (node.type) {
    case 'ObjectExpression':
      return made(BRANDS.none, partsOf(literalSteps(node), node, scope), depth);
    case 'CallExpression': {
      const call = objectCall(node, scope);
      if (!call) return callBrand(node.callee, scope, depth);
      return made(read(call.target), partsOf(call.steps, node, scope), depth);
    }
    case 'NewExpression': {
      // A constructor can hand back an object of its own, and no global one hands back a story but a `Proxy`, which
      // forwards every read, the brand among them, to its target.
      const constructor = globalName(reach(node.callee, scope));
      if (constructor === undefined) return BRANDS.unknown;
      return constructor === 'Proxy' && node.arguments[0] ? read(node.arguments[0]) : BRANDS.none;
    }
    case 'ConditionalExpression':
      return either(read(node.consequent), read(node.alternate));
    case 'LogicalExpression':
      // `&&` hands back its left side only when it is falsy, which nothing branded is.
      return either(node.operator === '&&' ? BRANDS.none : read(node.left), read(node.right));
    default:
      return isLiteralValue(node, scope.bindings) ? BRANDS.none : BRANDS.unknown;
  }
}

/**
 * Which of forge's brands `node` carries, which is all the loader goes by. A call has one when it calls `story` or `meta`
 * or a function that returns such a call. A value written out, made by an operator, read from a global, or built by a
 * global's constructor (`undefined`, `-1`, `new Map()`) has none, but a `Proxy` has its target's. A copy (a spread or
 * `Object.assign`, in the expression or in a later top-level statement) takes the last brand it copies, and an object
 * without one of its own reads its prototype's. What cannot be read may have any: an import nothing resolved, a member
 * something unreadable may have set, a function a call made, a chain longer than it follows. An object handed to a
 * function that is not `Object`'s is taken to come back unchanged.
 */
export function brandOf(node: t.Node | undefined, scope: Scope, depth = 0): Brand {
  if (!node || depth > MAX_DEPTH) return BRANDS.unknown;
  const { name, node: held, at, unsure, absent, method } = reach(node, scope);
  // A `let` assigned anywhere, or a name nothing here can read the value of, is bound to its declarator.
  if (unsure || !held || held.type === 'VariableDeclarator') return BRANDS.unknown;
  if (method) return method.node.kind === 'method' ? BRANDS.none : BRANDS.unknown;
  if (absent) return BRANDS.none;
  if (name === undefined) return made(valueBrand(held, at, depth), writtenTo(held, at), depth);
  if (at.locals?.has(rootOf(name))) return BRANDS.unknown;
  const base = at.imports.has(rootOf(name)) ? (at.foreign?.value(name)?.brand ?? BRANDS.unknown) : BRANDS.none;
  return made(base, writtenTo(name, at), depth);
}

/** Whether a native file's export may be what forge's `story` returned, which is all the loader takes. */
export const mayBeStory = (node: t.Node | undefined, scope: Scope): boolean => isStoryBrand(brandOf(node, scope));
