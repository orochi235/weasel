import { bindingAt } from './bindingHistory.ts';
import type * as t from '@babel/types';
import { type Bindings, HANDS_BACK_FIRST, isLiteralValue, uncast } from './ast.ts';
import { keyName, memberOf } from './freeNames.ts';
import { fileScope, globalName, isFn, type Method, type Scope, wrapperNamed } from './nativeExports.ts';

/** One step of what an object is made by, in the order it runs: a copy over it, a new prototype, or a member set. */
export type Step =
  | { kind: 'spread'; node: t.Node }
  | { kind: 'proto'; node: t.Node }
  /** `key` is undefined for a computed one nothing here can read, which may be any. */
  | { kind: 'member'; key: string | undefined; node: t.Node };

/** A step, and the scope its expression is read in. */
export type Part = Step & { at: Scope };

/** A step a top-level statement makes on an object after the object is made, by where in the file it runs. */
export interface Write {
  step: Step;
  start: number;
  end: number;
  /** The bindings of the namespace it is written in. */
  inside?: Bindings;
}

/** What a file does to its objects after they are made, by what each object is: an import's name, or its expression. */
export interface ObjectWrites {
  /** By the file's top-level statements, in order. */
  made: Map<string | t.Node, Write[]>;
  /** By code that runs at some other time, or may not run at all: only which members it may set. */
  later: Map<t.Node, Step[]>;
  /** The `Object` calls whose steps are in `made`, each of which is then just the object it was given. */
  recorded: Set<t.Node>;
}

/** Stands for a value nothing here can read. */
export const UNREAD = { type: 'MetaProperty' } as t.MetaProperty;
const NOTHING = { type: 'NullLiteral' } as t.NullLiteral;

/** Where a reference leads, and the scope that is read in. */
export interface Reached {
  /** The name it ends at where the file binds no such name itself: an import's local, a global, or `ns.member` of one. */
  name?: string;
  /** The expression or declaration it ends at; undefined past the depth followed. */
  node: t.Node | undefined;
  at: Scope;
  /** Set where something nothing here can read may have replaced it. */
  unsure?: true;
  /** Set where it reads a member its object certainly lacks. */
  absent?: true;
  /** The method or accessor it reads. */
  method?: { node: Method; at: Scope };
}

const MAX_DEPTH = 16;

/** `scope` as `node`, written in it, runs: at the top level, before every later statement. */
export const before = (node: t.Node, scope: Scope): Scope =>
  scope.file || node.start == null ? scope : { ...scope, until: Math.min(scope.until ?? Infinity, node.start) };

/**
 * `steps`, which `node` makes in `scope`. What a copy takes is read as `node` runs, and a member or a prototype, which
 * stays the object it is, as `scope` is.
 */
export const partsOf = (steps: readonly Step[], node: t.Node, scope: Scope): Part[] =>
  steps.map((step) => ({ ...step, at: step.kind === 'spread' ? before(node, scope) : scope }));

/** `file` read inside a namespace, whose own `inside` names hide the file's. */
export function insideOf(file: Scope, inside: Bindings): Scope {
  return {
    ...file,
    bindings: new Map([...file.bindings, ...inside]),
    wrappers: new Map([...file.wrappers].filter(([name]) => !inside.has(name.split('.')[0] ?? name))),
    taken: new Map([...file.taken].filter(([name]) => !inside.has(name))),
    imports: new Set([...file.imports].filter((name) => !inside.has(name))),
  };
}

/** What the file's top-level statements do to `target`, a `Reached`'s name or node read in `scope`. */
export function writtenTo(target: string | t.Node, scope: Scope): Part[] {
  const file = fileScope(scope);
  return (file.writes.made.get(target) ?? [])
    .filter(({ end }) => end <= (file.until ?? Infinity))
    .map(({ step, start, inside }) => {
      const at = inside ? insideOf(file, inside) : file;
      return { ...step, at: step.kind === 'spread' ? { ...at, until: start } : at };
    });
}

/** The steps an object literal's properties make. */
export const literalSteps = (literal: t.ObjectExpression): Step[] =>
  literal.properties.map((p): Step => {
    if (p.type === 'SpreadElement') return { kind: 'spread', node: p.argument };
    const key = keyName(p) ?? undefined;
    if (p.type === 'ObjectMethod') return { kind: 'member', key, node: p };
    return { kind: key === '__proto__' && !p.computed && !p.shorthand ? 'proto' : 'member', key, node: p.value };
  });

/** The step `Object.defineProperty` makes with `descriptor`. */
function describedStep(key: string | undefined, descriptor: t.Node | undefined): Step {
  const literal = uncast(descriptor);
  const steps = literal?.type === 'ObjectExpression' ? literalSteps(literal) : [];
  const readable = steps.every((step) => step.kind === 'member' && step.key !== undefined);
  const value = readable ? steps.find((step) => step.kind === 'member' && step.key === 'value') : undefined;
  return { kind: 'member', key, node: value?.node ?? UNREAD };
}

/** The steps `Object.defineProperties` makes with `descriptors`. */
function describedSteps(descriptors: t.Node | undefined): Step[] {
  if (!descriptors) return [];
  const literal = uncast(descriptors);
  if (literal?.type !== 'ObjectExpression') return [describedStep(undefined, undefined)];
  return literalSteps(literal).map((step) => describedStep(step.kind === 'member' ? step.key : undefined, step.node));
}

/** An `Object` call that hands back an object: the one it was given, or for `create` a new one, and what it does to it. */
export interface ObjectCall {
  target: t.Node;
  steps: Step[];
  creates?: true;
}

const EMPTY = { type: 'ObjectExpression', properties: [] } as unknown as t.ObjectExpression;

/** `node` as an `ObjectCall`, or undefined for any other call. */
export function objectCall(node: t.CallExpression, scope: Scope, depth = 0): ObjectCall | undefined {
  const name = globalName(reach(node.callee, scope, depth + 1));
  const method = name?.startsWith('Object.') ? name.slice('Object.'.length) : undefined;
  if (method === undefined || (method !== 'create' && !HANDS_BACK_FIRST.has(method))) return undefined;
  const [first, ...rest] = node.arguments;
  if (!first || node.arguments.some((arg, i) => arg.type === 'SpreadElement' && (i === 0 || method !== 'assign'))) return { target: UNREAD, steps: [] };
  switch (method) {
    case 'assign':
      return { target: first, steps: rest.map((source) => ({ kind: 'spread', node: source.type === 'SpreadElement' ? UNREAD : source })) };
    case 'setPrototypeOf':
      return { target: first, steps: [{ kind: 'proto', node: rest[0] ?? UNREAD }] };
    case 'defineProperty': {
      const key = rest[0] && uncast(rest[0]);
      return { target: first, steps: [describedStep(key && (keyName({ key: key as t.Expression, computed: true }) ?? undefined), rest[1])] };
    }
    case 'defineProperties':
      return { target: first, steps: describedSteps(rest[0]) };
    case 'create':
      return { target: EMPTY, steps: [{ kind: 'proto', node: first }, ...describedSteps(rest[0])], creates: true };
    default:
      return { target: first, steps: [] };
  }
}

/**
 * Where `node` leads through casts, top-level `const`s, object members, and calls that hand back the object they are
 * given.
 */
export function reach(node: t.Node | undefined, scope: Scope, depth = 0): Reached {
  const bare = uncast(node);
  if (!bare || depth > MAX_DEPTH) return { node: undefined, at: scope };
  switch (bare.type) {
    case 'Identifier': {
      const file = fileScope(scope);
      const until = scope.file ? scope.until : Math.min(scope.until ?? Infinity, bare.start ?? Infinity);
      const history = scope.file && scope.bindings.get(bare.name) === file.bindings.get(bare.name) ? file.bindings : scope.bindings;
      const bound = scope.bindings.has(bare.name) ? (scope.taken.get(bare.name) ?? bindingAt(history, bare.name, until)) : undefined;
      return bound ? reach(bound, fileScope(scope), depth + 1) : { name: bare.name, node: bare, at: scope };
    }
    case 'AssignmentExpression':
      return bare.operator === '=' ? reach(bare.right, scope, depth + 1) : { node: bare, at: scope };
    case 'CallExpression': {
      const call = objectCall(bare, scope, depth);
      const same = call && !call.creates && (call.steps.length === 0 || scope.writes.recorded.has(bare));
      return same ? reach(call.target, scope, depth + 1) : { node: bare, at: scope };
    }
    case 'MemberExpression':
      return reachMember(bare, scope, depth);
    default:
      return { node: bare, at: scope };
  }
}

function reachMember(node: t.MemberExpression, scope: Scope, depth: number): Reached {
  const key = memberOf(node);
  if (key === null) return { node, at: scope };
  // The member is read as the expression runs; the object it holds, as `scope` is.
  const object = reach(node.object, before(node, scope), depth + 1);
  const since = (at: Scope): Scope => ({ ...at, until: scope.until });
  if (object.name !== undefined) {
    return object.name.includes('.') || key.includes('.') ? { node, at: scope } : { ...object, name: `${object.name}.${key}`, node, at: since(object.at) };
  }
  const { held, at: inside, sure } = memberIn(object, key, depth + 1);
  const at = since(inside);
  if (!held) return { node, at: scope, ...(sure ? { absent: true } : { unsure: true }) };
  const isMethod = held.type === 'ObjectMethod' || held.type === 'ClassMethod';
  const found: Reached = isMethod ? { node, at: scope, method: { node: held, at } } : reach(held, at, depth + 1);
  return sure ? found : { ...found, unsure: true };
}

/** What an object holds at a key: `held`, or, without it, nothing where `sure` and else what nothing here can tell. */
interface Lookup {
  held?: t.Node;
  at: Scope;
  /** Whether nothing unreadable may have set the key since. */
  sure: boolean;
}

/** What `object` holds at `key`, its last write first; `own` leaves out what it inherits. */
function memberIn(object: Reached, key: string, depth: number, own = false): Lookup {
  const { node, at } = object;
  if (object.name !== undefined) return { at, sure: globalName(object) === 'undefined' };
  if (!node || depth > MAX_DEPTH) return { at, sure: false };
  const { parts, closed } = contentsOf(node, at, key, depth);
  // A `let` assigned anywhere may hold another object.
  let sure = !object.unsure && node.type !== 'VariableDeclarator';
  let proto: Part | undefined;
  for (const part of [...parts, ...laterThan(node, at)].reverse()) {
    if (part.kind === 'proto') proto ??= part;
    else if (part.kind === 'member') {
      if (part.key === key) return { held: part.node, at: part.at, sure };
      sure &&= part.key !== undefined;
    } else {
      const copied = memberIn(reach(part.node, part.at, depth + 1), key, depth + 1, true);
      sure &&= copied.sure;
      if (copied.held) return { ...copied, sure };
    }
  }
  if (own || !proto) return { at, sure: sure && closed };
  const inherited = memberIn(reach(proto.node, proto.at, depth + 1), key, depth + 1);
  return { ...inherited, sure: sure && closed && inherited.sure };
}

const laterThan = (node: t.Node, at: Scope): Part[] => partsOf(at.writes.later.get(node) ?? [], node, fileScope(at));

/** An array's methods that hand back one of its elements. */
const ELEMENT_METHODS: ReadonlySet<string> = new Set(['at', 'find', 'findLast', 'pop', 'shift', 'reduce', 'reduceRight']);
/** A function's methods that hand back what it returns. */
const CALLING_METHODS: ReadonlySet<string> = new Set(['call', 'apply']);

/** What makes `node`'s object, and whether `key`, where none of that sets it, is certainly absent. */
function contentsOf(node: t.Node, at: Scope, key: string, depth: number): { parts: Part[]; closed: boolean } {
  const { parts, closed } = madeOf(node, at, key, depth);
  return { parts: [...parts, ...writtenTo(node, at)], closed };
}

function madeOf(node: t.Node, at: Scope, key: string, depth: number): { parts: Part[]; closed: boolean } {
  switch (node.type) {
    case 'ObjectExpression':
      return { parts: partsOf(literalSteps(node), node, at), closed: true };
    case 'CallExpression': {
      const call = objectCall(node, at, depth);
      if (!call && !wrapperNamed(reach(node.callee, at, depth + 1))) return { parts: [], closed: false };
      // `story` and `meta` hand back a copy of the spec they are given.
      if (!call) return { parts: partsOf([{ kind: 'spread', node: node.arguments[0] ?? NOTHING }], node, at), closed: true };
      const target = reach(call.target, at, depth + 1);
      const readable = target.name === undefined && target.node && target.node !== node && depth <= MAX_DEPTH;
      const given = readable ? contentsOf(target.node as t.Node, target.at, key, depth + 1) : { parts: [], closed: false };
      return { parts: [...given.parts, ...partsOf(call.steps, node, at)], closed: given.closed && !target.unsure };
    }
    case 'ClassDeclaration':
    case 'ClassExpression':
      return { parts: partsOf(staticSteps(node), node, at), closed: !node.superClass && !node.body.body.some((m) => m.type === 'StaticBlock') };
    case 'ArrayExpression':
      return { parts: [], closed: !ELEMENT_METHODS.has(key) };
    default:
      return { parts: [], closed: isFn(node) ? !CALLING_METHODS.has(key) : isLiteralValue(node, at.bindings) };
  }
}

/** The steps a class's static members make. */
const staticSteps = (node: t.Class): Step[] =>
  node.body.body.flatMap((m): Step[] => {
    if ((m.type !== 'ClassMethod' && m.type !== 'ClassProperty' && m.type !== 'ClassAccessorProperty') || !m.static) return [];
    const key = m.key.type === 'PrivateName' ? null : keyName({ key: m.key, computed: m.computed ?? false });
    return [{ kind: 'member', key: key ?? undefined, node: m.type === 'ClassMethod' ? m : (m.value ?? NOTHING) }];
  });
