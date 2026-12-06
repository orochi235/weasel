import { dirname, isAbsolute, relative, sep } from 'node:path';
import { type Bindings, fileOfKey, type Key, keyOf } from './bindings.ts';
import type { Import, ModuleInfo } from './moduleInfo.ts';

/** The listed components, as the bindings declaring them. */
export interface ComponentKeys {
  /** Each component binding and the titles that name it. */
  byKey: ReadonlyMap<Key, readonly string[]>;
  /** The files declaring a component. */
  files: ReadonlySet<string>;
}

/**
 * The other components `key`'s own declaration reaches: directly, through its file's local helpers, or through
 * the relative imports in its own directory, short of a file declaring a component.
 */
export async function componentsReachedFrom(
  key: Key,
  components: ComponentKeys,
  info: (file: string) => ModuleInfo | null,
  bindings: Bindings,
): Promise<Set<Key>> {
  const { byKey, files: componentFiles } = components;
  const out = new Set<Key>();
  const home = fileOfKey(key);
  const homeDir = dirname(home);
  /** `file#name` for each helper binding the walk has entered, `file#*` for a file entered whole. */
  const visited = new Set<Key>();

  /** The top-level names `roots` reach in `mod`, through the file's own declarations; every one for null. */
  const localsOf = (file: string, mod: ModuleInfo, roots: readonly string[] | null): Set<string> => {
    const locals = new Set<string>();
    if (roots === null) {
      for (const name of mod.refs.keys()) locals.add(name);
      for (const name of mod.imports.keys()) locals.add(name);
      return locals;
    }
    const queue = [...roots];
    while (queue.length > 0) {
      const name = queue.pop() as string;
      if (locals.has(name)) continue;
      locals.add(name);
      const here = keyOf(file, name);
      if (here !== key && byKey.has(here)) {
        out.add(here);
        continue;
      }
      for (const ref of mod.refs.get(name) ?? []) {
        if (mod.refs.has(ref) || mod.imports.has(ref)) queue.push(ref);
      }
    }
    return locals;
  };

  /** Whether `file` is a helper the walk may enter: in the component's own directory and declaring no component. */
  const isHelper = (file: string): boolean => {
    const path = relative(homeDir, file);
    return !componentFiles.has(file) && !isAbsolute(path) && path !== '..' && !path.startsWith(`..${sep}`);
  };

  /** Walks `roots` in `file`, or every name for null, skipping what the walk has already entered. */
  const walk = async (file: string, roots: readonly string[] | null): Promise<void> => {
    const fresh = (roots ?? ['*']).filter((root) => !visited.has(keyOf(file, root)));
    if (fresh.length === 0 || visited.has(keyOf(file, '*'))) return;
    for (const root of fresh) visited.add(keyOf(file, root));
    await walkFile(file, roots && fresh);
  };

  /** Follows `imp`, an import in `file`: to a component, or into the helper binding it names. */
  const follow = async (file: string, imp: Import): Promise<void> => {
    const target = await bindings.importKey(file, imp);
    if (target && byKey.has(target)) {
      if (target !== key) out.add(target);
      return;
    }
    if (!imp.spec.startsWith('.')) return;
    if (target) {
      const at = fileOfKey(target);
      if (isHelper(at)) await walk(at, [target.slice(at.length + 1)]);
      return;
    }
    // Named nowhere the bindings can follow, such as a namespace import: every name the helper holds.
    const helper = await bindings.resolveFrom(imp.spec, file);
    if (helper && isHelper(helper)) await walk(helper, null);
  };

  async function walkFile(file: string, roots: readonly string[] | null): Promise<void> {
    const mod = info(file);
    if (!mod) return;
    const locals = localsOf(file, mod, roots);
    const read = new Set<string>();
    for (const name of roots === null ? mod.memberRefs.keys() : locals) {
      const own = keyOf(file, name);
      if (own === key || !byKey.has(own)) for (const ref of mod.memberRefs.get(name) ?? []) read.add(ref);
    }
    for (const name of locals) {
      const imp = mod.imports.get(name);
      if (!imp) continue;
      // A namespace import is followed to each member read off it, or walked whole when none is.
      const picked = imp.imported === '*' ? [...read].filter((ref) => ref.startsWith(`${name}.`)) : [];
      for (const ref of picked) await follow(file, { spec: imp.spec, imported: ref.slice(name.length + 1) });
      if (picked.length === 0) await follow(file, imp);
    }
    if (roots !== null) return;
    for (const exp of mod.exports.values()) if (exp.kind === 'from') await follow(file, exp);
  }

  visited.add(keyOf(home, '*'));
  await walkFile(home, [key.slice(home.length + 1)]);
  return out;
}
