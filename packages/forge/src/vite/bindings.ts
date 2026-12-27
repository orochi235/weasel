import type { IndexEntry } from '../story/types.ts';
import { titleStandIn } from './componentOf.ts';
import type { ResolveImport } from './componentGraph.ts';
import type { Path } from './freeNames.ts';
import { type Import, type ModuleInfo, unaliased } from './moduleInfo.ts';
import type { OnRead } from './outsideWatch.ts';
import { importBases } from './trace.ts';

/** A declared binding: the file declaring it and its name there. */
export type Key = string;
export const keyOf = (file: string, local: string): Key => `${file}#${local}`;
export const fileOfKey = (key: Key): string => key.slice(0, key.lastIndexOf('#'));

const SCRIPT = /\.[cm]?[jt]sx?$/;

/** Each importer's resolved imports, by specifier: kept between builds until the importer is invalidated. */
export type Resolutions = Map<string, Map<string, Promise<string | null>>>;

/** What a name stands for: a declared binding, or the namespace of a file. */
export type Place = { key: Key } | { namespace: string };

/** Follows imports and re-exports to the binding they name. */
export interface Bindings {
  /** The source file `spec` resolves to from `importer`, or null for anything that is not one, or is a dependency's. */
  resolveFrom(spec: string, importer: string): Promise<string | null>;
  /** The binding `imp`, an import in `importer`, is declared as. */
  importKey(importer: string, imp: Import): Promise<Key | null>;
  /**
   * What the top-level name `path` starts with in `file` stands for, then what each member read off it does, through
   * aliases, imports, namespaces, and the members an owner is assigned. Ends before the first that names nothing.
   */
  placesOf(file: string, path: Path): Promise<Place[]>;
  /** What `name`, exported from `file`, stands for. */
  exported(file: string, name: string): Promise<Place | null>;
  /** The component a story file's meta stands for. */
  componentOf(entry: IndexEntry): Promise<Key | null>;
}

function sourceResolver(resolutions: Resolutions, resolve: ResolveImport, onRead?: OnRead) {
  return (spec: string, importer: string): Promise<string | null> => {
    onRead?.([importer], []);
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
          onRead?.([], importBases(spec, importer, file));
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

/** How far one lookup has followed names, and the names it has been through, so a cycle ends. */
interface Trail {
  depth: number;
  seen: Set<string>;
}

/**
 * Bindings read through `info`, resolving each import with `resolve` once and keeping the answer in `resolutions`.
 * `onRead` hears each file whose imports are resolved, and the paths each is resolved from.
 */
export function createBindings(
  info: (file: string) => ModuleInfo | null,
  resolutions: Resolutions,
  resolve: ResolveImport,
  onRead?: OnRead,
): Bindings {
  const resolveFrom = sourceResolver(resolutions, resolve, onRead);

  /** The trail past `at`, or null where the lookup has been there or gone too deep. */
  const further = ({ depth, seen }: Trail, at: string): Trail | null => {
    if (depth > 32 || seen.has(at)) return null;
    seen.add(at);
    return { depth: depth + 1, seen };
  };
  const start = (): Trail => ({ depth: 0, seen: new Set() });

  const exported = async (file: string, name: string, trail = start()): Promise<Place | null> => {
    const mod = info(file);
    const next = mod && further(trail, `export ${keyOf(file, name)}`);
    if (!next) return null;
    const exp = mod.exports.get(name);
    if (exp?.kind === 'local') return localPlace(file, mod, exp.local, next);
    if (exp?.kind === 'from') return imported(file, exp, next);
    if (name === 'default') return null;
    for (const spec of mod.stars) {
      const target = await resolveFrom(spec, file);
      const found = target ? await exported(target, name, next) : null;
      if (found) return found;
    }
    return null;
  };

  const imported = async (importer: string, imp: Import, trail = start()): Promise<Place | null> => {
    const target = await resolveFrom(imp.spec, importer);
    if (!target) return null;
    return imp.imported === '*' ? { namespace: target } : exported(target, imp.imported, trail);
  };

  /**
   * What `local`, a top-level name in `file`, stands for through its const aliases, the members they pick and its
   * imports. A const picking a member nothing declares, such as `theme.color`, is a binding of its own.
   */
  const localPlace = async (file: string, mod: ModuleInfo, local: string, trail = start()): Promise<Place | null> => {
    const name = unaliased(mod, local);
    const imp = mod.imports.get(name);
    if (imp) return imported(file, imp, trail);
    if (!mod.refs.has(name)) return null;
    const pick = mod.picks.get(name);
    const next = pick && further(trail, keyOf(file, name));
    if (next) {
      const places = await placesOf(file, pick, next);
      const picked = places.length === pick.length ? places.at(-1) : undefined;
      if (picked) return picked;
    }
    return { key: keyOf(file, name) };
  };

  /**
   * `member` of `owner`: an export of a namespace; else the binding the owner's file assigns it, by
   * `Object.assign(Root, { Panel: Body })` or `Tabs.Panel = Body`; else, unless `strict`, that file's top-level binding
   * of the member's name. A member the file last sets to what is no name of its own, an inline component, stands for nothing.
   */
  const memberOf = async (owner: Place, member: string, strict: boolean, trail: Trail): Promise<Place | null> => {
    if ('namespace' in owner) return exported(owner.namespace, member, trail);
    const file = fileOfKey(owner.key);
    const mod = info(file);
    const assigned = mod?.members.get(owner.key.slice(file.length + 1))?.get(member);
    return !mod || assigned === null || (strict && assigned === undefined) ? null : localPlace(file, mod, assigned ?? member, trail);
  };

  const placesOf = async (file: string, [root, ...members]: Path, trail = start()): Promise<Place[]> => {
    const mod = info(file);
    if (!mod) return [];
    const imports = mod.imports.has(unaliased(mod, root));
    // Each member is looked up past what led here, not past the lookups beside it, which may share its names.
    const { depth } = trail;
    const before = [...trail.seen];
    let place = await localPlace(file, mod, root, trail);
    const places: Place[] = [];
    for (const member of members) {
      if (!place) break;
      places.push(place);
      // A file that declares the owner itself says all its members; its other bindings are not among them.
      const strict = !imports && 'key' in place && fileOfKey(place.key) === file;
      place = await memberOf(place, member, strict, { depth, seen: new Set(before) });
    }
    return place ? [...places, place] : places;
  };

  const keyIn = (place: Place | null | undefined): Key | null => (place && 'key' in place ? place.key : null);

  const componentOf = async (entry: IndexEntry): Promise<Key | null> => {
    for (const local of [entry.componentName, titleStandIn(entry.title)]) {
      const [root, ...members] = local?.split('.') ?? [];
      const places = root ? await placesOf(entry.file, [root, ...members]) : [];
      const key = keyIn(places[members.length]);
      if (key && fileOfKey(key) !== entry.file) return key;
    }
    return null;
  };

  return {
    resolveFrom,
    importKey: async (importer, imp) => keyIn(await imported(importer, imp)),
    placesOf: (file, path) => placesOf(file, path),
    exported: (file, name) => exported(file, name),
    componentOf,
  };
}
