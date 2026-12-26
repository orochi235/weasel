/** What a `<g>` stands for in a scene, decided once, from the group as the file has it. */
import { groupBoxParts } from '../geometry/groupBox';
import { hasSceneRole } from '../meta/sceneMeta';
import { framedTextReading, type FramedTextReading } from '../text/framedText';
import type { SvgGroupNode, SvgNode, SvgPathNode } from '../types';
import { emptyResultOf } from './draftLeaf';
import type { SvgDraftPose } from './draftPose';
import { holdsEffect, scenePageOf } from './draftSceneMeta';
import type { SvgLeafNode } from './unpack';

/** A mark's `<g>` in its parts: the mark's own element, the `<g>` of its children, and what follows that. */
export interface MarkParts {
  own: SvgLeafNode;
  kids: SvgGroupNode | undefined;
  more: readonly SvgNode[];
  /** Set for a boolean group whose result draws nothing: `own` is an empty path, with no box. */
  empty?: true;
}

export type GroupReading =
  | { as: 'text'; text: FramedTextReading }
  | { as: 'page'; page: string }
  | ({ as: 'mark' } & MarkParts)
  | { as: 'effect' }
  | { as: 'group'; boxed: { group: SvgGroupNode; box: SvgPathNode; pose: SvgDraftPose } | null };

export function readingOf(n: SvgGroupNode, claims: ((source: SvgGroupNode) => boolean) | undefined): GroupReading {
  const text = n.textFrame ? framedTextReading(n) : null;
  if (text) return { as: 'text', text };
  const page = scenePageOf(n);
  if (page !== undefined) return { as: 'page', page };
  const mark = markPartsOf(n, claims);
  if (mark && !hidesOnlyItsOwn(n, mark)) return { as: 'mark', ...mark };
  return holdsEffect(n) ? { as: 'effect' } : { as: 'group', boxed: groupBoxParts(n) };
}

function markPartsOf(n: SvgGroupNode, claims: ((source: SvgGroupNode) => boolean) | undefined): MarkParts | null {
  const [own, kids, ...more] = n.children;
  if (!own) return null;
  // A boolean group whose result is empty is written with no path before its operands.
  if (own.kind === 'group') return own.boolean ? { own: emptyResultOf(n), kids: own, more: n.children.slice(1), empty: true } : null;
  if (kids !== undefined && kids.kind !== 'group') return null;
  const claimed = kids?.boolean !== undefined || (claims ? claims(n) : hasSceneRole(n, 'mark'));
  return claimed ? { own, kids, more } : null;
}

/** Whether the mark's own element is hidden while something after it shows, which no mark says: hiding one hides what it holds. */
const hidesOnlyItsOwn = (n: SvgGroupNode, { own, kids, more }: MarkParts): boolean =>
  own.hidden === true && !n.hidden && [...(kids ? [kids] : []), ...more].some(shows);

const shows = (n: SvgNode): boolean => !n.hidden && (n.kind !== 'group' || (n.boolean === undefined && n.children.some(shows)));

/** Whether a clip on the `<g>` itself needs a group of its own around the draft: a mark's `clip` leaves its own element
 *  uncut, and a live effect's node has none. */
export const isClippedAround = (n: SvgGroupNode, reading: GroupReading): boolean =>
  n.clip !== undefined && (reading.as === 'mark' || reading.as === 'effect');

/** `n`, read as `reading`, in the group that clips it, which states no paint of its own. */
export function clippedAround(n: SvgGroupNode): { around: SvgGroupNode; inner: SvgGroupNode } {
  const { clip, ...inner } = n;
  const id = n.standsFor ?? n.id;
  return { around: { kind: 'group', clip, children: [inner], ...(id !== undefined ? { standsFor: id } : {}) }, inner };
}
