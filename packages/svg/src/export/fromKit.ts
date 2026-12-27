/**
 * The kit-to-SVG direction: a scene's tree back to `SvgNode`s, the inverse of
 * `svgNodesToKitDrafts`. Each leaf is written by `svgLeafFromKit`, or by the
 * painter of the app's own that draws it.
 */
import { clipOutline, definesFrame, nodeShapesOf, type NodeClip, type Path, type NodeShapes } from '@weasel-js/core';
import { groupPaintFromKit, markInherits, NO_UP_PAINT, paintBelow, resolvedData, type SvgKitInherited } from './kitInherits';
import { painterLeafFromKit, sayVertexColors, warnOncePerCall } from './painterLeaf';
import type { SvgKitPose } from './kitPaint';
import type { Matrix, SvgGroupNode, SvgNode } from '../types';
import { asBooleanLeaf, booleanGroupSvg, derivedPathIn } from '../meta/booleanGroup';
import { groupBoxLeaf, svgLeafFromKit, type SvgKitLeafData } from './kitLeaf';

export { svgImageFromKit, svgLeafFromKit, type SvgKitLeafData } from './kitLeaf';
export { svgPaintFromKit, svgStrokeFromKit, type SvgKitPose } from './kitPaint';
export type { SvgKitInherited } from './kitInherits';

/** One node as {@link svgNodesFromKit} reads it. */
export interface SvgKitTreeNode {
  kind: string;
  data: unknown;
  pose: SvgKitPose;
  /** The node's parent, whose paint it inherits where a walk starts below it; null or absent at the top. */
  parent?: string | null;
  /** The kit's `SceneNode.hidden`: written with `display="none"`, which
   *  `parseSvg(…, { keepHidden: true })` reads back as `hidden`. */
  hidden?: boolean;
  /** The kit's `SceneNode.clip`: `'outline'` writes the node's children
   *  clipped to its outline, as core's `clipOutline` reads it. */
  clip?: NodeClip;
  /** The kit's `SceneNode.clipFromPose`, which a page clips with: the
   *  node's children are written clipped to what it returns, ahead of `clip`. */
  clipFromPose?(pose: SvgKitPose): Path | null;
  /** The node's copies, as the kit's `SceneNode.copiesFromPose` draws them:
   *  each is written as a transformed group of its children. */
  copiesFromPose?(pose: SvgKitPose, node: never): readonly Matrix[] | null;
  /** The kit's `SceneNode.consumesChildren`: a boolean group, written as the
   *  path it derives then a hidden `<g>` of its children (`SvgGroupNode.boolean`). */
  consumesChildren?: boolean;
}

/** The read side of a scene that {@link svgNodesFromKit} walks. A kit
 *  `Scene` is one as it stands. With `composition`, a node's pose is stored in
 *  the frame of the nearest container above it that defines one, as a scene's
 *  is; without, every pose is world. */
export interface SvgKitTree<TId extends string = string> {
  readonly roots: readonly TId[];
  childrenOf(id: TId): readonly TId[];
  get(id: TId): SvgKitTreeNode | undefined;
  readonly composition?: { compose(parent: never, child: never): unknown };
  /** The path a node derives, in the frame its children are stored in. A kit
   *  `Scene` needs none: its document is read for it. */
  derivedPathOf?(id: TId): Path | null;
}

/** Options for {@link svgNodesFromKit}. */
export interface SvgNodesFromKitOptions<TId extends string = string> {
  /** Walk these ids, in this order, instead of the tree's roots. */
  roots?: readonly TId[];
  /** `false` leaves a node out, with everything under it. `'children'` leaves out only what is its own: what is
   *  under it is written in its place, in its clip and in each copy it draws, as a node on a hidden layer is drawn.
   *  A node that consumes its children is left out either way. */
  include?(id: TId): boolean | 'children';
  /** Lower a leaf yourself; `null` leaves it out, and `undefined` writes the
   *  default: for a node a painter of the app's own draws (`registerNodeShape`),
   *  the path commands that painter returns; for any other, {@link svgLeafFromKit}
   *  with its `'inherit'` fields resolved.
   *  `inherited` is what the leaf's `'inherit'` fields resolve to; write those
   *  as these, and the walk marks the result as inheriting where SVG's
   *  cascade can carry them. */
  leaf?(id: TId, node: SvgKitTreeNode, inherited: SvgKitInherited): SvgNode | null | undefined;
  /** Decorate the `<g>` written for a scene group, e.g. with `meta`. */
  group?(id: TId, group: SvgGroupNode): SvgGroupNode;
  /** Decorate what a mark's own drawing is written as, however it was written — by
   *  default, by a painter, or by `leaf` — e.g. with its `id` and `meta`. For a mark
   *  with children it is the element the `<g>` holds first, not the `<g>`. */
  stamp?(id: TId, written: SvgNode): SvgNode;
  /** Decorate the `<g>` written for a mark with children, so a reader can
   *  tell it from a group: `svgNodesToKitDrafts`'s `mark` option reads one
   *  back. Given, the `<g>` holds the mark's own element, then one `<g>` of its
   *  children carrying the mark's clip, then a transformed `<g>` of that for
   *  each copy; a mark whose children are all left out holds its own element
   *  alone. Not called for a mark whose own element is itself a group, or that
   *  draws nothing. */
  mark?(id: TId, group: SvgGroupNode): SvgGroupNode;
  /** Hears what a painter of the app's own drew that SVG cannot hold — a text,
   *  image or shader command, a group's effects — once per kind per call.
   *  Without it each kind is said once with `console.warn`. */
  onWarn?(message: string): void;
  /** The painters a node of the app's own is drawn with. Default `nodeShapesOf(tree)`: a scene's
   *  own, which `<SceneCanvas>` installs its presets' painters in, ahead of `defaultNodeShapes`. */
  shapes?: NodeShapes;
}

/**
 * Walk a scene's tree into `SvgNode`s ready for `serializeSvg`: a group
 * becomes a `<g>` of its children, in z-order, drawing nothing of its own; a
 * mark is written by {@link svgLeafFromKit}, or as the commands its painter
 * returns when that is one of the app's own, unless `options.leaf` says
 * otherwise; a mark with children is a `<g>` holding that element and then
 * its children, or one `<g>` of them when `options.mark` decorates it. A hidden
 * node is written hidden, with its subtree as it is.
 */
export function svgNodesFromKit<TId extends string>(
  tree: SvgKitTree<TId>,
  options: SvgNodesFromKitOptions<TId> = {},
): SvgNode[] {
  const { include, leaf, group, mark, stamp } = options;
  const warn = warnOncePerCall(options.onWarn);
  const shapes = options.shapes ?? nodeShapesOf(tree);
  const composition = tree.composition;
  // Called on its owner: a composition may read its own settings through `this`.
  const compose = composition
    ? (parent: SvgKitPose, child: SvgKitPose): SvgKitPose => composition.compose(parent as never, child as never) as SvgKitPose
    : undefined;
  // `frame`: the world pose of the frame `id` is stored in, null at the top. `carried`: whether a `<g>`
  // written above holds `up`, which is false at the top of a walk that starts below the tree's top, and
  // under a container written as its children alone.
  const emit = (id: TId, up: SvgKitInherited, frame: SvgKitPose | null, carried: boolean): SvgNode[] => {
    const stored = tree.get(id);
    const written = stored !== undefined && (include ? include(id) : true);
    if (stored === undefined || written === false) return [];
    const node = compose && frame ? { ...stored, pose: compose(frame, stored.pose) } : stored;
    const own = definesFrame(node as { dependsOn?: unknown; derivePose?: unknown }) ? node.pose : frame;
    const whole = written === 'children' ? null : lower(id, node, up, own, carried);
    const out = written === 'children' ? childrenOnly(id, node, up, own) : whole === null ? [] : [whole];
    return node.hidden === true ? out.map((n) => ({ ...n, hidden: true })) : out;
  };
  /** What is under `id`, emitted afresh for each copy: a node object is never shared by two groups. */
  const emitUnder = (id: TId, below: SvgKitInherited, frame: SvgKitPose | null, carried: boolean): SvgNode[] =>
    tree.childrenOf(id).flatMap((c) => emit(c, below, frame, carried));
  const clipOf = (node: SvgKitTreeNode): Path | undefined => (node.clipFromPose
    ? node.clipFromPose(node.pose)
    : node.clip === 'outline' ? clipOutline(node as never, node.pose, undefined, shapes) : null) ?? undefined;
  const copiesOf = (node: SvgKitTreeNode): readonly Matrix[] => node.copiesFromPose?.(node.pose, node as never) ?? [];
  /** What `node` shows of its children where nothing of its own is written. */
  const childrenOnly = (id: TId, node: SvgKitTreeNode, up: SvgKitInherited, frame: SvgKitPose | null): SvgNode[] => {
    if (node.consumesChildren === true) return [];
    const clip = clipOf(node);
    const below = paintBelow(node.data as SvgKitLeafData | null, up);
    const content = (): SvgNode[] => {
      const children = emitUnder(id, below, frame, false);
      return clip && children.length > 0 ? [{ kind: 'group', children, clip }] : children;
    };
    const authored = content();
    if (authored.length === 0) return [];
    return [...authored, ...copiesOf(node).map((transform): SvgGroupNode => ({ kind: 'group', transform, children: content().map(asCopy) }))];
  };
  /** `id`'s ancestors, outermost first. */
  const ancestorsOf = (id: TId): SvgKitTreeNode[] => {
    const chain: SvgKitTreeNode[] = [];
    const seen = new Set<string>([id]);
    let at = (tree.get(id)?.parent ?? null) as TId | null;
    while (at !== null && !seen.has(at)) {
      seen.add(at);
      const n = tree.get(at);
      if (!n) break;
      chain.unshift(n);
      at = (n.parent ?? null) as TId | null;
    }
    return chain;
  };
  // A walk that starts below the top starts in the frame its first id is stored in, and under the paint it inherits there.
  const frameAbove = (chain: readonly SvgKitTreeNode[]): SvgKitPose | null => {
    if (!compose) return null;
    let frame: SvgKitPose | null = null;
    for (const n of chain) {
      const pose: SvgKitPose = frame ? compose(frame, n.pose) : n.pose;
      if (definesFrame(n as { dependsOn?: unknown; derivePose?: unknown })) frame = pose;
    }
    return frame;
  };
  const paintAbove = (chain: readonly SvgKitTreeNode[]): SvgKitInherited => {
    let up = NO_UP_PAINT;
    for (const n of chain) up = paintBelow(n.data as SvgKitLeafData | null, up);
    return up;
  };
  const lower = (id: TId, stored: SvgKitTreeNode, up: SvgKitInherited, frame: SvgKitPose | null, carried: boolean): SvgNode | null => {
    const booleans = stored.consumesChildren === true;
    const node = booleans
      ? asBooleanLeaf(stored, derivedPathIn(tree, id), (box) => (compose && frame ? compose(frame, box) : box))
      : stored;
    const own = node.data as SvgKitLeafData | null;
    const isGroup = node.kind === 'group';
    const custom = isGroup ? null : leaf?.(id, node, up);
    const painted = isGroup || custom !== undefined ? undefined : painterLeafFromKit(node, up, warn, shapes);
    const data = isGroup || painted !== undefined || custom !== undefined ? null : resolvedData(own ?? {}, up);
    for (const d of isGroup ? [{ stroke: own?.stroke }, { stroke: own?.border }] : [data]) sayVertexColors(warn, d as { vertexColors?: unknown; stroke?: unknown } | null);
    const drawn = isGroup ? null : painted !== undefined ? painted : markInherits(
      custom !== undefined ? custom : svgLeafFromKit(data!, node.pose), own ?? {}, carried ? up : NO_UP_PAINT, node.pose,
    );
    const self = drawn && stamp ? stamp(id, drawn) : drawn;
    if (!isGroup && tree.childrenOf(id).length === 0) return self;
    const below = paintBelow(own, up);
    const emitChildren = () => emitUnder(id, below, frame, true);
    const clip = clipOf(node);
    const copies = copiesOf(node);
    const content = (): SvgGroupNode => ({ kind: 'group', children: emitChildren(), ...(clip ? { clip } : {}) });
    const paint = groupPaintFromKit(own, up, below, node.pose, carried);
    if (booleans) {
      const g = booleanGroupSvg(self, emitChildren(), own, paint);
      return mark ? mark(id, g) : g;
    }
    // The clip travels with each copy, so it goes inside the transform.
    const copied = (): SvgGroupNode[] => copies.map((transform) => ({ kind: 'group', transform, children: [asCopy(content())] }));
    const withCopies = (g: SvgGroupNode): SvgGroupNode => (copies.length === 0 ? g : { kind: 'group', children: [g, ...copied()] });
    if (isGroup) {
      const box = groupBoxLeaf(own, node.pose);
      // The paint goes on the group holding the copies, so a child that inherits it does in every copy.
      const g: SvgGroupNode = box ? { kind: 'group', children: [box, withCopies(content())], ...paint, groupBox: true }
        : copies.length === 0 ? { ...content(), ...paint } : { kind: 'group', children: [content(), ...copied()], ...paint };
      return group ? group(id, g) : g;
    }
    if (mark && self && self.kind !== 'group') {
      const kids = content();
      return mark(id, { kind: 'group', children: kids.children.length === 0 ? [self] : [self, kids, ...copied()], ...paint });
    }
    const inner = withCopies(content());
    const parts = clip || copies.length > 0 ? [inner] : inner.children;
    return { kind: 'group', children: self ? [self, ...parts] : parts, ...paint };
  };
  const out: SvgNode[] = [];
  for (const id of options.roots ?? tree.roots) {
    const chain = ancestorsOf(id);
    out.push(...emit(id, paintAbove(chain), frameAbove(chain), false));
  }
  nameCopies(out);
  return out;
}

/** `n` as a node of a copy: each node in it that is named names, as `copyOf`, the authored node it repeats. A copy
 *  is emitted afresh, so nothing here is shared with the authored branch. */
function asCopy<T extends SvgNode>(n: T): T {
  const marked = n.id === undefined ? n : { ...n, copyOf: n.copyOf ?? n.id };
  return marked.kind === 'group' ? { ...marked, children: marked.children.map(asCopy) } : marked;
}

/** Give each node of a copy an id of its own, `<source>-copy<n>`, clear of every other id written: SVG holds an id
 *  once, and a reference to a repeated one is ambiguous. */
function nameCopies(nodes: readonly SvgNode[]): void {
  const used = new Set<string>();
  const copies: SvgNode[] = [];
  const visit = (n: SvgNode): void => {
    if (n.copyOf !== undefined) copies.push(n);
    else if (n.id !== undefined) used.add(n.id);
    if (n.kind === 'group') n.children.forEach(visit);
  };
  nodes.forEach(visit);
  const counts = new Map<string, number>();
  for (const n of copies) {
    const source = n.copyOf!;
    let k = counts.get(source) ?? 0;
    let id: string;
    do {
      id = `${source}-copy${++k}`;
    } while (used.has(id));
    counts.set(source, k);
    used.add(id);
    n.id = id;
  }
}
