import { asNodeId, defaultCommitAdapter, inheritedPaintIn } from '@weasel-js/core';
import type { Scene } from '@weasel-js/core';
import type { Op } from '@weasel-js/history';
import { INHERIT, type Fill, type Stroke } from '@weasel-js/paint';
import * as coreOps from '@weasel-js/core/ops';
import { brightestAlphaOf, paintsOf, scrubbedPaints, type PaintSnapshot } from './scrubbedPaints';

/** One hold of the opacity scrub: what it found painted as it engaged, and what it has written since. */
export interface ScrubSession {
  /** The scene the session opened on: its ids mean nothing in a scene the host swaps in mid-hold. */
  scene: Scene<unknown, string, unknown>;
  /** What this session's ticks coalesce under: one entry per run nothing interrupts. */
  coalesceKey: string;
  /** Every node the hold took in as it engaged, the selection and everything inside it, each once. Never walked
   *  again: a node added mid-hold is not the hold's. */
  targets: readonly string[];
  /** The paints each painted target draws with, its inherited ones resolved. */
  snapshots: Map<string, PaintSnapshot>;
  /** The brightest alpha across `snapshots`: every node scales by `targetAlpha / base`. */
  base: number;
  /** The paints each node's data held when last snapshotted or written, to tell another edit's from this session's. */
  written: Map<string, PaintSnapshot>;
  targetAlpha: number;
}

/** What {@link ScrubPaints.revalidate} found: the session gone, or still live and whether its readout moved. */
export type Revalidated = 'ended' | 'same' | 'changed';

type PaintData = { fill?: Fill | null; stroke?: Stroke | null };

/** What an opacity scrub reads of the scene's paints and writes back, over whichever scene `sceneOf` answers. */
export function createScrubPaints(sceneOf: () => Scene<unknown, string, unknown>, label: string) {
  /** What `id` holds and what it paints with, or null when it is gone, locked, hidden, or paints nothing. An
   *  `'inherit'` fill or stroke is read as the paint its containers give it. */
  function readSnapshot(id: string): { snapshot: PaintSnapshot; stored: PaintSnapshot } | null {
    const s = sceneOf();
    const nid = asNodeId(id);
    const node = s.get(nid);
    if (!node || s.isLocked(nid) || s.isHidden(nid)) return null;
    const data = (node.data ?? {}) as PaintData;
    const stored = { fill: data.fill, stroke: data.stroke };
    const inherited = inheritedPaintIn(s, node);
    const snapshot: PaintSnapshot = {
      fill: inherited && (data.fill as unknown) === INHERIT ? inherited.fill : data.fill,
      stroke: inherited && (data.stroke as unknown) === INHERIT ? inherited.stroke : data.stroke,
    };
    const paints = paintsOf(snapshot);
    return paints.fill || paints.stroke ? { snapshot, stored } : null;
  }

  /**
   * Writes every snapshot at the session's target. Only a field that paints is written, so an inherited paint is
   * set on the node itself, carrying the scaled alpha, and its container, which unselected siblings may also inherit
   * from, is left alone. Undo puts the `'inherit'` back, as `setData` records the node's own data.
   */
  function applyLive(session: ScrubSession) {
    const s = sceneOf();
    const ops: Op[] = [];
    for (const [id, snap] of session.snapshots) {
      const node = s.get(asNodeId(id));
      if (!node) continue;
      const out = scrubbedPaints(snap, session.targetAlpha, session.base);
      const paints = paintsOf(snap);
      const from = node.data as PaintData;
      const to = {
        ...from,
        ...(paints.fill ? { fill: out.fill } : {}),
        ...(paints.stroke ? { stroke: out.stroke } : {}),
      };
      session.written.set(id, { fill: to.fill, stroke: to.stroke });
      ops.push(coreOps.setData({ id, from, to, label }));
    }
    if (ops.length === 0) return;
    s.batch(label, () => { s.applyBatch(ops, label, defaultCommitAdapter(s)); }, { coalesceKey: session.coalesceKey });
  }

  /** `ids` and everything inside them, each once: a group paints nothing itself, its contents do. */
  function withDescendants(ids: Iterable<string>): string[] {
    const out = new Set<string>();
    const visit = (id: string) => {
      if (out.has(id)) return;
      out.add(id);
      for (const child of sceneOf().childrenOf(asNodeId(id))) visit(child);
    };
    for (const id of ids) visit(id);
    return [...out];
  }

  /** The paints of `targets` as they are now, and the brightest of them. */
  function snapshotsOf(targets: readonly string[]) {
    const snapshots = new Map<string, PaintSnapshot>();
    const written = new Map<string, PaintSnapshot>();
    let base = 0;
    for (const id of targets) {
      const read = readSnapshot(id);
      if (!read) continue;
      snapshots.set(id, read.snapshot);
      written.set(id, read.stored);
      base = Math.max(base, brightestAlphaOf(read.snapshot));
    }
    return { snapshots, written, base };
  }

  /** The session for a hold over `selection`, or null when nothing in it paints. */
  function open(selection: Iterable<string>): Omit<ScrubSession, 'scene' | 'coalesceKey'> | null {
    const targets = withDescendants(selection);
    const { snapshots, written, base } = snapshotsOf(targets);
    return snapshots.size === 0 ? null : { targets, snapshots, written, base, targetAlpha: base };
  }

  /**
   * Brings `session` up to the scene: the one place a hold checks it is still valid. Ended when the scene was
   * swapped or no target is left to paint. A target gone, locked or hidden since leaves the write set and the base,
   * the others keeping their scale. A paint another edit changed becomes the session's new starting point, every
   * target snapshotted afresh at its readout. Never walks the tree again, so a node added mid-hold stays out.
   */
  function revalidate(session: ScrubSession): Revalidated {
    const s = sceneOf();
    if (session.scene !== s) return 'ended';
    let dropped = false;
    let repainted = false;
    for (const id of session.snapshots.keys()) {
      const nid = asNodeId(id);
      const node = s.get(nid);
      if (!node || s.isLocked(nid) || s.isHidden(nid)) { dropped = true; continue; }
      const data = (node.data ?? {}) as PaintData;
      const w = session.written.get(id);
      if (!w || data.fill !== w.fill || data.stroke !== w.stroke) repainted = true;
    }
    if (repainted) {
      Object.assign(session, snapshotsOf(session.targets));
      session.targetAlpha = session.base;
    } else if (dropped) {
      for (const id of [...session.snapshots.keys()]) {
        const nid = asNodeId(id);
        if (s.get(nid) && !s.isLocked(nid) && !s.isHidden(nid)) continue;
        session.snapshots.delete(id);
        session.written.delete(id);
      }
      const base = Math.max(0, ...[...session.snapshots.values()].map(brightestAlphaOf));
      // The scale stays what it was, so what is left does not jump.
      session.targetAlpha = session.base === 0 ? session.targetAlpha : Math.min(1, (session.targetAlpha * base) / session.base);
      session.base = base;
    }
    if (session.snapshots.size === 0) return 'ended';
    return repainted || dropped ? 'changed' : 'same';
  }

  return { open, applyLive, revalidate };
}

export type ScrubPaints = ReturnType<typeof createScrubPaints>;
