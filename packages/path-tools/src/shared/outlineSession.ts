/**
 * Text a path gesture reaches, converted to outlines as Create Outlines does,
 * so the gesture can go on to reshape its paths. The conversions happen for
 * real mid-gesture, so the gesture runs inside a journal on the scene's
 * history, opened at the first one: its commit lands the conversions and the
 * gesture's own edit as one undo entry, and its cancel puts the text back.
 */
import type { ActionDeps, NodeId } from '@weasel-js/routing';
import { type NodeOutlineError, type PathNode, pathNodesOf, warnOutlines, type AnyScene } from '@weasel-js/core';
import type { Journal } from '@weasel-js/history';
import { applyCreateOutlines } from '../outlines/createOutlines';
import { leavesOf } from './scenePaths';
import { handBackOperands } from './handBackOperands';

/** One gesture's conversions of the text it may reach. */
export interface OutlineSession {
  /** Convert each text node still waiting that `reaches` accepts; answers the
   *  paths that took their place. A node whose face is still loading waits for
   *  a later call; one that cannot be converted, even once its face has
   *  loaded or failed to, is dropped, and the first such
   *  in the gesture is reported through the `notices` dep. */
  convert(reaches?: (id: NodeId, scene: AnyScene) => boolean): PathNode[];
  /** Whether text is left that a later {@link convert} may still take, such as text whose face is loading. */
  waiting(): boolean;
  /** Give up on text still waiting, for a gesture that cannot wait for its face: answers whether any of it had
   *  been reached by {@link convert}, and reports that through the `notices` dep as a failed conversion is. */
  drop(): boolean;
  /** Run `apply`, the gesture's own commit, and land everything as one entry
   *  under `label`. When `apply` throws, the text is put back as by {@link cancel}. */
  commit(apply: () => void, label: string): void;
  /** Put back every text node the gesture converted. */
  cancel(): void;
}

/** The conversions a gesture over `texts` may make, journaled under `label`
 *  until it ends. Without a `createOutlinesAdapter`, a scene, or a history to
 *  journal on, text is left alone. */
export function outlineSession(deps: ActionDeps, texts: readonly NodeId[], label: string): OutlineSession {
  const adapter = deps.createOutlinesAdapter;
  const scene = deps.scene as AnyScene | undefined;
  const history = deps.history;
  const waiting = new Set(adapter && scene && history ? texts : []);
  const loading = new Set<NodeId>();
  const loaded = new Set<NodeId>();
  let journal: Journal | null = null;
  let warned = false;
  /** The text reached and not converted yet, each with why. */
  const pending = new Map<NodeId, NodeOutlineError>();
  // The operands as the first conversion found them, put back on cancel.
  let operandsBefore: readonly NodeId[] | null = null;

  function open(): boolean {
    if (journal) return true;
    try {
      journal = history!.beginJournal({ label });
      return true;
    } catch {
      waiting.clear();
      return false;
    }
  }

  function convertOne(id: NodeId): PathNode[] {
    const before = deps.operands?.get();
    const result = applyCreateOutlines(adapter!, [id]);
    pending.delete(id);
    if (result.kind === 'applied') {
      waiting.delete(id);
      operandsBefore ??= before ?? null;
      handBackOperands(deps.operands, { getNode: (n) => scene!.get(n) }, result);
      return pathNodesOf(scene!, leavesOf(scene!, result.resultIds));
    }
    if (result.kind === 'failed' && result.error.pending && !loaded.has(id)) {
      // A face is parsed on first use: try again once it has been. A load that
      // settles without it landing leaves the next try to fail for good.
      pending.set(id, result.error);
      const outline = adapter!.getOutline(id);
      loading.add(id);
      const settle = () => { loading.delete(id); loaded.add(id); };
      void (outline ? outline.load() : Promise.resolve()).then(settle, settle);
      return [];
    }
    waiting.delete(id);
    if (result.kind === 'failed' && !warned) {
      warned = true;
      warnOutlines(deps.notices, label, result.error);
    }
    return [];
  }

  return {
    convert(reaches) {
      const out: PathNode[] = [];
      for (const id of [...waiting]) {
        if (loading.has(id)) continue;
        if (!scene!.get(id)) { waiting.delete(id); pending.delete(id); continue; }
        if (reaches && !reaches(id, scene!)) continue;
        if (!open()) break;
        out.push(...convertOne(id));
      }
      return out;
    },
    waiting: () => waiting.size > 0,
    drop() {
      waiting.clear();
      const [error] = pending.values();
      pending.clear();
      if (error === undefined) return false;
      if (!warned) warnOutlines(deps.notices, label, error);
      warned = true;
      return true;
    },
    commit(apply, commitLabel) {
      try {
        apply();
      } catch (err) {
        this.cancel();
        throw err;
      }
      // A journal closed from outside, as an unmounting mode lands the journals open inside its own, is done with.
      if (journal?.isActive()) {
        // A journal whose every conversion failed holds nothing to undo.
        if (journal.entries().undo.length > 0) journal.commit(commitLabel);
        else journal.cancel();
      }
      journal = null;
      operandsBefore = null;
    },
    cancel() {
      // A journal closed from outside kept its conversions, so the operands they handed back stay too.
      const kept = journal !== null && !journal.isActive();
      if (!kept) journal?.cancel();
      journal = null;
      if (operandsBefore && !kept) deps.operands?.set(operandsBefore);
      operandsBefore = null;
    },
  };
}
