/**
 * Parse an SVG file into **native scene nodes** — path/text leaves under
 * containers that mirror the source `<g>` structure — instead of the default
 * single embedded-image node.
 *
 * Leaf data targets the kit's built-in painters. Poses are world AABBs, which
 * an inserter makes local to their containers' frames, and
 * the renderer rebases stored geometry into the pose box, so placement and
 * fit-clamping operate on poses alone and never rewrite path coordinates.
 * Stroke widths, dashes, font sizes, and letter spacing live in data, so
 * they take the clamp separately.
 */
import type { ParseResult, SvgAnimatedFrom, SvgGroupNode, SvgNode } from '../types';
import { withTransformsBaked } from '../geometry/bakeTransforms';
import type { SvgKitLeafData } from '../export/fromKit';
import { NO_TAKES } from './draftTakes';
import type { BooleanShapeOp, NodeClip, PathEffect } from '@weasel-js/core';
import type { Path } from '@weasel-js/geom';
import type { SvgDraftPose } from './draftPose';
import { createFadeWalk, type DraftFade } from './draftFades';
import { leafPusher } from './draftLeaf';
import { visitNode, type DraftWalk } from './draftWalk';
import { linkEffectSources } from './draftSceneMeta';
import { isBackgroundNode } from '../meta/sceneMetaPages';
import type { SvgDraftFields } from '../meta/sceneMetaFields';

export { fillDataFromSvg, strokeDataFromSvg } from './draftPaint';

/** A live path effect a group was written for: the effect, and the leaf drafts it derives from, in the
 *  order its kind reads them, or `null` when the document holds one of them as no leaf. */
export interface SvgDraftEffect {
  effect: PathEffect;
  sources: readonly string[] | null;
}

/**
 * One node the unpack wants the scene to materialize, in parent-before-child
 * order (a draft's `parentId` always names an earlier draft, or `null` for
 * roots). `hidden` is the source node's, for the caller to map onto whatever
 * it hides a node with.
 *
 * A group's `data` is empty unless its `<g>` is clipped. A clipped one declares
 * `clip: 'outline'` and holds the clip as an unpainted path,
 * `{ path, fill: null }`, which is the outline a group clips to; its `pose` is
 * the clip's box rather than its children's, in the turn or frame the file states for the group. A mark declares a clip only when
 * it is read from a `<g>` `options.mark` claims.
 *
 * `source` is the id of the element a draft was lowered from, where it has one. A leaf, or a group
 * with a `background` or `border`, that an opacity animation in the parsed `clip` reaches
 * carries `fade`: what `svgClipBinder` needs to fade it again. A leaf whose paint an animated element moves carries `animatedFrom`.
 * `locked`, `page`, `effect`, and the fields of {@link SvgDraftFields} come from the scene vocabulary (`wzs`): a node written locked, a
 * root written in a page's group, which names that page's id, and a group written for a live path effect.
 */
export type SvgSceneDraft<TData = Record<string, unknown>> = SvgDraftFields & {
  /** Set on a child of a path effect's node, which stays when the effect opens live: its parent's other children are what the effect was drawn as. */
  besideEffect?: true;
} & (
  | {
    kind: 'group'; id: string; parentId: string | null; pose: SvgDraftPose; data: SvgKitLeafData; clip?: NodeClip; hidden?: true;
    source?: string; fade?: DraftFade; animatedFrom?: SvgAnimatedFrom; locked?: true; page?: string;
    /** The id of the element this group only clips the draft of (`SvgGroupNode.standsFor`), which moves as one with it. */
    standsFor?: string;
    /** The id of the element whose animated `display` shows and hides this group (`SvgGroupNode.shownBy`). */
    shownBy?: string;
    /** The live path effect this group shows the paths of (`wzs:effect`). */
    effect?: SvgDraftEffect;
  }
  | {
    kind: 'mark'; id: string; parentId: string | null; pose: SvgDraftPose; data: TData; clip?: NodeClip; hidden?: true;
    source?: string; fade?: DraftFade; animatedFrom?: SvgAnimatedFrom; locked?: true; page?: string;
    /** The source shape's `unbaked` geometry, which a singular animated transform above it moves. */
    unbaked?: Path;
    /** The source text's or image's `unbaked` pose, moved the same way. */
    unbakedPose?: SvgDraftPose;
    /** A boolean group of the drafts under it, as `svgNodesFromKit` writes one: give it core's
     *  `booleanGroupFields()` and this as `data.boolean`. Its data's `path` is the result as the
     *  file drew it, which the derivation replaces. */
    boolean?: BooleanShapeOp;
  });

/** A leaf `SvgNode`: everything but a group. */
export type SvgLeafNode = Exclude<SvgNode, SvgGroupNode>;

/** Options for {@link svgNodesToKitDrafts}. */
export interface SvgNodesToKitDraftsOptions<TData> {
  /** Lower a leaf yourself, from the kit data the default writes for it and
   *  the node it came from — for data shaped other than the kit painters', or
   *  metadata the document carries. `null` leaves it out. A text node with a
   *  background (a `<g>` marked `textFrame`) is one leaf, its source the text
   *  with the `<g>`'s `meta`: its edge and shadow are drawn shapes SVG has no
   *  word for, which only the document's own metadata can carry back. */
  leaf?(id: string, draft: { pose: SvgDraftPose; data: SvgKitLeafData }, source: SvgLeafNode): TData | null;
  /** Keep a group that draws nothing, which is otherwise dropped — for one
   *  whose metadata means something with no children under it. It is drafted
   *  with its clip's box, or a zero box at the origin. */
  keepEmpty?(source: SvgGroupNode): boolean;
  /** Whether a `<g>` is a mark with children, as `svgNodesFromKit`'s `mark`
   *  option writes one: its first element is drafted as the mark, the
   *  children of the `<g>` after it as the mark's, hidden where that `<g>` is,
   *  with its clip as the mark's `clip: 'outline'`, and anything after that,
   *  such as baked copies, as the mark's further children. With such further
   *  children a clipped inner `<g>` is drafted as a clipping group under the
   *  mark instead, since the mark's own clip would cut them too. A clip on the
   *  claimed `<g>` itself clips the mark as a group around it. A first element
   *  that is a group is a framed text, drafted as that text, or else the group
   *  the rest are put under, its inner `<g>`'s clip a group of its own. A `<g>` whose
   *  first element is a clipped group of parts, or whose second is there and is not a group, is a
   *  group, and so is one whose first element is hidden while a later one
   *  shows; one holding a single element is a childless mark. Default:
   *  a `<g>` marked `wzs:role="mark"`. */
  mark?(source: SvgGroupNode): boolean;
  /** Draft a page's `<g>` as a group clipped to the page, for a scene that does
   *  not have the document's pages. By default it is no draft, since the
   *  page node it reopens onto clips what is on it. */
  pageGroups?: boolean;
  /** Hears what of a node a kit node has no field for, once each: an image's `sampling`. */
  onWarn?(message: string): void;
}

/**
 * Walk an `SvgNode[]` tree and emit a flat, parent-before-child list of
 * {@link SvgSceneDraft}s. Each `<g>` becomes a container whose pose is the
 * union AABB of its descendants, or its clip's box when it has one; leaves
 * carry kit-painter-native data. Empty groups are dropped unless
 * `options.keepEmpty` keeps them, and so is a group holding only those.
 *
 * A stroke keeps the document's own markers in its data (`MarkerRef`'s
 * `drawing`), so they last as long as the nodes do and register nothing.
 * Containers carry no opacity, so an element or group `opacity` is multiplied
 * into the paints of every leaf under it, and of its own box. Nor do they carry a transform: a
 * group's `transform` is baked into what it holds, as `parseSvg` bakes one,
 * except over a stroked path it skews or scales unevenly, which keeps it as
 * its pose's `rotation` and `transform` so its stroke stretches with it.
 *
 * `nextId` is handed the node each id is for. `options.leaf` replaces a leaf's
 * data; a group whose leaves it all leaves out is dropped like an empty one.
 * A boolean group `svgNodesFromKit` wrote is drafted as a mark with `boolean`,
 * its operands under it and shown. A text node with a background that
 * `svgLeafFromKit` wrote is drafted as that one text leaf, with `background`,
 * `padding`, and `overflow: 'clip'` where it clips.
 *
 * It reads the scene vocabulary (`wzs`) the document export writes: a leaf's
 * corners, generator, frame edge, shadow, and minimum size, and its name
 * (`label`) land in its data, before `options.leaf` sees it; a group's name lands
 * in its data, and its lock and live path effect on the draft, the effect's
 * sources linked to the drafts of the leaves the file names. A page's group is
 * no draft, unless `options.pageGroups` asks for one: each draft put in its place
 * names the page as `page`, and a page's background is left out. A group for an effect is kept with nothing under it.
 */
export function svgNodesToKitDrafts<TData = Record<string, unknown>>(
  input: ParseResult | readonly SvgNode[],
  nextId: (source: SvgNode) => string,
  options: SvgNodesToKitDraftsOptions<TData> = {},
): SvgSceneDraft<TData>[] {
  const nodes = withTransformsBaked(isNodeList(input) ? input : input.nodes);
  const drafts: SvgSceneDraft<TData>[] = [];
  const fades = createFadeWalk(isNodeList(input) ? undefined : input.clip);
  const walk: DraftWalk<TData> = { drafts, nextId, options, fades, pushLeaf: leafPusher(drafts, nextId, options, fades) };
  for (const n of nodes) if (!isBackgroundNode(n)) visitNode(walk, n, null, 1, NO_TAKES);
  linkEffectSources(drafts);
  return drafts;
}

function isNodeList(input: ParseResult | readonly SvgNode[]): input is readonly SvgNode[] {
  return Array.isArray(input);
}
