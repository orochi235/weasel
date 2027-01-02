import { isUnbound } from './bindingHistory.ts';
import type * as t from '@babel/types';
import type { StoryViewport } from '../protocol/messages.ts';
import { regexFilter } from '../story/exportFilter.ts';
import { type Bindings, isLiteralValue, isUndefined, objectOf, prop, stringOf, stringsOf, targetOf, valueOf as expressionOf, type Wrappers } from './ast.ts';

/**
 * What a story's or a meta's isolation is set to: a `reason`; `cleared`, which drops the one its meta sets; `computed`,
 * a value that is no string literal; or none of them, which sets nothing.
 */
export interface Isolate {
  reason?: string;
  cleared?: true;
  computed?: true;
  /** Another possible story could not be read. */
  uncertain?: true;
}

/** What `isolate: value` on a native meta or story sets. */
export function isolateOf(value: t.Node, bindings: Bindings): Isolate {
  if (isUndefined(value, bindings) || expressionOf(value, bindings)?.type === 'NullLiteral') return {};
  const reason = stringOf(value, bindings);
  return reason === undefined ? { computed: true } : { reason };
}

/**
 * What `parameters: value` sets by its `forge.isolate`. In CSF, `parameters.forge` replaced by anything but an object,
 * or `isolate` by `null`, clears the reason its meta sets, as the loader's parameter merge replaces them.
 */
const NON_PLAIN_CONSTRUCTORS = new Set([
  'Array', 'ArrayBuffer', 'Boolean', 'DataView', 'Date', 'Error', 'Map', 'Number', 'Promise',
  'RegExp', 'Set', 'String', 'WeakMap', 'WeakSet',
]);

export function forgeIsolateOf(value: t.Node, bindings: Bindings, wrappers: Wrappers): Isolate {
  const held = prop(objectOf(value, bindings, wrappers), 'forge', bindings, wrappers);
  if (held === undefined || isUndefined(held, bindings)) return {};
  const forge = objectOf(held, bindings, wrappers);
  if (!forge) {
    const value = expressionOf(held, bindings);
    const constructor = value?.type === 'NewExpression' && targetOf(value.callee, bindings).name;
    return isLiteralValue(held, bindings) || (constructor && isUnbound(bindings, constructor) && NON_PLAIN_CONSTRUCTORS.has(constructor)) ? { cleared: true } : {};
  }
  const isolate = prop(forge, 'isolate', bindings, wrappers);
  if (isolate === undefined) return {};
  return expressionOf(isolate, bindings)?.type === 'NullLiteral' ? { cleared: true } : isolateOf(isolate, bindings);
}

export class UncertainIsolation extends Error {}

/** The isolation `fields` set. It must be a string literal, because the shell reads it without importing the module. */
export function isolationIn(fields: { isolate?: Isolate; forgeIsolate?: Isolate }, exportName: string): Isolate {
  const set = fields.isolate ?? fields.forgeIsolate ?? {};
  if (set.computed) {
    const ErrorType = set.uncertain ? UncertainIsolation : Error;
    throw new ErrorType(`${exportName}: isolate must be a string literal`);
  }
  return set;
}

/** A native story's `viewport: value`, when both sides are number literals. */
export function viewportOf(value: t.Node, bindings: Bindings, wrappers: Wrappers): StoryViewport | undefined {
  const size = objectOf(value, bindings, wrappers);
  const width = expressionOf(prop(size, 'width', bindings, wrappers), bindings);
  const height = expressionOf(prop(size, 'height', bindings, wrappers), bindings);
  return width?.type === 'NumericLiteral' && height?.type === 'NumericLiteral'
    ? { width: width.value, height: height.value }
    : undefined;
}

/** The string literals of `tags: value`, an array literal. */
export function tagsOf(value: t.Node, bindings: Bindings): string[] | undefined {
  return stringsOf(expressionOf(value, bindings), bindings)?.flatMap((tag) => tag ?? []);
}

/** A story's tags as Storybook combines them: the meta's, then its own, where `!tag` at either level removes `tag`. */
export function combineTags(meta: string[] | null | undefined, own: string[] | null | undefined): string[] | undefined {
  if (!meta && !own) return undefined;
  const out = new Set<string>();
  for (const tag of [...(meta ?? []), ...(own ?? [])]) {
    if (tag.startsWith('!')) out.delete(tag.slice(1));
    else out.add(tag);
  }
  return [...out];
}

/** `includeStories`/`excludeStories` as a predicate, when written as an array of strings or a regex literal. */
export function storyFilter(obj: t.ObjectExpression | null, key: string, bindings: Bindings, wrappers: Wrappers): ((name: string) => boolean) | null {
  const value = expressionOf(prop(obj, key, bindings, wrappers), bindings);
  if (value?.type === 'RegExpLiteral') return regexFilter(value.pattern, value.flags);
  const names = stringsOf(value, bindings);
  if (names?.every((n) => n !== undefined)) {
    const set = new Set(names);
    return (name) => set.has(name);
  }
  return null;
}
