import type { IndexEntry } from '../story/types.ts';
import { titleStandIn } from './componentOf.ts';
import type { ResolveImport } from './componentGraph.ts';
import { type Import, type ModuleInfo, unaliased } from './moduleInfo.ts';

/** A declared binding: the file declaring it and its name there. */
export type Key = string;
export const keyOf = (file: string, local: string): Key => `${file}#${local}`;
export const fileOfKey = (key: Key): string => key.slice(0, key.lastIndexOf('#'));

const SCRIPT = /\.[cm]?[jt]sx?$/;

/** Each importer's resolved imports, by specifier: kept between builds until the importer is invalidated. */
export type Resolutions = Map<string, Map<string, Promise<string | null>>>;

/** Follows imports and re-exports to the binding they name. */
export interface Bindings {
  /** The source file `spec` resolves to from `importer`, or null for anything that is not one, or is a dependency's. */
  resolveFrom(spec: string, importer: string): Promise<string | null>;
  /** The binding `imp`, an import in `importer`, is declared as. */
  importKey(importer: string, imp: Import): Promise<Key | null>;
  /** The component a story file's meta stands for. */
  componentOf(entry: IndexEntry): Promise<Key | null>;
}

function sourceResolver(resolutions: Resolutions, resolve: ResolveImport, visit?: (file: string) => void) {
  return (spec: string, importer: string): Promise<string | null> => {
    visit?.(importer);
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
}

function namespaceResolver(info: (file: string) => ModuleInfo | null, resolveFrom: Bindings['resolveFrom']) {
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

  return { namespaceOf, importedNamespace };
}

/**
 * Bindings read through `info`, resolving each import with `resolve` once and keeping the answer in `resolutions`.
 */
export function createBindings(
  info: (file: string) => ModuleInfo | null,
  resolutions: Resolutions,
  resolve: ResolveImport,
  visit?: (file: string) => void,
): Bindings {
  const resolveFrom = sourceResolver(resolutions, resolve, visit);
  const { namespaceOf, importedNamespace } = namespaceResolver(info, resolveFrom);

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
  const memberKey = async (owner: Key | null, member: string, strict: boolean): Promise<Key | null> => {
    const file = owner && fileOfKey(owner);
    const mod = file ? info(file) : null;
    if (!owner || !file || !mod) return null;
    const assigned = mod.members.get(owner.slice(file.length + 1))?.get(member);
    return strict && assigned === undefined ? null : localKey(file, mod, assigned ?? member);
  };

  /** The namespace `member` of the object `owner` declares is, where its file assigns or names a namespace import. */
  const memberNamespace = async (owner: Key, member: string, strict: boolean): Promise<string | null> => {
    const file = fileOfKey(owner);
    const mod = info(file);
    if (!mod) return null;
    const assigned = mod.members.get(owner.slice(file.length + 1))?.get(member);
    if (strict && assigned === undefined) return null;
    const imp = mod.imports.get(unaliased(mod, assigned ?? member));
    return imp ? importedNamespace(file, imp) : null;
  };

  /** The binding a local or imported `root`, then each of `members` in turn, names: through namespaces and the
   *  members an owner assigns. Null where the path ends at a namespace or names nothing. */
  const pathKey = async (importer: string, root: string, mod: ModuleInfo, members: readonly string[]): Promise<Key | null> => {
    const imp = mod.imports.get(root);
    let ns = imp ? await importedNamespace(importer, imp) : null;
    let key = ns ? null : await localKey(importer, mod, root);
    for (const member of members) {
      const strict = !imp && key !== null && fileOfKey(key) === importer;
      const inner = ns ? await namespaceOf(ns, member) : key ? await memberNamespace(key, member, strict) : null;
      if (inner) {
        ns = inner;
        key = null;
      } else {
        key = ns ? await declaring(ns, member, 0, new Set()) : await memberKey(key, member, strict);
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
      const key = root ? await pathKey(entry.file, unaliased(mod, root), mod, members) : null;
      if (key && fileOfKey(key) !== entry.file) return key;
    }
    return null;
  };

  return { resolveFrom, importKey: (importer, imp) => importKey(importer, imp), componentOf };
}
