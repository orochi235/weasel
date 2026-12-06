import type * as t from '@babel/types';
import type { StoryViewport } from '../protocol/messages.ts';
import { type Bindings, isLiteralValue, isUndefined, objectOf, prop, stringOf, stringsOf, valueOf as expressionOf, type Wrappers } from './ast.ts';

/**
 * The reason `obj` isolates its story: `isolate` on a native meta or story, `parameters.forge.isolate` in CSF.
 * `undefined` there sets none, and so does `null` on a native story. `null` answers that `obj` clears a reason its
 * meta sets: in CSF, `parameters.forge` replaced by anything but an object, or `isolate` by `null`, as the loader's
 * parameter merge replaces them.
 * It must be a string literal, inline or in a top-level `const`, because the shell reads it without importing the module.
 */
export function isolateOf(obj: t.ObjectExpression | null, bindings: Bindings, wrappers: Wrappers, exportName: string): string | null | undefined {
  const own = prop(obj, 'isolate', bindings, wrappers);
  if (own !== undefined) return expressionOf(own, bindings)?.type === 'NullLiteral' ? undefined : reasonOf(own, bindings, exportName);
  const parameters = objectOf(prop(obj, 'parameters', bindings, wrappers), bindings, wrappers);
  const held = prop(parameters, 'forge', bindings, wrappers);
  if (held === undefined || isUndefined(held, bindings)) return undefined;
  const forge = objectOf(held, bindings, wrappers);
  if (!forge) return isLiteralValue(held, bindings) ? null : undefined;
  const value = prop(forge, 'isolate', bindings, wrappers);
  return value === undefined ? undefined : reasonOf(value, bindings, exportName);
}

function reasonOf(value: t.Node, bindings: Bindings, exportName: string): string | null | undefined {
  if (isUndefined(value, bindings)) return undefined;
  if (expressionOf(value, bindings)?.type === 'NullLiteral') return null;
  const literal = stringOf(value, bindings);
  if (literal === undefined) throw new Error(`${exportName}: isolate must be a string literal`);
  return literal;
}

/** A native story's `viewport`, when both sides are number literals. */
export function viewportOf(obj: t.ObjectExpression | null, bindings: Bindings, wrappers: Wrappers): StoryViewport | undefined {
  const value = objectOf(prop(obj, 'viewport', bindings, wrappers), bindings, wrappers);
  const width = expressionOf(prop(value, 'width', bindings, wrappers), bindings);
  const height = expressionOf(prop(value, 'height', bindings, wrappers), bindings);
  return width?.type === 'NumericLiteral' && height?.type === 'NumericLiteral'
    ? { width: width.value, height: height.value }
    : undefined;
}

/** `obj`'s `tags`: the string literals of an array literal. */
export function tagsOf(obj: t.ObjectExpression | null, bindings: Bindings, wrappers: Wrappers): string[] | undefined {
  return stringsOf(expressionOf(prop(obj, 'tags', bindings, wrappers), bindings), bindings)?.flatMap((tag) => tag ?? []);
}

/** A story's tags as Storybook combines them: the meta's, then its own, where `!tag` at either level removes `tag`. */
export function combineTags(meta: string[] | undefined, own: string[] | undefined): string[] | undefined {
  if (meta === undefined && own === undefined) return undefined;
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
  if (value?.type === 'RegExpLiteral') {
    const re = new RegExp(value.pattern, value.flags.replace(/[gy]/g, ''));
    return (name) => re.test(name);
  }
  const names = stringsOf(value, bindings);
  if (names?.every((n) => n !== undefined)) {
    const set = new Set(names);
    return (name) => set.has(name);
  }
  return null;
}
