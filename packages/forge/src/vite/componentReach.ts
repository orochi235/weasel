import { dirname, isAbsolute, relative, sep } from 'node:path';
import { type Bindings, fileOfKey, type Key, keyOf } from './bindings.ts';
import type { Path } from './freeNames.ts';
import { importBehind, type ModuleInfo } from './moduleInfo.ts';

/** The listed components, as the bindings declaring them. */
export interface ComponentKeys {
  /** Each component binding and the titles that name it. */
  byKey: ReadonlyMap<Key, readonly string[]>;
  /** The files declaring a component. */
  files: ReadonlySet<string>;
}

/**
 * The other components `key`'s own declaration reaches: directly, through its file's local helpers, or through
 * the relative imports in its own directory, short of a file declaring a component. A namespace used whole reaches
 * every component it exports.
 */
export async function componentsReachedFrom(
  key: Key,
  components: ComponentKeys,
  info: (file: string) => ModuleInfo | null,
  bindings: Bindings,
): Promise<Set<Key>> {
  const { byKey, files: componentFiles } = components;
  const out = new Set<Key>();
  const homeDir = dirname(fileOfKey(key));
  /** Each binding the walk has entered, `file#*` for a file entered whole and `file#export *` for its exports alone. */
  const visited = new Set<Key>();
  const first = (at: Key): boolean => {
    const seen = visited.has(at);
    visited.add(at);
    return !seen;
  };

  /** Whether `file` is a helper the walk may enter: in the component's own directory and declaring no component. */
  const isHelper = (file: string): boolean => {
    const path = relative(homeDir, file);
    return !componentFiles.has(file) && !isAbsolute(path) && path !== '..' && !path.startsWith(`..${sep}`);
  };

  /** Walks what the declaration of `at` uses. */
  const enter = async (at: Key): Promise<void> => {
    if (!first(at)) return;
    const file = fileOfKey(at);
    const mod = info(file);
    if (mod) for (const path of mod.uses.get(at.slice(file.length + 1))?.values() ?? []) await follow(file, mod, path);
  };

  /** Follows `path`, a use in `file`, to each binding it reads on the way: a component's base, then its member. */
  const follow = async (file: string, mod: ModuleInfo, path: Path): Promise<void> => {
    const imp = importBehind(mod, path[0]);
    const enters = (target: string): boolean => target === file || ((!imp || imp.spec.startsWith('.')) && isHelper(target));
    const places = await bindings.placesOf(file, path);
    for (const [i, place] of places.entries()) {
      if ('key' in place) await reach(place.key, enters);
      else if (i === path.length - 1) await walkWhole(place.namespace, enters);
    }
    if (places.length > 0 || !imp) return;
    // An import the bindings cannot follow, such as one from a CommonJS helper: every name the helper holds.
    const helper = await bindings.resolveFrom(imp.spec, file);
    if (helper && enters(helper)) await walkWhole(helper, enters);
  };

  const reach = async (at: Key, enters: (file: string) => boolean): Promise<void> => {
    if (at !== key && byKey.has(at)) out.add(at);
    else if (enters(fileOfKey(at))) await enter(at);
  };

  /** Walks every name `file` holds or exports, `export *` included; only its exports where the walk may not enter it. */
  const walkWhole = async (file: string, enters: (file: string) => boolean): Promise<void> => {
    const entered = enters(file);
    const mod = first(keyOf(file, entered ? '*' : 'export *')) ? info(file) : null;
    if (!mod) return;
    if (entered) for (const name of [...mod.refs.keys(), ...mod.imports.keys()]) await follow(file, mod, [name]);
    for (const name of mod.exports.keys()) {
      const place = await bindings.exported(file, name);
      if (place && 'key' in place) await reach(place.key, enters);
      else if (place) await walkWhole(place.namespace, enters);
    }
    for (const spec of mod.stars) {
      const target = await bindings.resolveFrom(spec, file);
      if (target) await walkWhole(target, enters);
    }
  };

  await enter(key);
  return out;
}
