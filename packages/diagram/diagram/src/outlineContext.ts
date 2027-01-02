/** What an outline is told of a node, read off its trait or the rows it is built from. */
import type { BodySpec } from './body';
import type { Outline, OutlineContext } from './outline';
import type { DiagramNode } from './types';

/** What an outline that always holds text is drawn and measured with. */
export const LABELED: OutlineContext = { labeled: true };

/** Whether `trait`'s node holds rows: what its `labeled` says, else whether it records any, as a body saved before
 *  `labeled` was recorded does. */
function isLabeled({ labeled, header, body, fixed }: DiagramNode): boolean {
  return labeled ?? (header !== undefined || (body?.rows ?? 0) > 0 || (fixed?.heights ?? fixed?.rows ?? []).length > 0);
}

/** What the outline of a node carrying `trait` is drawn, picked, and measured with. */
export const outlineContextOf = (trait: DiagramNode): OutlineContext => ({ labeled: isLabeled(trait) });

/** {@link outlineContextOf} for a body being built from `spec`. */
export const specContextOf = (spec: Pick<BodySpec, 'rows'>): OutlineContext => ({ labeled: spec.rows.length > 0 });

/** `trait`'s outline as a graph node or cluster carries it, with `labeled` where it holds rows. */
export function drawnOutlineOf(trait: DiagramNode): { outline?: Outline; labeled?: boolean } {
  if (trait.outline === undefined) return {};
  return { outline: trait.outline, ...(isLabeled(trait) ? { labeled: true } : {}) };
}
