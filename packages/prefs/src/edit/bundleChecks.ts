import { atomRecordsOf, atomsIn, editedIds, memberKey, memberOf, readBundles, type AtomRecord, type BundleMember } from './bundleTree';
import { childrenOf, joinPath, type SchemaNode, type SchemaRoot } from './schemaEdit';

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
  includes: string[];
}

/**
 * Every bundle and atom of `root`. An atom comes from the presets the tree was made from, placed or not, and the
 * bundles it includes by their preset ids are followed to the ids they have now.
 */
function holdersOf(root: SchemaRoot): Map<string, Holder> {
  const out = new Map<string, Holder>();
  const now = editedIds(root);
  const placed = [...atomsIn(root).values()].map((a): AtomRecord => ({ id: a.atom, actions: a.actions, tools: a.tools, includes: a.includes }));
  for (const atom of [...atomRecordsOf(root), ...placed]) {
    const id = atom.id;
    if (out.has(id)) continue;
    const names = [...atom.actions.map((a) => memberKey({ kind: 'action', id: a })), ...atom.tools.map((t) => memberKey({ kind: 'tool', id: t }))];
    out.set(id, { id, names, includes: atom.includes.map((inner) => now.get(inner) ?? inner) });
  }
  for (const bundle of readBundles(root)) {
    const named = (m: BundleMember) => m.kind !== 'bundle';
    out.set(bundle.id, {
      id: bundle.id,
      names: bundle.members.filter(named).map(memberKey),
      includes: bundle.members.filter((m) => m.kind === 'bundle' || m.kind === 'atom').map((m) => m.id),
    });
  }
  return out;
}

/** Every holder `from` reaches through its includes, itself first, each once. */
function reach(holders: ReadonlyMap<string, Holder>, from: string): string[] {
  const seen = new Set<string>();
  const visit = (id: string): void => {
    if (seen.has(id) || !holders.has(id)) return;
    seen.add(id);
    for (const inner of holders.get(id)!.includes) visit(inner);
  };
  visit(from);
  return [...seen];
}

/** What a canvas loading the bundle `id` gets: every bundle and atom it reaches, and what those name. */
export function bundleLoads(root: SchemaRoot, id: string): { holders: string[]; names: string[] } {
  const holders = holdersOf(root);
  const reached = reach(holders, id);
  return { holders: reached, names: [...new Set(reached.flatMap((h) => holders.get(h)!.names))] };
}

/** Each leaf of a bundle, by its tree path, with the bundle it sits in and what it names. */
function leavesIn(root: SchemaRoot): Array<{ path: string; bundle: string | undefined; member: BundleMember }> {
  const bundles = new Map(readBundles(root).map((b) => [b.path, b.id]));
  const out: Array<{ path: string; bundle: string | undefined; member: BundleMember }> = [];
  const walk = (node: SchemaNode, path: string | null): void => {
    for (const [key, kid] of Object.entries(childrenOf(node) ?? {})) {
      const at = joinPath(path, key);
      const member = memberOf(root, kid);
      if (member) out.push({ path: at, bundle: path === null ? undefined : bundles.get(path), member });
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
  const holders = holdersOf(root);
  const out = new Map<string, BundleProblem>();
  const mark = (path: string, problem: BundleProblem) => out.set(path, { ...out.get(path), ...problem });
  const reached = new Map([...holders.keys()].map((id) => [id, reach(holders, id)]));
  const looped = (id: string): boolean => holders.get(id)!.includes.some((inner) => reached.get(inner)?.includes(id));
  const bundles = readBundles(root);
  for (const bundle of bundles) if (looped(bundle.id)) mark(bundle.path, { cycle: true });
  for (const bundle of bundles) {
    const others = bundles.filter((b) => b !== bundle && b.id === bundle.id).map((b) => b.package);
    if (others.length > 0) mark(bundle.path, { sameId: `A bundle in ${[...new Set(others)].join(' and ')} has the id ${bundle.id} too` });
  }
  const leaves = leavesIn(root);
  for (const leaf of leaves) {
    if ((leaf.member.kind !== 'bundle' && leaf.member.kind !== 'atom') || leaf.bundle === undefined) continue;
    if (reached.get(leaf.member.id)?.includes(leaf.bundle)) mark(leaf.path, { cycle: true });
  }
  // For each thing named twice, each holder that names it alongside another, with the first sentence saying so.
  const said = new Map<string, Map<string, string>>();
  for (const bundle of bundles) {
    const loaded = reached.get(bundle.id)!;
    const owners = new Map<string, string[]>();
    // An atom, like a bundle, is loaded once however many bundles include it: only an action or a tool is named twice.
    for (const h of loaded) {
      for (const name of holders.get(h)!.names) if (!name.startsWith(ATOM_KEY)) owners.set(name, [...(owners.get(name) ?? []), h]);
    }
    for (const [name, by] of owners) {
      const distinct = [...new Set(by)];
      if (distinct.length < 2) continue;
      const why = `${distinct.join(' and ')} both name it, and ${bundle.id} loads them together`;
      const clash = said.get(name) ?? new Map<string, string>();
      for (const h of distinct) if (!clash.has(h)) clash.set(h, why);
      said.set(name, clash);
    }
  }
  for (const leaf of leaves) {
    if (leaf.bundle === undefined) continue;
    // An atom shows on its own row what it and the presets it includes name.
    const nested = leaf.member.kind === 'atom' ? reached.get(leaf.member.id) ?? [] : [];
    const named = nested.flatMap((h) => holders.get(h)!.names.map((name) => [name, h] as const));
    const why = [[memberKey(leaf.member), leaf.bundle] as const, ...named].map(([name, by]) => said.get(name)?.get(by)).find((w) => w !== undefined);
    if (why !== undefined) mark(leaf.path, { twice: why });
  }
  return out;
}
