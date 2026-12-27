import { isDeepStrictEqual } from 'node:util';
import type * as t from '@babel/types';
import type { StoryViewport } from '../protocol/messages.ts';
import { isLiteralValue, isPrimitiveValue, isUndefined, keyOf, stringOf, uncast } from './ast.ts';
import {
  isFn,
  isGlobal,
  literalMember,
  mayBeStory,
  objectCallSources,
  reach,
  type Returned,
  returnedBy,
  rootOf,
  type Scope,
  wrapperNamed,
} from './nativeExports.ts';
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
 * How an expression is read. A `story` is the exported value itself: it takes the properties assigned to it, and of the
 * values it may be, those that are no story don't count. `data` is copied into one.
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
  const assigned = as === 'story' && target !== undefined ? at.assigned.get(target) : undefined;
  return assigned ? { ...fields, ...literalFields(assigned, at.file ?? at, depth) } : fields;
}

/** What a story `callee` returns when called sets. */
export function calledFields(callee: t.Node | undefined, scope: Scope, as: As = 'story', depth = 0): StoryFields | undefined {
  if (depth > MAX_DEPTH) return undefined;
  const { name, node, at } = reach(callee, scope);
  if (name !== undefined) {
    return at.imports.has(rootOf(name)) && !at.locals?.has(rootOf(name)) ? at.foreign?.call(name)?.fields : undefined;
  }
  if (isFn(node)) return agreed(returnedBy(node, at), as, depth);
  const own = node?.type === 'MemberExpression' ? literalMember(node, at) : undefined;
  if (own?.held.type !== 'ObjectMethod') return own && calledFields(own.held, own.at, as, depth + 1);
  return own.held.kind === 'method' ? agreed(returnedBy(own.held, own.at), as, depth) : undefined;
}

function valueFields(node: t.Node, scope: Scope, as: As, depth: number): StoryFields | undefined {
  const either = (...nodes: t.Node[]) => agreed(nodes.map((each) => ({ node: each, scope })), as, depth);
  switch (node.type) {
    case 'ObjectExpression':
      return literalFields(node.properties, scope, depth);
    case 'CallExpression': {
      const sources = objectCallSources(node, scope);
      // A call given one object hands back that object; given more, it copies the rest over the first.
      if (sources?.length === 1) return fieldsOf(sources[0], scope, as, depth + 1);
      if (sources) return copied(sources, scope, depth);
      if (wrapperNamed(reach(node.callee, scope))) return fieldsOf(node.arguments[0], scope, 'data', depth + 1);
      return calledFields(node.callee, scope, as, depth + 1);
    }
    case 'NewExpression': {
      const callee = uncast(node.callee);
      return callee?.type === 'Identifier' && callee.name === 'Proxy' && isGlobal(callee, scope)
        ? fieldsOf(node.arguments[0], scope, as, depth + 1)
        : undefined;
    }
    case 'ConditionalExpression':
      return either(node.consequent, node.alternate);
    case 'LogicalExpression':
      // `&&` hands back its left side only when it is falsy, which copies nothing.
      if (node.operator !== '&&') return either(node.left, node.right);
      return as === 'story' ? fieldsOf(node.right, scope, as, depth + 1) : either({ type: 'NullLiteral' } as t.NullLiteral, node.right);
    default:
      return isLiteralValue(node, scope.bindings) ? {} : undefined;
  }
}

/** What `sources`, each copied over those before it, set together; undefined where none can be read. */
function copied(sources: readonly t.Node[], scope: Scope, depth: number): StoryFields | undefined {
  const read = sources.flatMap((source) => fieldsOf(source, scope, 'data', depth + 1) ?? []);
  return read.length === 0 ? undefined : Object.assign({}, ...read);
}

function literalFields(properties: t.ObjectExpression['properties'], scope: Scope, depth: number): StoryFields {
  const fields: StoryFields = {};
  for (const p of properties) {
    if (p.type === 'SpreadElement') Object.assign(fields, fieldsOf(p.argument, scope, 'data', depth + 1));
    else Object.assign(fields, fieldAt(keyOf(p), p.type === 'ObjectProperty' ? p.value : p, scope));
  }
  return fields;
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
 * what nothing can read, which refuses an `isolate`. One that cannot be read at all is left out.
 */
function agreed(values: readonly Returned[], as: As, depth: number): StoryFields | undefined {
  const counted = as === 'data' ? values : values.filter(({ node, scope }) => isCandidate(node, scope));
  const read = counted.flatMap(({ node, scope }) => fieldsOf(node, scope, as, depth + 1) ?? []);
  const [first, ...rest] = read;
  if (!first || rest.length === 0) return first;
  const differ = (key: keyof StoryFields, unset: unknown = null): boolean =>
    rest.some((other) => !isDeepStrictEqual(other[key] ?? unset, first[key] ?? unset));
  return {
    ...first,
    ...(differ('name') ? { name: null } : {}),
    ...(differ('storyName') ? { storyName: null } : {}),
    ...(differ('viewport') ? { viewport: null } : {}),
    ...(differ('tags') ? { tags: null } : {}),
    ...(differ('isolate', {}) ? { isolate: { computed: true } } : {}),
    ...(differ('forgeIsolate', {}) ? { forgeIsolate: { computed: true } } : {}),
  };
}

/** Whether the loader would take `node` for a story: in CSF, any object or function. */
const isCandidate = (node: t.Node, scope: Scope): boolean =>
  scope.csf ? !isUndefined(node, scope.bindings) && !isPrimitiveValue(node, scope.bindings) : mayBeStory(node, scope);
