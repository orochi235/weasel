/**
 * A Boolean operation of the caller's own over the selection: the operands the
 * kit resolves from it, and the commit that replaces them with the pieces the
 * caller cut from those operands, as one undo step.
 */
import type { Affine, Path, Rect } from '@weasel-js/geom';
import { NodeOutlineError, type PathPaint } from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import { deepEqual } from '@weasel-js/registry';
import { resolveEntries, type BooleanEntry, type BooleanPreviewPiece, type BooleanOpResult, type BooleansAdapter, type BooleansReads } from './booleans';
import { splitPiece } from './piecePaint';
import { commitPieces, type BooleanCommitPiece } from './commit';
import { resolveOperand, type BooleanOperand, type BooleanOpOptions, type BooleanPaintPart } from './operands';

/** One selected node's operand. */
export interface BooleanSource {
  id: NodeId;
  /** In world: its path, its glyph outlines, or the region its ink covers
   *  once a stroke is counted. */
  path: Path;
  /** Set when a stroke went into `path`: what a piece standing in for this
   *  source wears. */
  paint?: PathPaint;
  /** The source's painted regions, back to front, when it draws more than one paint. */
  parts?: readonly BooleanPaintPart[];
  paintBox?: Rect;
  paintMap?: Affine;
}

/** What {@link resolveBooleanOperands} answers. */
export interface BooleanOperands {
  /** The selection the operands were read from. Undo restores the selection at the commit, not this one. */
  selection: readonly NodeId[];
  /** Back to front. */
  sources: readonly BooleanSource[];
  /** The options they were resolved with, which a commit resolves each source again with. */
  options: BooleanOpOptions;
}

/**
 * The operands the nodes among `ids` (the selection, when not given) give a
 * Boolean operation, back to front, as the built-in operations resolve them;
 * or why there are fewer than two.
 * Reads the adapter and changes nothing.
 */
export function resolveBooleanOperands(
  adapter: BooleansReads,
  opts: BooleanOpOptions = {},
  ids?: readonly NodeId[],
): BooleanOperands | Exclude<BooleanOpResult, { kind: 'applied' }> {
  const selection = [...adapter.getSelection()] as NodeId[];
  const entries = resolveEntries(adapter, ids ?? selection, 'divide', opts);
  if ('kind' in entries) return entries;
  return {
    selection,
    options: { ...opts },
    sources: entries.map(({ id, operand }) => ({ id, ...operand })),
  };
}

/**
 * Replace `operands`' sources with `pieces` as one undo step named `label`,
 * and select what was made. Each piece is minted from the source it names, as
 * `BooleansAdapter.createPathNode` says, and stacks in that source's slot. An
 * empty `pieces` deletes every source.
 *
 * Changes nothing, answering `operands-changed`, when a source is gone, is no
 * longer an operand, gives another path or paint, or a piece names an unknown source. The pieces
 * were cut from what it was. An edit that leaves both alone, a rename or a
 * restack, still commits.
 */
export function commitBooleanPieces(
  adapter: BooleansAdapter,
  operands: BooleanOperands,
  pieces: readonly BooleanCommitPiece[],
  label: string,
): Extract<BooleanOpResult, { kind: 'applied' } | { reason: 'operands-changed' | 'outlines' | 'refused' }> {
  const sourceIds = new Set(operands.sources.map(({ id }) => id));
  if (pieces.some(({ sourceId }) => !sourceIds.has(sourceId))) return { kind: 'noop', reason: 'operands-changed' };
  let current: (BooleanOperand | undefined)[];
  try {
    current = operands.sources.map(({ id }) => resolveOperand(adapter, id, operands.options));
  } catch (err) {
    if (err instanceof NodeOutlineError) return { kind: 'failed', reason: 'outlines', error: err };
    throw err;
  }
  const entries = operands.sources.map(({ id, ...operand }): BooleanEntry => ({ id, operand }));
  if (!entries.every((e, i) => sameOperand(e.operand, current[i]))) return { kind: 'noop', reason: 'operands-changed' };
  const byId = new Map(entries.map((entry) => [entry.id, entry]));
  const painted = pieces.flatMap((piece) => splitPiece(adapter, byId.get(piece.sourceId)!, piece.path, true)
    .map((part) => ({ ...part, producedBy: piece.producedBy })));
  const resultIds = commitPieces(adapter, entries, painted, label);
  return resultIds ? { kind: 'applied', resultIds } : { kind: 'noop', reason: 'refused' };
}

/** Paint-bearing pieces a custom Boolean commit makes from a path and its source. */
export function previewBooleanPiece(adapter: BooleansReads, source: BooleanSource, path: Path): BooleanPreviewPiece[] {
  const { id, ...operand } = source;
  return splitPiece(adapter, { id, operand }, path, true);
}

function sameOperand(was: BooleanOperand, now: BooleanOperand | undefined): boolean {
  if (now === undefined || !samePaintedPath(was, now)) return false;
  return was.parts?.length === now.parts?.length &&
    (was.parts?.every((part, i) => samePaintedPath(part, now.parts![i]!)) ?? true);
}

function samePaintedPath<T extends { path: Path }>(a: T, b: T): boolean {
  const { path: ap, parts: _a, ...ar } = a as T & Pick<BooleanOperand, 'parts'>;
  const { path: bp, parts: _b, ...br } = b as T & Pick<BooleanOperand, 'parts'>;
  return samePath(ap, bp) && deepEqual(ar, br, { undefinedAsAbsent: true });
}

function samePath(a: Path, b: Path): boolean {
  if (a.kind === 'rect' || b.kind === 'rect') return deepEqual(a, b, { undefinedAsAbsent: true });
  const { commands: ac, coords: ax, ...ra } = a;
  const { commands: bc, coords: bx, ...rb } = b;
  return sameArray(ac, bc) && sameArray(ax, bx) && deepEqual(ra, rb, { undefinedAsAbsent: true });
}

const sameArray = (a: ArrayLike<number>, b: ArrayLike<number>): boolean => {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (!Object.is(a[i], b[i])) return false;
  return true;
};

export type { BooleanCommitPiece };
