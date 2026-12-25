import type { PresetDescription } from '@weasel-js/prefs-schema';
import { memberKey, presetOf, presetPaths, readBundles, type Bundle, type BundleMember } from './bundleTree';
import type { SchemaRoot } from './schemaEdit';
import { pairNodes, type OriginOf } from './schemaExport';

/** One edit to the presets, against the ones the editor opened on, in the order they apply: removals first, then renames,
 *  repackagings, new bundles, membership, and orders. Ids are the edited ones, but a `remove`'s and a `rename`'s
 *  own. A `repackage`'s `from` and `to` are packages; a `move`'s are bundles, for a bundle included in one as for any
 *  other member. Each `move`, `include`, and `exclude` is of one occurrence of a member, an `include` set at the end,
 *  and an `exclude` taking the last; an `order` lists every member of a bundle, by {@link memberKey}, as edited, where
 *  the changes before it leave them in another order. */
export type BundleChange =
  | { op: 'create'; kind: 'bundle'; id: string; package: string; label: string }
  | { op: 'remove'; kind: 'bundle'; id: string }
  | { op: 'rename'; kind: 'bundle'; id: string; to?: string; label?: string }
  | { op: 'repackage'; kind: 'bundle'; id: string; from: string; to: string }
  | { op: 'move'; kind: BundleMember['kind']; id: string; from: string; to: string }
  | { op: 'include'; kind: BundleMember['kind']; id: string; bundle: string }
  | { op: 'exclude'; kind: BundleMember['kind']; id: string; bundle: string }
  | { op: 'order'; kind: 'bundle'; id: string; members: string[] };

/** What the Bundles asset exports, for an agent to apply to the preset source and check against `describePresets`. */
export interface BundlesDocument {
  format: 'weasel-bundles/1';
  /** {@link presetsHash} of the descriptions the editor opened on. */
  base: string;
  /** Every bundle of each package a change touched, as edited. */
  bundles: Bundle[];
  changes: BundleChange[];
}

/** A short hash of `presets`, which says which descriptions an export was made against. */
export function presetsHash(presets: readonly PresetDescription[]): string {
  const text = JSON.stringify(presets);
  let a = 0xdeadbeef;
  let b = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    a = Math.imul(a ^ c, 2654435761);
    b = Math.imul(b ^ c, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (b >>> 0).toString(16).padStart(8, '0') + (a >>> 0).toString(16).padStart(8, '0');
}

const plain = ({ path: _path, ...bundle }: Bundle & { path: string }): Bundle => bundle;

/**
 * The edits from the bundle tree `baseRoot` to `root`. A bundle is paired with its baseline by where `originOf`, the
 * preset it was made from, and the tree's own pairing put it, so one renamed or moved to another package is that
 * bundle still. A member that left one bundle and joined another is one `move`; one that only joined or only left is
 * an `include` or an `exclude`.
 */
export function bundleChanges(baseRoot: SchemaRoot, root: SchemaRoot, originOf?: OriginOf): BundleChange[] {
  return diffBundles(baseRoot, root, originOf).changes;
}

type Placed = Bundle & { path: string };
/** One bundle on either side: one only the baseline holds was removed, one only the edit holds was made. */
interface Side { was?: Placed; now?: Placed }

/** {@link bundleChanges}, with the package of each bundle a change touches, on the side it names it on. */
function diffBundles(baseRoot: SchemaRoot, root: SchemaRoot, originOf?: OriginOf): { changes: BundleChange[]; packages: Set<string> } {
  const before = readBundles(baseRoot);
  const after = readBundles(root);
  const madeAt = presetPaths(baseRoot);
  const origin: OriginOf = (node, path, root) => originOf?.(node, path, root) ?? madeAt.get(presetOf(node) ?? '');
  const pairedTo = new Map(pairNodes(baseRoot, root, origin).pairs);
  const at = new Map(after.map((b) => [b.path, b]));
  // Each bundle by itself, never by its id: a removed bundle's id may be one an edited bundle holds now.
  const sides: Side[] = [];
  const taken = new Set<Placed>();
  for (const b of before) {
    const to = at.get(pairedTo.get(b.path) ?? '');
    if (to && !taken.has(to)) {
      taken.add(to);
      sides.push({ was: b, now: to });
    } else sides.push({ was: b });
  }
  for (const b of after) if (!taken.has(b)) sides.push({ now: b });
  // A baseline include names the edited id of the bundle it named, or one removed with it, which no edit names.
  const edited = new Map<string, string>();
  for (const { was, now } of sides) if (was && now && !edited.has(was.id)) edited.set(was.id, now.id);
  const GONE = '\u0000gone:';
  const wasKey = (m: BundleMember): string => (m.kind !== 'bundle' ? memberKey(m) : edited.has(m.id) ? memberKey({ ...m, id: edited.get(m.id)! }) : `${GONE}${m.id}`);

  const out: BundleChange[] = [];
  const packages = new Set<string>();
  for (const { was, now } of sides) {
    if (was && !now) { out.push({ op: 'remove', kind: 'bundle', id: was.id }); packages.add(was.package); }
  }
  // A rename that frees an id goes before one that takes it, and both before a bundle made under an id one freed.
  const renames = sides.filter((s) => s.was && s.now) as Array<Required<Side>>;
  const pending = [...renames];
  while (pending.length > 0) {
    const next = pending.find((r) => !pending.some((o) => o !== r && o.was.id === r.now.id)) ?? pending[0]!;
    pending.splice(pending.indexOf(next), 1);
    const { was: b, now: to } = next;
    if (to.id !== b.id || to.label !== b.label) {
      out.push({ op: 'rename', kind: 'bundle', id: b.id, ...(to.id !== b.id ? { to: to.id } : {}), ...(to.label !== b.label ? { label: to.label } : {}) });
      packages.add(b.package).add(to.package);
    }
  }
  for (const { was: b, now: to } of renames) {
    if (to.package !== b.package) { out.push({ op: 'repackage', kind: 'bundle', id: to.id, from: b.package, to: to.package }); packages.add(b.package).add(to.package); }
  }
  for (const { was, now } of sides) {
    if (now && !was) { out.push({ op: 'create', kind: 'bundle', id: now.id, package: now.package, label: now.label }); packages.add(now.package); }
  }
  out.push(...membershipChanges(sides, wasKey, (key) => key.startsWith(GONE), packages));
  return { changes: out, packages };
}

/**
 * The `move`s, `include`s, and `exclude`s that take each bundle's members, occurrence by occurrence, from what `sides`
 * held to what they hold, and an `order` for each bundle they leave in another order than its edited one. A removed
 * bundle's members go with it, and so does an include of one (`gone`).
 */
function membershipChanges(sides: readonly Side[], wasKey: (m: BundleMember) => string, gone: (key: string) => boolean, packages: Set<string>): BundleChange[] {
  const out: BundleChange[] = [];
  const lists = sides.map(({ was, now }) => ({
    was: now && was ? was.members.map(wasKey).filter((k) => !gone(k)) : [],
    is: now ? now.members.map(memberKey) : [],
  }));
  const members = new Map<string, BundleMember>();
  for (const { was, now } of sides) {
    for (const m of now?.members ?? []) if (!members.has(memberKey(m))) members.set(memberKey(m), m);
    for (const m of was?.members ?? []) if (!gone(wasKey(m)) && !members.has(wasKey(m))) members.set(wasKey(m), m.kind === 'bundle' ? { ...m, id: wasKey(m).slice('bundle:'.length) } : m);
  }
  const sim = lists.map((l) => [...l.was]);
  const count = (list: readonly string[], key: string): number => list.filter((k) => k === key).length;
  const idOf = (i: number): string => sides[i]!.now!.id;
  const drop = (i: number, key: string) => { sim[i]!.splice(sim[i]!.lastIndexOf(key), 1); packages.add(sides[i]!.now!.package); };
  const add = (i: number, key: string) => { sim[i]!.push(key); packages.add(sides[i]!.now!.package); };
  for (const key of members.keys()) {
    const member = members.get(key)!;
    const left: number[] = [];
    const joined: number[] = [];
    lists.forEach((l, i) => {
      const delta = count(l.is, key) - count(l.was, key);
      for (let n = 0; n < -delta; n++) left.push(i);
      for (let n = 0; n < delta; n++) joined.push(i);
    });
    const moves = Math.min(left.length, joined.length);
    for (let n = 0; n < moves; n++) {
      out.push({ op: 'move', kind: member.kind, id: member.id, from: idOf(left[n]!), to: idOf(joined[n]!) });
      drop(left[n]!, key);
      add(joined[n]!, key);
    }
    for (const i of joined.slice(moves)) { out.push({ op: 'include', kind: member.kind, id: member.id, bundle: idOf(i) }); add(i, key); }
    for (const i of left.slice(moves)) { out.push({ op: 'exclude', kind: member.kind, id: member.id, bundle: idOf(i) }); drop(i, key); }
  }
  lists.forEach((l, i) => {
    if (sim[i]!.some((k, n) => k !== l.is[n])) { out.push({ op: 'order', kind: 'bundle', id: idOf(i), members: l.is }); packages.add(sides[i]!.now!.package); }
  });
  return out;
}

/** The `weasel-bundles/1` document for the tree `root`, edited from `baseRoot`, which was made from `presets`. */
export function bundlesDocument(presets: readonly PresetDescription[], baseRoot: SchemaRoot, root: SchemaRoot, originOf?: OriginOf): BundlesDocument {
  const { changes, packages } = diffBundles(baseRoot, root, originOf);
  const after = readBundles(root);
  return { format: 'weasel-bundles/1', base: presetsHash(presets), bundles: after.filter((b) => packages.has(b.package)).map(plain), changes };
}
