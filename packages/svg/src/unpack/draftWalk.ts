/**
 * The walk `svgNodesToKitDrafts` makes over an `SvgNode` tree: each node visited under the opacity and the
 * paint its containers hand down, drafted parent before child.
 */
import { unionAabb } from '@weasel-js/core';
import { deepEqual } from '@weasel-js/registry';
import type { SvgKitLeafData } from '../export/fromKit';
import type { SvgGroupNode, SvgNode, SvgPathNode } from '../types';
import { groupTakes, markTakes, takesOf, takesThrough, type Takes } from './draftTakes';
import { framedTextDraft, framedTextReading, type FramedTextReading } from '../text/framedText';
import { groupBoxParts } from '../geometry/groupBox';
import type { SvgDraftPose } from './draftPose';
import type { FadeWalk } from './draftFades';
import { boxOfPath, boxPaint, clippingGroup, containerPaint, emptyResultOf, leafDraft, type leafPusher, NO_INHERIT } from './draftLeaf';
import { hasSceneRole, sceneMetaOf } from '../meta/sceneMeta';
import { fieldsOf, groupPoseOf } from '../meta/sceneMetaFields';
import { isBackgroundNode } from '../meta/sceneMetaPages';
import { holdsEffect, sceneGroupFields, scenePageOf } from './draftSceneMeta';
import type { SvgLeafNode, SvgNodesToKitDraftsOptions, SvgSceneDraft } from './unpack';

/** What a walk writes to and reads from as it goes. */
export interface DraftWalk<TData> {
  drafts: SvgSceneDraft<TData>[];
  nextId: (source: SvgNode) => string;
  options: SvgNodesToKitDraftsOptions<TData>;
  fades: FadeWalk;
  pushLeaf: ReturnType<typeof leafPusher<TData>>;
}

type GroupDraft<TData> = Extract<SvgSceneDraft<TData>, { kind: 'group' }>;
type MarkDraft<TData> = Extract<SvgSceneDraft<TData>, { kind: 'mark' }>;
type TakesNow = { fill: boolean; stroke: boolean };

/**
 * Draft `source` and what it holds, returning the pose it was drafted with, so a parent container can union
 * its children's axis-aligned boxes; null for empty groups. `inherited` is the product of the enclosing
 * groups' opacities, and `from` what a child that sets no paint can take from its container as `'inherit'`.
 */
export function visitNode<TData>(w: DraftWalk<TData>, source: SvgNode, parentId: string | null, inherited: number, from: Takes): SvgDraftPose | null {
  // Rewritten before its fade is entered: the rewrite revisits the node, which must not count its opacity twice.
  const n = clippedMark(w, source) ?? source;
  return w.fades.under(n, () => visitFaded(w, n, parentId, inherited, from));
}

/** A mark group with a clip of its own as the group clipping it, where `visitFaded` would read `source` as that mark;
 *  else null. The tests run in `visitFaded`'s order, so a group a reading before the mark's claims is left as it is. */
function clippedMark<TData>(w: DraftWalk<TData>, source: SvgNode): SvgGroupNode | null {
  // A clipped group is never a painted box (`groupBoxParts`), so `visitFaded` reads it as itself.
  if (source.kind !== 'group' || !source.clip) return null;
  if (source.textFrame && framedTextReading(source)) return null;
  if (scenePageOf(source) !== undefined) return null;
  const [own, kids] = source.children;
  if (!own || own.kind === 'group' || (kids !== undefined && kids.kind !== 'group') || kids?.boolean) return null;
  return isMarkGroup(w, source) ? clippingGroup(source) : null;
}

function visitFaded<TData>(w: DraftWalk<TData>, source: SvgNode, parentId: string | null, inherited: number, from: Takes): SvgDraftPose | null {
  const boxed = source.kind === 'group' ? groupBoxParts(source) : null;
  const n = boxed?.group ?? source;
  const k = inherited * (n.opacity ?? 1);
  // A leaf an animation fades or repaints holds its paint, since the container's would not change with it.
  const takes = Object.keys(w.fades.now.by).length > 0 || n.animatedFrom ? NO_INHERIT : takesOf(n, from, k);
  if (n.kind !== 'group') {
    const { pose, data } = leafDraft(n, takes, k);
    return w.pushLeaf(n, parentId, pose, data, () => leafDraft(n, takes, 1).data);
  }
  const framed = n.textFrame ? framedTextReading(n) : null;
  if (framed) return visitFramedText(w, n, framed, parentId, k);
  const page = scenePageOf(n);
  if (page !== undefined) return visitPage(w, n, page, parentId, k, from);
  const [own, kids, ...more] = n.children;
  if (own && own.kind !== 'group' && kids?.kind === 'group' && kids.boolean) {
    return visitMark(w, n, own, kids, more, parentId, k, from, takes);
  }
  // A boolean group whose result is empty is written with no path before its operands.
  if (own?.kind === 'group' && own.boolean) {
    return visitMark(w, n, emptyResultOf(n), own, [kids, ...more].filter((c) => c !== undefined), parentId, k, from, takes, true);
  }
  // A clipped one reaches here as the group `clippedMark` makes of it.
  if (own && own.kind !== 'group' && (kids === undefined || kids.kind === 'group') && isMarkGroup(w, n)) {
    return visitMark(w, n, own, kids, more, parentId, k, from, takes);
  }
  return visitGroup(w, n, boxed ?? null, parentId, k, takes);
}

const isMarkGroup = <TData>(w: DraftWalk<TData>, n: SvgGroupNode): boolean =>
  w.options.mark ? w.options.mark(n) : hasSceneRole(n, 'mark');

function visitGroup<TData>(
  w: DraftWalk<TData>, n: SvgGroupNode, boxed: { box: SvgPathNode; pose: SvgDraftPose } | null,
  parentId: string | null, k: number, takes: TakesNow,
): SvgDraftPose | null {
  const { label, locked, minSize, effect } = sceneGroupFields(n);
  const draft: GroupDraft<TData> = {
    kind: 'group',
    id: w.nextId(n),
    parentId,
    pose: { x: 0, y: 0, width: 0, height: 0 },
    data: { ...(n.clip ? { path: n.clip, fill: null } : {}), ...(label !== undefined ? { label } : {}), ...(minSize ? { minSize } : {}) },
    ...(n.clip ? { clip: 'outline' as const } : {}),
    ...(n.hidden ? { hidden: true } : {}),
    ...(n.id !== undefined ? { source: n.id } : {}),
    ...(n.standsFor !== undefined ? { standsFor: n.standsFor } : {}),
    ...(n.shownBy !== undefined ? { shownBy: n.shownBy } : {}),
    ...(n.animatedFrom ? { animatedFrom: n.animatedFrom } : {}),
    ...(locked ? { locked } : {}),
    ...(effect ? { effect } : {}),
    ...fieldsOf(sceneMetaOf(n)),
  };
  w.drafts.push(draft);
  const at = w.drafts.length - 1;
  const acc = unionAabb(n.children.map((c) => visitNode(w, c, draft.id, k, groupTakes(n, takes, k))));
  // The box's own pose, turn and frame included, where no scene metadata states the group's.
  const boxPose = boxed?.pose ?? null;
  const pose = groupPoseOf(sceneMetaOf(n), acc) ?? boxPose ?? (n.clip && acc ? boxOfPath(n.clip) : acc);
  if (!pose) {
    // Nothing beneath has a box, so any draft beneath is a kept empty group.
    const kept = w.drafts.length > at + 1 || (w.options.keepEmpty?.(n) ?? false) || holdsEffect(n);
    if (!kept) w.drafts.splice(at, 1);
    else if (n.clip) draft.pose = boxOfPath(n.clip);
    return null;
  }
  draft.pose = pose;
  Object.assign(draft.data, containerPaint(n, takes, draft.pose, k), boxed ? boxPaint(boxed.box, draft.pose, k) : {});
  return boxPose && !n.clip ? unionAabb([boxPose, acc]) : draft.pose;
}

/** A page's group: no draft of its own, and each draft put directly under it is on that page. */
function visitPage<TData>(w: DraftWalk<TData>, n: SvgGroupNode, page: string, parentId: string | null, k: number, from: Takes): SvgDraftPose | null {
  const at = w.drafts.length;
  const drawn = n.children.filter((c) => !isBackgroundNode(c));
  const pose = unionAabb(drawn.map((c) => visitNode(w, c, parentId, k, takesThrough(n, from, k))));
  for (const d of w.drafts.slice(at)) if (d.parentId === parentId) d.page = page;
  if (n.hidden) hideUnder(w, at, parentId);
  return pose;
}

function visitFramedText<TData>(w: DraftWalk<TData>, n: SvgGroupNode, reading: FramedTextReading, parentId: string | null, k: number): SvgDraftPose | null {
  const source: SvgLeafNode = {
    ...reading.parts.text, ...(n.meta ? { meta: n.meta } : {}), ...(n.hidden ? { hidden: true } : {}), ...(n.id !== undefined ? { id: n.id } : {}),
    ...(n.animatedFrom ? { animatedFrom: n.animatedFrom } : {}),
  };
  const { edge, shadow } = reading;
  // One function of the opacity, so an animation that fades the frame rebuilds its glyphs and its box from it at 1.
  const draft = (by: number) => {
    const { pose, data } = framedTextDraft(reading.parts, by);
    return { pose, data: { ...data, ...(edge ? { edge } : {}), ...(shadow ? { shadow } : {}) } };
  };
  const { pose, data } = draft(k);
  return w.pushLeaf(source, parentId, pose, data, () => draft(1).data);
}

// A mark with children as `svgNodesFromKit`'s `mark` option writes one.
// A mark its leaf leaves out leaves its children to its parent.
function visitMark<TData>(
  w: DraftWalk<TData>, n: SvgGroupNode, own: SvgLeafNode, kids: SvgGroupNode | undefined, more: readonly SvgNode[],
  parentId: string | null, k: number, from: Takes, takes: TakesNow, empty = false,
): SvgDraftPose | null {
  const through = takesThrough(n, from, k);
  const pose = visitNode(w, own, parentId, k, through);
  const mark = pose === null ? null : w.drafts.at(-1) as MarkDraft<TData>;
  const under = mark?.id ?? parentId;
  if (mark && n.hidden) mark.hidden = true;
  if (mark && kids?.boolean) mark.boolean = kids.boolean;
  const inner = mark ? innerTakes(w, n, own, mark, through, takes, k) : through;
  const at = w.drafts.length;
  const poses = [pose];
  if (kids) poses.push(...visitMarkKids(w, kids, mark, under, k, inner, more.length > 0));
  for (const c of more) poses.push(visitNode(w, c, under, k, inner));
  if (!mark && n.hidden) hideUnder(w, at, under);
  if (!empty) return unionAabb(poses);
  // An empty result has no box of its own, so the mark takes its operands'.
  const box = unionAabb(poses.slice(1));
  if (mark && box) mark.pose = box;
  return box;
}

/** What the children of `mark`, drafted from `own`, can take from it: what the file gives them to, less a paint
 *  `options.leaf` changed. */
function innerTakes<TData>(
  w: DraftWalk<TData>, n: SvgGroupNode, own: SvgLeafNode, mark: MarkDraft<TData>, through: Takes, takes: TakesNow, k: number,
): Takes {
  const ownK = k * (own.opacity ?? 1);
  const from = markTakes(n, own, takes, ownK);
  if (!w.options.leaf) return from;
  const asRead = leafDraft(own, takesOf(own, through, ownK), ownK).data;
  const held = mark.data as SvgKitLeafData | null | undefined;
  const kept = (paint: 'fill' | 'stroke'): boolean => from[paint] !== undefined && deepEqual(held?.[paint], asRead[paint]);
  return { ...(kept('fill') ? { fill: ownK } : {}), ...(kept('stroke') ? { stroke: ownK } : {}) };
}

/** Draft what a mark's inner `<g>` holds, under the mark. Its clip is the mark's, but where the mark has `copies` or is left
 *  out: a mark's clip cuts all it holds and a copy is drawn outside this one, so the `<g>` is then a clipping group. */
function visitMarkKids<TData>(
  w: DraftWalk<TData>, kids: SvgGroupNode, mark: MarkDraft<TData> | null, under: string | null, k: number, inner: Takes, copies: boolean,
): (SvgDraftPose | null)[] {
  const kk = k * (kids.opacity ?? 1);
  if (kids.clip && !kids.boolean && (copies || !mark)) return [w.fades.under(kids, () => visitGroup(w, kids, null, under, kk, takesOf(kids, inner, kk)))];
  if (mark && kids.clip) mark.clip = 'outline';
  const at = w.drafts.length;
  const below = takesThrough(kids, inner, kk);
  const poses = w.fades.under(kids, () => kids.children.map((c) => visitNode(w, c, under, kk, below)));
  if (kids.hidden && !kids.boolean) hideUnder(w, at, under);
  return poses;
}

/** Hide each draft from `at` on that is directly under `under`: a hidden container drafted as nothing hides them itself. */
function hideUnder<TData>(w: DraftWalk<TData>, at: number, under: string | null): void {
  for (const d of w.drafts.slice(at)) if (d.parentId === under) d.hidden = true;
}
