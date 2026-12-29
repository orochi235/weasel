/**
 * The walk `svgNodesToKitDrafts` makes over an `SvgNode` tree: each node visited under the opacity and the
 * paint its containers hand down, drafted parent before child.
 */
import { unionAabb } from '@weasel-js/core';
import { deepEqual } from '@weasel-js/registry';
import type { SvgKitLeafData } from '../export/fromKit';
import type { SvgGroupNode, SvgNode, SvgPathNode } from '../types';
import { groupTakes, markTakes, NO_TAKES, takesOf, takesThrough, type Takes } from './draftTakes';
import { framedTextDraft, type FramedTextReading } from '../text/framedText';
import { fadeDataBy } from '../paint/fadePaint';
import { outlineIn } from '../geometry/framedPath';
import type { SvgDraftPose } from './draftPose';
import type { FadeWalk } from './draftFades';
import { boxOfPath, boxPaint, containerPaint, leafDraft, leafPose, type leafPusher, NO_INHERIT } from './draftLeaf';
import { sceneMetaOf } from '../meta/sceneMeta';
import { fieldsOf, groupPoseOf } from '../meta/sceneMetaFields';
import { isBackgroundNode } from '../meta/sceneMetaPages';
import { clippedAround, isClippedAround, readingOf, type GroupReading, type MarkParts } from './draftReading';
import { holdsEffect, sceneGroupFields } from './draftSceneMeta';
import type { SvgLeafNode, SvgNodesToKitDraftsOptions, SvgSceneDraft } from './unpack';

/** What a walk writes to and reads from as it goes. */
export interface DraftWalk<TData> {
  drafts: SvgSceneDraft<TData>[];
  nextId: (source: SvgNode) => string;
  options: SvgNodesToKitDraftsOptions<TData>;
  fades: FadeWalk;
  pushLeaf: ReturnType<typeof leafPusher<TData>>;
  measure?: {
    known: WeakMap<SvgNode, SvgDraftPose | null>;
    bake(n: SvgGroupNode): SvgNode;
    group(n: SvgGroupNode, content: SvgDraftPose | null, fallback: SvgDraftPose | null): void;
  };
}

type GroupDraft<TData> = Extract<SvgSceneDraft<TData>, { kind: 'group' }>;
type MarkDraft<TData> = Extract<SvgSceneDraft<TData>, { kind: 'mark' }>;
type TakesNow = { fill: boolean; stroke: boolean };

/**
 * Draft `n` and what it holds, returning the pose it was drafted with, so a parent container can union
 * its children's axis-aligned boxes; null for empty groups. `inherited` is the product of the enclosing
 * groups' opacities, and `from` what a child that sets no paint can take from its container as `'inherit'`.
 */
export function visitNode<TData>(w: DraftWalk<TData>, n: SvgNode, parentId: string | null, inherited: number, from: Takes): SvgDraftPose | null {
  if (w.measure) {
    if (n.kind !== 'group') {
      const leaf = n;
      return w.pushLeaf(leaf, parentId, () => ({ pose: leafPose(leaf), data: {} }), inherited);
    }
    const known = w.measure.known.get(n);
    if (known !== undefined) return known;
    if (n.transform) n = w.measure.bake(n);
  }
  if (n.kind !== 'group') {
    const k = inherited * (n.opacity ?? 1);
    return w.fades.under(n, () => w.pushLeaf(n, parentId, () => leafDraft(n, takesNow(w, n, from, k)), k));
  }
  const reading = readingOf(n, w.options.mark);
  if (!isClippedAround(n, reading)) return visitRead(w, n, reading, parentId, inherited, from);
  // `n`'s opacity is counted inside alone, where `visitRead` enters its fade.
  const { around, inner } = clippedAround(n);
  return visitGroup(w, around, null, parentId, inherited, takesNow(w, around, from, inherited),
    (_child, id, below) => visitRead(w, inner, reading, id, inherited, below));
}

/** What `n` takes now. One an animation fades or repaints holds its paint, since the container's would not change with it. */
const takesNow = <TData>(w: DraftWalk<TData>, n: SvgNode, from: Takes, k: number): TakesNow =>
  (Object.keys(w.fades.now.by).length > 0 || n.animatedFrom ? NO_INHERIT : takesOf(n, from, k));

function visitRead<TData>(
  w: DraftWalk<TData>, n: SvgGroupNode, reading: GroupReading, parentId: string | null, inherited: number, from: Takes,
): SvgDraftPose | null {
  const k = inherited * (n.opacity ?? 1);
  return w.fades.under(n, () => {
    if (reading.as === 'text') return visitFramedText(w, n, reading.text, parentId, k);
    if (reading.as === 'page') return visitPage(w, n, reading.page, parentId, k, from);
    if (reading.as === 'mark') return visitMark(w, n, reading, parentId, k, from, takesNow(w, n, from, k));
    const boxed = reading.as === 'group' ? reading.boxed : null;
    const group = boxed?.group ?? n;
    return visitGroup(w, group, boxed, parentId, k, takesNow(w, group, from, k));
  });
}

type VisitChild = (child: SvgNode, parentId: string, below: Takes) => SvgDraftPose | null;

function visitGroup<TData>(
  w: DraftWalk<TData>, n: SvgGroupNode, boxed: { box: SvgPathNode; pose: SvgDraftPose } | null,
  parentId: string | null, k: number, takes: TakesNow,
  visitChild: VisitChild = (c, id, below) => w.measure && c.kind !== 'group' ? leafPose(c) : visitNode(w, c, id, k, below),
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
  const below = groupTakes(n, takes, k);
  const acc = unionAabb(n.children.map((c) => visitChild(c, draft.id, below)));
  // A painted box is where the file draws it (`groupBoxParts`), whatever its scene metadata states.
  const boxPose = boxed?.pose ?? null;
  const fallback = () => boxPose ?? (n.clip && acc ? boxOfPath(n.clip) : acc);
  w.measure?.group(n, acc, fallback());
  const pose = boxPose ?? groupPoseOf(n, acc) ?? fallback();
  if (!pose) {
    // Nothing beneath has a box, so any draft beneath is a kept empty group.
    const kept = w.drafts.length > at + 1 || (w.options.keepEmpty?.(n) ?? false) || holdsEffect(n);
    if (!kept) w.drafts.splice(at, 1);
    if (!kept || !n.clip) return null;
    draft.pose = boxOfPath(n.clip);
    return draft.pose;
  }
  const outline = n.clip ? outlineIn(n.clip, pose) : null;
  if (outline) draft.data.path = outline.path;
  draft.pose = outline?.pose ?? pose;
  if (!w.measure) {
    const paint = (): SvgKitLeafData => ({ ...containerPaint(n, takes, draft.pose), ...(boxed ? boxPaint(boxed.box, draft.pose) : {}) });
    Object.assign(draft.data, fadeDataBy(paint(), k));
    const fade = boxed ? w.fades.fadeOf(n, paint) : undefined;
    if (fade) draft.fade = fade;
  }
  return boxPose && !n.clip ? unionAabb([boxPose, acc]) : draft.pose;
}

/** A page's group: no draft of its own, unless `pageGroups` asks for one, and each draft put directly in its place is on that page. */
function visitPage<TData>(w: DraftWalk<TData>, n: SvgGroupNode, page: string, parentId: string | null, k: number, from: Takes): SvgDraftPose | null {
  const at = w.drafts.length;
  const drawn = n.children.filter((c) => !isBackgroundNode(c));
  const pose = w.options.pageGroups
    ? visitGroup(w, { ...n, children: drawn }, null, parentId, k, takesNow(w, n, from, k))
    : unionAabb(drawn.map((c) => visitNode(w, c, parentId, k, takesThrough(n, from, k))));
  for (const d of w.drafts.slice(at)) if (d.parentId === parentId) d.page = page;
  if (n.hidden && !w.options.pageGroups) hideUnder(w, at, parentId);
  return pose;
}

function visitFramedText<TData>(w: DraftWalk<TData>, n: SvgGroupNode, reading: FramedTextReading, parentId: string | null, k: number): SvgDraftPose | null {
  const source: SvgLeafNode = {
    ...reading.parts.text, ...(n.meta ? { meta: n.meta } : {}), ...(n.hidden ? { hidden: true } : {}), ...(n.id !== undefined ? { id: n.id } : {}),
    ...(n.animatedFrom ? { animatedFrom: n.animatedFrom } : {}),
  };
  const { edge, shadow } = reading;
  return w.pushLeaf(source, parentId, () => {
    const { pose, data } = framedTextDraft(reading.parts);
    return { pose, data: { ...data, ...(edge ? { edge } : {}), ...(shadow ? { shadow } : {}) } };
  }, k);
}

// A mark with children as `svgNodesFromKit`'s `mark` option writes one.
// A mark its leaf leaves out leaves its children to its parent.
function visitMark<TData>(
  w: DraftWalk<TData>, n: SvgGroupNode, { own, leaf, kids, more, empty }: MarkParts, parentId: string | null, k: number, from: Takes, takes: TakesNow,
): SvgDraftPose | null {
  const through = takesThrough(n, from, k);
  const first = w.drafts.length;
  const pose = visitNode(w, own, parentId, k, through);
  // An own element of several parts drafts its group first, which stands for the mark.
  const mark = w.drafts[first] ?? null;
  const under = mark?.id ?? parentId;
  if (mark && n.hidden) mark.hidden = true;
  if (mark?.kind === 'mark' && kids?.boolean) mark.boolean = kids.boolean;
  const inner = !mark ? through : leaf && mark.kind === 'mark' ? innerTakes(w, n, leaf, mark, through, takes, k) : NO_TAKES;
  const at = w.drafts.length;
  const poses = [pose];
  if (kids) poses.push(...visitMarkKids(w, kids, mark, under, k, inner, more.length > 0));
  for (const c of more) poses.push(visitNode(w, c, under, k, inner));
  if (!mark && n.hidden) hideUnder(w, at, under);
  if (mark?.kind === 'group' && mark.effect) for (const d of w.drafts.slice(at)) if (d.parentId === under) d.besideEffect = true;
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
  const asRead = fadeDataBy(leafDraft(own, takesOf(own, through, ownK)).data, ownK);
  const held = mark.data as SvgKitLeafData | null | undefined;
  const kept = (paint: 'fill' | 'stroke'): boolean => from[paint] !== undefined && deepEqual(held?.[paint], asRead[paint]);
  return { ...(kept('fill') ? { fill: ownK } : {}), ...(kept('stroke') ? { stroke: ownK } : {}) };
}

/** Draft what a mark's inner `<g>` holds, under the mark. Its clip is the mark's, but where the mark has `copies`, is left
 *  out, or is a group of its own parts: a clip cuts all its node holds, those parts and copies too, so the `<g>` is then a clipping group. */
function visitMarkKids<TData>(
  w: DraftWalk<TData>, kids: SvgGroupNode, mark: SvgSceneDraft<TData> | null, under: string | null, k: number, inner: Takes, copies: boolean,
): (SvgDraftPose | null)[] {
  const kk = k * (kids.opacity ?? 1);
  if (kids.clip && !kids.boolean && (copies || mark?.kind !== 'mark')) return [w.fades.under(kids, () => visitGroup(w, kids, null, under, kk, takesOf(kids, inner, kk)))];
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
