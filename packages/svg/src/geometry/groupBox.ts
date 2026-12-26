/**
 * A kit group that paints its box (`data.background`, `data.border`), which a
 * `<g>` cannot: written as a `<g>` marked `data-weasel-group-box` holding the
 * box as a path, then a `<g>` of its content carrying its clip, and read back
 * as that one group.
 */
import type { SvgGroupNode, SvgPathNode } from '../types';
import type { SvgDraftPose } from '../unpack/draftPose';
import { boxPaint, leafDraft, NO_INHERIT } from '../unpack/draftLeaf';
import { groupBoxLeaf } from '../export/kitLeaf';
import { sceneMetaOf } from '../meta/sceneMeta';
import { groupPoseOf } from '../meta/sceneMetaFields';
import { outlineIn } from './framedPath';
import { writtenAlike } from './writtenAlike';
import { tagOf } from '../read/svgTag';

/** The attribute marking the `<g>` a group that paints its box is written as. */
export const GROUP_BOX_ATTR = 'data-weasel-group-box';

/** `{ groupBox: true }` where `el` is such a `<g>`, else `{}`. */
export function groupBoxAttrOf(el: Element): { groupBox?: true } {
  return tagOf(el) === 'g' && el.getAttribute(GROUP_BOX_ATTR) === 'true' ? { groupBox: true } : {};
}

const CONTENT_KEYS = new Set(['kind', 'children', 'clip', 'fill', 'stroke', 'inherits']);

/** Whether `g` holds nothing of its own but its children and its clip, and the keys `also` names: the paint it
 *  parses with is what it takes from the group around it. A group this package writes as part of one node is bare. */
export const isBareContent = (g: SvgGroupNode, also: readonly (keyof SvgGroupNode)[] = []): boolean =>
  Object.keys(g).every((k) => CONTENT_KEYS.has(k) || (also as readonly string[]).includes(k))
  && (g.fill === undefined || g.inherits?.fill === true) && (g.stroke === undefined || g.inherits?.stroke === true);

/** `g` as the group it was written from, its box, and the pose that box was written at, where `g` holds a box that
 *  `groupBoxLeaf` writes as `g` draws it and then a bare `<g>` of its content; else `null`, and a marked `<g>`
 *  something has since edited reads as the group it now is. The box is tried at the pose `g`'s scene metadata states,
 *  then at its own: its box with the turn or the frame it carries. */
export function groupBoxParts(g: SvgGroupNode): { group: SvgGroupNode; box: SvgPathNode; pose: SvgDraftPose } | null {
  if (!g.groupBox || g.clip) return null;
  const [box, content, ...rest] = g.children;
  if (rest.length > 0 || box?.kind !== 'path' || content?.kind !== 'group') return null;
  if (!isBareContent(content)) return null;
  const stated = groupPoseOf(sceneMetaOf(g), null);
  const pose = [stated, leafDraft(box, NO_INHERIT).pose].find((at): at is SvgDraftPose => {
    const written = at && groupBoxLeaf(boxPaint(box, at), at);
    return !!written && writtenAlike(written, box);
  });
  // One pose holds both, so a clip of another shape's box is one the group does not have.
  if (!pose || (content.clip && outlineIn(content.clip, pose).pose !== pose)) return null;
  const { groupBox: _marked, ...outer } = g;
  return { box, pose, group: { ...outer, children: content.children, ...(content.clip ? { clip: content.clip } : {}) } };
}
