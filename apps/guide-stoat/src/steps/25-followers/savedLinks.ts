import { restorePairedHistory, type HistoryRestore, type PersistedScene } from '@weasel-js/core';
import { LINK_KEY, LINK_STROKE } from './link';

/** What the upgrade reads of a saved node: its place in the tree, whether it is a page or the page run, and its data. */
interface SavedNode {
  readonly id: string;
  readonly parent?: string;
  readonly page?: unknown;
  readonly pageRun?: unknown;
  readonly data: unknown;
}

/** A link as Chapters 18 to 23 save it: the two boxes it joins, and a line drawn across its own pose. */
export function isEarlierLink(data: unknown): data is { role: 'link'; from: string; to: string } {
  if (typeof data !== 'object' || data === null) return false;
  const link = data as { role?: unknown; from?: unknown; to?: unknown };
  return link.role === 'link' && typeof link.from === 'string' && typeof link.to === 'string';
}

/** A saved scene with each link from before Chapter 25 made a link of this chapter's kind: a node that follows its
 *  two boxes, its path and pose saved as the key both functions are registered under, painted in the link stroke. It
 *  goes where the kit keeps a follower, as `followerHome` answers: the page both boxes are on, or the page run when
 *  they are on two or on none, and the top of the tree in a scene without pages. A link to a box the file no longer
 *  holds is dropped. Every other node is left as it was. A scene it changes no longer matches the fingerprint of the
 *  history saved beside it, so that history is reported mismatched. */
export function withDerivedLinks<TSaved extends { readonly nodes: readonly SavedNode[] }>(saved: TSaved): TSaved {
  if (!saved.nodes.some((node) => isEarlierLink(node.data))) return saved;
  const byId = new Map(saved.nodes.map((node) => [node.id, node]));
  // The page node a saved node is on, by its ancestors, or `null` off every page.
  const pageOf = (id: string): string | null => {
    for (let at = byId.get(id); at; at = at.parent === undefined ? undefined : byId.get(at.parent)) {
      if (at.page !== undefined) return at.id;
    }
    return null;
  };
  const run = saved.nodes.find((node) => node.parent === undefined && node.pageRun !== undefined)?.id;
  // Each upgraded link by the node it now goes under, `undefined` for one left at the top of the tree.
  const under = new Map<string | undefined, SavedNode[]>();
  for (const node of saved.nodes) {
    if (!isEarlierLink(node.data)) continue;
    const { from, to } = node.data;
    if (!byId.has(from) || !byId.has(to)) continue;
    const pages = new Set([pageOf(from), pageOf(to)]);
    const [only] = pages;
    const home = run === undefined ? undefined : pages.size === 1 && only !== null ? only : run;
    const { parent: _parent, ...rest } = node;
    const link = {
      ...rest,
      ...(home === undefined ? {} : { parent: home }),
      dependsOn: [from, to],
      derivePathKey: LINK_KEY,
      derivePoseKey: LINK_KEY,
      data: { role: 'link', stroke: LINK_STROKE },
    };
    under.set(home, [...(under.get(home) ?? []), link]);
  }
  // A snapshot lists a parent ahead of its children, so each link goes straight after its new parent, its first
  // child, painted under its siblings as Chapter 23 painted it under everything. One going to the top of the tree
  // stays where it was in the list.
  const roots = new Map((under.get(undefined) ?? []).map((link) => [link.id, link]));
  const nodes = saved.nodes.flatMap((node): SavedNode[] => {
    if (isEarlierLink(node.data)) return roots.has(node.id) ? [roots.get(node.id)!] : [];
    return [node, ...(under.get(node.id) ?? [])];
  });
  return { ...saved, nodes } as unknown as TSaved;
}

/** Whether any object in `value`, plain JSON such as a saved history, is one `test` picks out. */
export function holdsAny(value: unknown, test: (data: unknown) => boolean): boolean {
  const open: unknown[] = [value];
  while (open.length > 0) {
    const at = open.pop();
    if (typeof at !== 'object' || at === null) continue;
    if (test(at)) return true;
    open.push(...(Array.isArray(at) ? at : Object.values(at)));
  }
  return false;
}

/** The history saved beside a scene put back, as `restorePairedHistory` does, unless an op in it would write back data
 *  an upgrade rewrites, which `isEarlier` picks out: a history whose deletions took away every earlier node leaves
 *  the scene unchanged and its fingerprint matching, and its undo would then bring that node back as it was saved.
 *  Such a history is reported mismatched, as it is for a scene the upgrade changed. */
export function restoreUpgradedHistory(
  scene: PersistedScene<unknown, string, unknown>, paired: unknown, isEarlier: (data: unknown) => boolean,
): HistoryRestore {
  return holdsAny(paired, isEarlier) ? { status: 'mismatched' } : restorePairedHistory(scene, paired);
}
