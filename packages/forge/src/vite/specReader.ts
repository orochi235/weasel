import { getOwn } from './ownKeys.ts';
import { expressionArms } from './expressionArms.ts';
import { isDeepStrictEqual } from 'node:util';
import type * as t from '@babel/types';
import type { StoryViewport } from '../protocol/messages.ts';
import { isLiteralValue, isPrimitiveValue, isUndefined, stringOf } from './ast.ts';
import { globalName, isFn, type Returned, returnedBy, rootOf, type Scope, wrapperNamed } from './nativeExports.ts';
import { before, literalSteps, objectCall, type Part, partsOf, reach, writtenTo } from './objectParts.ts';
import { mayBeStory } from './storyBrand.ts';
import { forgeIsolateOf, type Isolate, isolateOf, tagsOf, viewportOf } from './storySpec.ts';

/** The fields the index reads off a story, each where something sets it; `null` for one set to what nothing here can read. */
export interface StoryFields {
  name?: string | null;
  storyName?: string | null;
  /** `isolate` on the story itself, which wins over `forgeIsolate`. */
  isolate?: Isolate;
  /** `parameters.forge.isolate`. */
  forgeIsolate?: Isolate;
  viewport?: StoryViewport | null;
  tags?: string[] | null;
}

/**
 * How an expression is read. A `story` is the exported value itself: it reads what it inherits, and of the values it
 * may be, those that are no story don't count. `data` is copied into one.
 */
type As = 'story' | 'data';

const MAX_DEPTH = 16;

/** What `node` sets where it is a story, or, as `data`, a spec or a meta; undefined where nothing here can read it. */
export function fieldsOf(node: t.Node | undefined, scope: Scope, as: As = 'story', depth = 0): StoryFields | undefined {
  if (!node || depth > MAX_DEPTH) return undefined;
  const { name, node: held, at } = reach(node, scope);
  let fields: StoryFields | undefined;
  if (name === undefined) fields = held && valueFields(held, at, as, depth);
  else if (at.locals?.has(rootOf(name))) return undefined;
  else if (at.imports.has(rootOf(name))) fields = at.foreign?.value(name)?.fields;
  else if (name === 'undefined') fields = {};
  const target = name ?? held;
  return target === undefined ? fields : setBy(writtenTo(target, at), fields, as, depth);
}

/** What a story `callee` returns when called sets. */
export function calledFields(callee: t.Node | undefined, scope: Scope, as: As = 'story', depth = 0): StoryFields | undefined {
  if (depth > MAX_DEPTH) return undefined;
  const { name, node, at, method } = reach(callee, scope);
  if (name !== undefined) {
    return at.imports.has(rootOf(name)) && !at.locals?.has(rootOf(name)) ? at.foreign?.call(name)?.fields : undefined;
  }
  if (isFn(node)) return agreed(returnedBy(node, at), as, depth);
  return method?.node.kind === 'method' ? agreed(returnedBy(method.node, method.at), as, depth) : undefined;
}

function valueFields(node: t.Node, scope: Scope, as: As, depth: number): StoryFields | undefined {
  const either = (...nodes: t.Node[]) => agreed(nodes.map((each) => ({ node: each, scope })), as, depth);
  switch (node.type) {
    case 'ObjectExpression':
      return setBy(partsOf(literalSteps(node), node, scope), {}, as, depth);
    case 'CallExpression': {
      const call = objectCall(node, scope);
      if (call) return setBy(partsOf(call.steps, node, scope), fieldsOf(call.target, scope, as, depth + 1), as, depth);
      if (wrapperNamed(reach(node.callee, scope))) return fieldsOf(node.arguments[0], before(node, scope), 'data', depth + 1);
      return calledFields(node.callee, scope, as, depth + 1);
    }
    case 'NewExpression':
      return globalName(reach(node.callee, scope)) === 'Proxy' ? fieldsOf(node.arguments[0], scope, as, depth + 1) : undefined;
    case 'ConditionalExpression':
    case 'LogicalExpression':
      return either(...expressionArms(node, scope));
    default:
      return isLiteralValue(node, scope.bindings) ? {} : undefined;
  }
}

/** What an object that set `base` sets once each of `parts` is done to it; undefined where none of them can be read. */
function setBy(parts: readonly Part[], base: StoryFields | undefined, as: As, depth: number): StoryFields | undefined {
  let own = base;
  let inherited: StoryFields | undefined;
  for (const { kind, node, at, ...part } of parts) {
    if (kind === 'proto') inherited = as === 'story' ? fieldsOf(node, at, as, depth + 1) : undefined;
    else {
      const set = kind === 'spread' ? fieldsOf(node, at, 'data', depth + 1) : fieldAt('key' in part ? part.key : undefined, node, at);
      if (set) own = { ...own, ...set };
    }
  }
  return inherited ? { ...inherited, ...own } : own;
}

function fieldAt(key: string | undefined, value: t.Node, { bindings, wrappers }: Scope): StoryFields {
  switch (key) {
    case 'name':
    case 'storyName':
      return { [key]: stringOf(value, bindings) ?? null };
    case 'isolate':
      return { isolate: isolateOf(value, bindings) };
    case 'parameters':
      return { forgeIsolate: forgeIsolateOf(value, bindings, wrappers) };
    case 'viewport':
      return { viewport: viewportOf(value, bindings, wrappers) ?? null };
    case 'tags':
      return { tags: tagsOf(value, bindings) ?? null };
    default:
      return {};
  }
}

/**
 * What each of `values`, only one of which a run hands back, sets alike. A field they set differently reads as set to
 * what nothing can read, which refuses an `isolate`. An unreadable candidate disagrees with each field another candidate sets.
 */
const field = (fields: StoryFields | undefined, key: keyof StoryFields) => fields && getOwn(fields, key);

function agreed(values: readonly Returned[], as: As, depth: number): StoryFields | undefined {
  const counted = as === 'data' ? values : values.filter(({ node, scope }) => isCandidate(node, scope));
  const read = counted.map(({ node, scope }) => fieldsOf(node, scope, as, depth + 1));
  const first = read.find((fields) => fields !== undefined);
  if (!first || read.length === 1) return first;
  const differ = (key: keyof StoryFields, unset: unknown = null): boolean => {
    const known = field(read.find((fields) => field(fields, key) !== undefined), key);
    return known !== undefined && read.some((other) => !other || !isDeepStrictEqual(field(other, key) ?? unset, known ?? unset));
  };
  const computed: Isolate = read.includes(undefined) ? { computed: true, uncertain: true } : { computed: true };
  return {
    ...first,
    ...(differ('name') ? { name: null } : {}),
    ...(differ('storyName') ? { storyName: null } : {}),
    ...(differ('viewport') ? { viewport: null } : {}),
    ...(differ('tags') ? { tags: null } : {}),
    ...(differ('isolate', {}) ? { isolate: computed } : {}),
    ...(differ('forgeIsolate', {}) ? { forgeIsolate: computed } : {}),
  };
}

/** Whether the loader would take `node` for a story: in CSF, any object or function. */
const isCandidate = (node: t.Node, scope: Scope): boolean =>
  scope.csf ? !isUndefined(node, scope.bindings) && !isPrimitiveValue(node, scope.bindings) : mayBeStory(node, scope);
