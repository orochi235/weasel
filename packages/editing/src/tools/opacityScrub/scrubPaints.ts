import { asNodeId, defaultCommitAdapter } from '@weasel-js/core';
import type { Fill, Op, Scene, Stroke } from '@weasel-js/core';
import * as coreOps from '@weasel-js/core/ops';
import { brightestAlphaOf, paintsOf, scrubbedPaints, type PaintSnapshot } from './scrubbedPaints';

/** One hold of the opacity scrub: what it found painted as it engaged, and what it has written since. */
export interface ScrubSession {
  /** The scene the session opened on: its ids mean nothing in a scene the host swaps in mid-hold. */
  scene: Scene<unknown, string, unknown>;
  /** What this session's ticks coalesce under: one entry per run nothing interrupts. */
  coalesceKey: string;
  snapshots: Map<string, PaintSnapshot>;
  /** The brightest alpha across `snapshots`: every node scales by `targetAlpha / base`. */
  base: number;
  /** The paints each node was last left holding by this session, to tell another edit's from its own. */
  written: Map<string, PaintSnapshot>;
  targetAlpha: number;
}

/** What an opacity scrub reads of the scene's paints and writes back, over whichever scene `sceneOf` answers. */
export function createScrubPaints(sceneOf: () => Scene<unknown, string, unknown>, label: string) {
  function readSnapshot(id: string): PaintSnapshot | null {
    const s = sceneOf();
    const nid = asNodeId(id);
    const node = s.get(nid);
    if (!node || s.isLocked(nid) || s.isHidden(nid)) return null;
    const data = (node.data ?? {}) as { fill?: Fill | null; stroke?: Stroke | null };
    const snapshot = { fill: data.fill, stroke: data.stroke };
    const paints = paintsOf(snapshot);
    return paints.fill || paints.stroke ? snapshot : null;
  }

  function applyLive(session: ScrubSession) {
    const s = sceneOf();
    const ops: Op[] = [];
    for (const [id, snap] of session.snapshots) {
      const node = s.get(asNodeId(id));
      if (!node) continue;
      const out = scrubbedPaints(snap, session.targetAlpha, session.base);
      session.written.set(id, out);
      const from = node.data as object;
      const to = {
        ...from,
        ...(out.fill !== undefined ? { fill: out.fill } : {}),
        ...(out.stroke !== undefined ? { stroke: out.stroke } : {}),
      };
      ops.push(coreOps.setData({ id, from, to, label }));
    }
    if (ops.length === 0) return;
    s.batch(label, () => { s.applyBatch(ops, label, defaultCommitAdapter(s)); }, { coalesceKey: session.coalesceKey });
  }

  /** `ids` and everything inside them, each once: a group paints nothing itself, its contents do. */
  function withDescendants(ids: Iterable<string>): Set<string> {
    const out = new Set<string>();
    const visit = (id: string) => {
      if (out.has(id)) return;
      out.add(id);
      for (const child of sceneOf().childrenOf(asNodeId(id))) visit(child);
    };
    for (const id of ids) visit(id);
    return out;
  }

  function snapshotsOf(ids: Iterable<string>) {
    const snapshots = new Map<string, PaintSnapshot>();
    let base = 0;
    for (const id of withDescendants(ids)) {
      const snap = readSnapshot(id);
      if (!snap) continue;
      snapshots.set(id, snap);
      base = Math.max(base, brightestAlphaOf(snap));
    }
    return { snapshots, base, written: new Map(snapshots) };
  }

  /** A paint edit made since the session last wrote becomes the session's new starting point. */
  function rebaseIfRepainted(session: ScrubSession) {
    const repainted = [...session.written].some(([id, w]) => {
      const data = sceneOf().get(asNodeId(id))?.data as PaintSnapshot | undefined;
      return !data || data.fill !== w.fill || data.stroke !== w.stroke;
    });
    if (!repainted) return;
    Object.assign(session, snapshotsOf(session.snapshots.keys()));
    session.targetAlpha = session.base;
  }

  return { snapshotsOf, applyLive, rebaseIfRepainted };
}
