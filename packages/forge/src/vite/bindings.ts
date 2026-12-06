import type { IndexEntry } from '../story/types.ts';
import { titleStandIn } from './componentOf.ts';
import type { ResolveImport } from './componentGraph.ts';
import type { Import, ModuleInfo } from './moduleInfo.ts';

/** A declared binding: the file declaring it and its name there. */
export type Key = string;
export const keyOf = (file: string, local: string): Key => `${file}#${local}`;
export const fileOfKey = (key: Key): string => key.slice(0, key.lastIndexOf('#'));

const SCRIPT = /\.[cm]?[jt]sx?$/;

/** Each importer's resolved imports, by specifier: kept between builds until the importer is invalidated. */
export type Resolutions = Map<string, Map<string, Promise<string | null>>>;

/** `local` in `mod` through `const a = b` aliases, to the top-level binding or import it stands for. */
function unaliased(mod: ModuleInfo, local: string): string {
  let name = local;
  for (let depth = 0; depth < 32; depth++) {
    const next = mod.aliases.get(name);
    if (next === undefined || next === local || !(mod.refs.has(next) || mod.imports.has(next))) break;
    name = next;
  }
  return name;
}

/** Follows imports and re-exports to the binding they name. */
export interface Bindings {
  /** The source file `spec` resolves to from `importer`, or null for anything that is not one, or is a dependency's. */
  resolveFrom(spec: string, importer: string): Promise<string | null>;
  /** The binding `imp`, an import in `importer`, is declared as. */
  importKey(importer: string, imp: Import): Promise<Key | null>;
  /** The component a story file's meta stands for. */
  componentOf(entry: IndexEntry): Promise<Key | null>;
}

/**
 * Bindings read through `info`, resolving each import with `resolve` once and keeping the answer in `resolutions`.
 */
export function createBindings(
  info: (file: string) => ModuleInfo | null,
  resolutions: Resolutions,
  resolve: ResolveImport,
): Bindings {
  const resolveFrom = (spec: string, importer: string): Promise<string | null> => {
    let byImporter = resolutions.get(importer);
    if (!byImporter) {
      byImporter = new Map();
      resolutions.set(importer, byImporter);
    }
    const held = byImporter;
    let pending = held.get(spec);
    if (!pending) {
      const made: Promise<string | null> = resolve(spec, importer).then(
        (id) => {
          const file = id?.split('?')[0];
          return file && !file.startsWith('\0') && SCRIPT.test(file) && !file.split(/[\\/]/).includes('node_modules') ? file : null;
        },
        () => {
          // A failed resolution may be transient, so it is asked again rather than kept as "not a source file".
          if (held.get(spec) === made) held.delete(spec);
          return null;
        },
      );
      pending = made;
      held.set(spec, made);
    }
    return pending;
  };

  /** The binding `name` exported from `file` is declared as, through re-exports. */
  const declaring = async (file: string, name: string, depth: number, seen: Set<Key>): Promise<Key | null> => {
    const mod = info(file);
    if (!mod || depth > 32 || seen.has(keyOf(file, name))) return null;
    seen.add(keyOf(file, name));
    const exp = mod.exports.get(name);
    if (exp?.kind === 'local') {
      const local = unaliased(mod, exp.local);
      const imp = mod.imports.get(local);
      return imp ? importKey(file, imp, depth + 1, seen) : keyOf(file, local);
    }
    if (exp?.kind === 'from') {
      if (exp.imported === '*') return null;
      const target = await resolveFrom(exp.spec, file);
      return target ? declaring(target, exp.imported, depth + 1, seen) : null;
    }
    if (name === 'default') return null;
    for (const spec of mod.stars) {
      const target = await resolveFrom(spec, file);
      const found = target ? await declaring(target, name, depth + 1, seen) : null;
      if (found) return found;
    }
    return null;
  };

  const importKey = async (importer: string, imp: Import, depth = 0, seen = new Set<Key>()): Promise<Key | null> => {
    if (imp.imported === '*') return null;
    const target = await resolveFrom(imp.spec, importer);
    return target ? declaring(target, imp.imported, depth, seen) : null;
  };

  /** The binding `local`, a top-level name in `file`, stands for: through its const aliases and imports. */
  const localKey = async (file: string, mod: ModuleInfo, local: string): Promise<Key | null> => {
    const name = unaliased(mod, local);
    const imp = mod.imports.get(name);
    if (imp) return importKey(file, imp);
    return mod.refs.has(name) ? keyOf(file, name) : null;
  };

  /**
   * `member` of the object `owner` declares: the binding its file assigns it, by `Object.assign(Root, { Panel: Body })`
   * or `Tabs.Panel = Body`; else, where the file records no such member, the top-level binding of that name in
   * `owner`'s file. Null when the file declares none.
   */
  const memberKey = async (owner: Key | null, member: string): Promise<Key | null> => {
    const file = owner && fileOfKey(owner);
    const mod = file ? info(file) : null;
    if (!owner || !file || !mod) return null;
    const assigned = mod.members.get(owner.slice(file.length + 1))?.get(member);
    return localKey(file, mod, assigned ?? member);
  };

  /** The file whose namespace `name`, exported from `file`, is: by `export * as`, or a namespace import re-exported. */
  const namespaceOf = async (file: string, name: string, depth = 0, seen = new Set<Key>()): Promise<string | null> => {
    const mod = info(file);
    if (!mod || depth > 32 || seen.has(keyOf(file, name))) return null;
    seen.add(keyOf(file, name));
    const exp = mod.exports.get(name);
    if (exp?.kind === 'from') {
      const target = await resolveFrom(exp.spec, file);
      if (!target) return null;
      return exp.imported === '*' ? target : namespaceOf(target, exp.imported, depth + 1, seen);
    }
    if (exp?.kind === 'local') {
      const imp = mod.imports.get(unaliased(mod, exp.local));
      return imp ? importedNamespace(file, imp, depth + 1, seen) : null;
    }
    if (name === 'default') return null;
    for (const spec of mod.stars) {
      const target = await resolveFrom(spec, file);
      const found = target ? await namespaceOf(target, name, depth + 1, seen) : null;
      if (found) return found;
    }
    return null;
  };

  /** The file whose namespace the import `imp` in `importer` binds, or null when it binds no namespace. */
  const importedNamespace = async (importer: string, imp: Import, depth = 0, seen = new Set<Key>()): Promise<string | null> => {
    const target = await resolveFrom(imp.spec, importer);
    if (!target) return null;
    return imp.imported === '*' ? target : namespaceOf(target, imp.imported, depth, seen);
  };

  /** The namespace `member` of the object `owner` declares is, where its file assigns or names a namespace import. */
  const memberNamespace = async (owner: Key, member: string): Promise<string | null> => {
    const file = fileOfKey(owner);
    const mod = info(file);
    if (!mod) return null;
    const imp = mod.imports.get(unaliased(mod, mod.members.get(owner.slice(file.length + 1))?.get(member) ?? member));
    return imp ? importedNamespace(file, imp) : null;
  };

  /** The binding `imp`, an import in `importer`, then each of `members` in turn, names: through namespaces and the
   *  members an owner assigns. Null where the path ends at a namespace or names nothing. */
  const pathKey = async (importer: string, imp: Import, members: readonly string[]): Promise<Key | null> => {
    let ns = await importedNamespace(importer, imp);
    let key = ns ? null : await importKey(importer, imp);
    for (const member of members) {
      const inner = ns ? await namespaceOf(ns, member) : key ? await memberNamespace(key, member) : null;
      if (inner) {
        ns = inner;
        key = null;
      } else {
        key = ns ? await declaring(ns, member, 0, new Set()) : await memberKey(key, member);
        ns = null;
      }
    }
    return ns ? null : key;
  };

  const componentOf = async (entry: IndexEntry): Promise<Key | null> => {
    const mod = info(entry.file);
    if (!mod) return null;
    for (const local of [entry.componentName, titleStandIn(entry.title)]) {
      const [root, ...members] = local?.split('.') ?? [];
      const imp = root ? mod.imports.get(unaliased(mod, root)) : undefined;
      const key = imp ? await pathKey(entry.file, imp, members) : null;
      if (key) return key;
    }
    return null;
  };

  return { resolveFrom, importKey: (importer, imp) => importKey(importer, imp), componentOf };
}
