import { atomRecordsOf, atomsIn, linkedBundlePath, memberKey, memberOf, presetPaths, readBundles, type AtomRecord, type BundleMember } from './bundleTree';
import { childrenOf, joinPath, nodeAt, type SchemaNode, type SchemaRoot } from './schemaEdit';

const ATOM_KEY = memberKey({ kind: 'atom', id: '' });

/** What is wrong with a row of a bundle tree, shown on it and enforced nowhere. */
export interface BundleProblem {
  /** It is a bundle that includes itself, or a link that closes such a loop. */
  cycle?: boolean;
  /** It names something another bundle loaded with it names too: the sentence that says which. */
  twice?: string;
  /** It is a bundle whose id another bundle holds too, which the presets cannot load: the sentence that says where. */
  sameId?: string;
}

/** A bundle or an atom, as what it names directly and what it includes. */
interface Holder {
  id: string;
  /** Actions, tools, and atoms, by {@link memberKey}. */
  names: string[];
  /** The holders it includes, by {@link Holders} key. */
  includes: string[];
}

/**
 * Every bundle and atom of a tree, a bundle keyed by its tree path and an atom by its id, so two bundles that share an
 * id stay two; and the key an id names, the first bundle holding it, else the atom.
 */
interface Holders {
  of: Map<string, Holder>;
  byId: (id: string) => string | undefined;
}

const bundleHolder = (path: string): string => `bundle:${path}`;
const atomHolder = (id: string): string => `atom:${id}`;

/**
 * Every bundle and atom of `root`. An atom comes from the presets the tree was made from, placed or not, and the
 * bundles it includes by their preset ids are followed to the groups made from them; a link, to the bundle it reaches.
 */
function holdersOf(root: SchemaRoot): Holders {
  const of = new Map<string, Holder>();
  const bundles = readBundles(root);
  const ids = new Map<string, string>();
  for (const b of bundles) if (!ids.has(b.id)) ids.set(b.id, bundleHolder(b.path));
  const placed = [...atomsIn(root).values()].map((a): AtomRecord => ({ id: a.atom, actions: a.actions, tools: a.tools, includes: a.includes }));
  const atoms = [...atomRecordsOf(root), ...placed];
  const byId = (id: string): string | undefined => ids.get(id) ?? (atoms.some((a) => a.id === id) ? atomHolder(id) : undefined);
  const presets = presetPaths(root);
  for (const atom of atoms) {
    const key = atomHolder(atom.id);
    if (of.has(key)) continue;
    const names = [...atom.actions.map((a) => memberKey({ kind: 'action', id: a })), ...atom.tools.map((t) => memberKey({ kind: 'tool', id: t }))];
    const at = (inner: string): string[] => {
      const path = presets.get(inner);
      const found = path === undefined ? byId(inner) : bundleHolder(path);
      return found === undefined ? [] : [found];
    };
    of.set(key, { id: atom.id, names, includes: atom.includes.flatMap(at) });
  }
  for (const bundle of bundles) {
    const names: string[] = [];
    const includes: string[] = [];
    for (const leaf of Object.values(childrenOf(nodeAt(root, bundle.path)!) ?? {})) {
      const member = memberOf(root, leaf);
      if (!member) continue;
      if (member.kind !== 'bundle') names.push(memberKey(member));
      if (member.kind === 'atom') includes.push(atomHolder(member.id));
      if (member.kind === 'bundle') includes.push(bundleHolder(linkedBundlePath(root, leaf)!));
    }
    of.set(bundleHolder(bundle.path), { id: bundle.id, names, includes });
  }
  return { of, byId };
}

/** Every holder `from` reaches through its includes, itself first, each once. */
function reach(holders: ReadonlyMap<string, Holder>, from: string): string[] {
  const seen = new Set<string>();
  const visit = (key: string): void => {
    if (seen.has(key) || !holders.has(key)) return;
    seen.add(key);
    for (const inner of holders.get(key)!.includes) visit(inner);
  };
  visit(from);
  return [...seen];
}

/** What a canvas loading the bundle `id` gets: every bundle and atom it reaches, and what those name. */
export function bundleLoads(root: SchemaRoot, id: string): { holders: string[]; names: string[] } {
  const { of, byId } = holdersOf(root);
  const from = byId(id);
  const reached = from === undefined ? [] : reach(of, from);
  return { holders: [...new Set(reached.map((h) => of.get(h)!.id))], names: [...new Set(reached.flatMap((h) => of.get(h)!.names))] };
}

/** Each leaf of a bundle, by its tree path, with the holder key of the bundle it sits in, what it names, and the holder it includes. */
function leavesIn(root: SchemaRoot): Array<{ path: string; bundle: string | undefined; member: BundleMember; holder: string | undefined }> {
  const bundles = new Set(readBundles(root).map((b) => b.path));
  const out: Array<{ path: string; bundle: string | undefined; member: BundleMember; holder: string | undefined }> = [];
  const walk = (node: SchemaNode, path: string | null): void => {
    for (const [key, kid] of Object.entries(childrenOf(node) ?? {})) {
      const at = joinPath(path, key);
      const member = memberOf(root, kid);
      if (member) {
        const holder = member.kind === 'atom' ? atomHolder(member.id) : member.kind === 'bundle' ? bundleHolder(linkedBundlePath(root, kid)!) : undefined;
        out.push({ path: at, bundle: path !== null && bundles.has(path) ? bundleHolder(path) : undefined, member, holder });
      }
      walk(kid, at);
    }
  };
  walk(root, null);
  return out;
}

/**
 * The rows of a bundle tree to mark, by tree path: a bundle whose id another holds; a bundle that reaches itself
 * through what it includes, and each link or atom that does it; and a leaf naming what another bundle or atom names, where some bundle loads both.
 */
export function bundleProblems(root: SchemaRoot): Map<string, BundleProblem> {
  const holders = holdersOf(root).of;
  const out = new Map<string, BundleProblem>();
  const mark = (path: string, problem: BundleProblem) => out.set(path, { ...out.get(path), ...problem });
  const reached = new Map([...holders.keys()].map((key) => [key, reach(holders, key)]));
  const looped = (key: string): boolean => holders.get(key)!.includes.some((inner) => reached.get(inner)?.includes(key));
  const idOf = (key: string): string => holders.get(key)!.id;
  const bundles = readBundles(root);
  for (const bundle of bundles) if (looped(bundleHolder(bundle.path))) mark(bundle.path, { cycle: true });
  for (const bundle of bundles) {
    const others = bundles.filter((b) => b !== bundle && b.id === bundle.id).map((b) => b.package);
    if (others.length > 0) mark(bundle.path, { sameId: `A bundle in ${[...new Set(others)].join(' and ')} has the id ${bundle.id} too` });
  }
  const leaves = leavesIn(root);
  for (const leaf of leaves) {
    if (leaf.holder === undefined || leaf.bundle === undefined) continue;
    if (reached.get(leaf.holder)?.includes(leaf.bundle)) mark(leaf.path, { cycle: true });
  }
  // For each thing named twice, each holder that names it alongside another, with the first sentence saying so.
  const said = new Map<string, Map<string, string>>();
  for (const bundle of bundles) {
    const loaded = reached.get(bundleHolder(bundle.path))!;
    const owners = new Map<string, string[]>();
    // An atom, like a bundle, is loaded once however many bundles include it: only an action or a tool is named twice.
    for (const h of loaded) {
      for (const name of holders.get(h)!.names) if (!name.startsWith(ATOM_KEY)) owners.set(name, [...(owners.get(name) ?? []), h]);
    }
    for (const [name, by] of owners) {
      const distinct = [...new Set(by)];
      if (distinct.length < 2) continue;
      const why = `${distinct.map(idOf).join(' and ')} both name it, and ${bundle.id} loads them together`;
      const clash = said.get(name) ?? new Map<string, string>();
      for (const h of distinct) if (!clash.has(h)) clash.set(h, why);
      said.set(name, clash);
    }
  }
  for (const leaf of leaves) {
    if (leaf.bundle === undefined) continue;
    // An atom shows on its own row what it and the presets it includes name.
    const nested = leaf.member.kind === 'atom' && leaf.holder !== undefined ? reached.get(leaf.holder) ?? [] : [];
    const named = nested.flatMap((h) => holders.get(h)!.names.map((name) => [name, h] as const));
    const why = [[memberKey(leaf.member), leaf.bundle] as const, ...named].map(([name, by]) => said.get(name)?.get(by)).find((w) => w !== undefined);
    if (why !== undefined) mark(leaf.path, { twice: why });
  }
  return out;
}
