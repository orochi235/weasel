# What is drawn: one set of rules, three traversals

For whoever changes how the scene is painted, picked, measured or exported, and for the maintainer deciding whether to
build this. Answers: why other readers keep disagreeing with the painter, and what they should share.

Status: approved, its questions ruled (Mike, 2026-12-15). The migration table says what has landed. Every statement about current behavior was read from the source
at `0f26843f71`; nothing was run.

Paths starting `canvas/`, `core/` or `interactions/` are under `packages/core/src/`.

## Verdict

The starting hypothesis was one walk that yields drawn items (node, pose, clip, copy, rung) for every reader. **That is
the wrong shape.** Paint, picking and bounds need different traversals, for reasons under "Alternatives". What they
should share is the rules a traversal applies at each node.

Two things do follow from the hypothesis:

- The two ghost layers run the painter's own traversal, copied by hand. They should call the painter's.
- Three places compute "the box of what is drawn under these nodes". They should be one function.

So the change is: one rules module, ghosts as callers of `buildSceneTree`, one bounds fold, and a differential test
that holds every reader to the painter. The test comes first.

## The problem

### What the records show

The evidence file holds 262 defect records. I read each one and sorted it by hand:

| Group | Count | Meaning |
|---|---:|---|
| A: the walk | 59 | A reader disagrees with the painter, or with another reader, about whether a node is drawn, where, under which copy or clip, or as which rung |
| B: the ink | 21 | A reader has the right node at the right place and mismeasures its stroke, markers or tolerance |
| Neither | 182 | Keyword matches: labkit lenses, diagram layout, HUD widgets, renderer internals, edit gates |

The A/B line is a judgment; moving the doubtful ones would change A by about 5 either way (estimate). 58 of the 59 in A
are no longer open. The one still open, d-22b8ae5436, looks fixed too: `selectionRegion` now drops hidden and
annotation nodes, and its tests cover both.

Group A is the cluster. Seven of its records show the pattern:

| Record | What went wrong |
|---|---|
| d-d33fda9a93 | The preview ghost dropped the copies a dragged container draws |
| d-940dada81e | The departure ghost dropped them too, in its own copy of the walk |
| d-581ecbd875 | The selection crop left out the copies a selected container draws |
| d-29b5f6a18f | Once fixed, it still left out copies drawn by a group nested inside |
| d-77a15d2020 | Content bounds carried a group's own box through its copies, which the painter never does |
| d-84462c717c | The painter let a group on a hidden layer pick a rung and drop its visible children |
| d-aa1cfcb563 | The minimap counted the operands of a boolean group |

The same rule is missed in one reader, fixed there, then found missing in the next.

### What still disagrees today

Reading the current code against the painter turned up nine more. None is in the evidence file.

1. (Fixed in stage 3.) **A dragged boolean group's ghost paints its operands.** `drawEntry` in `canvas/SceneCanvas/usePreviewGhostLayer.ts`
   never reads `consumesChildren`, nor does `resolvePreviews`. A move previews every descendant, so the operands are in
   the list. `draw` in `useDepartureGhostLayer.ts` has the same gap when a boolean group is deleted.
2. (Fixed in stage 3.) **A ghosted group's label is covered by its children.** `defaultDrawOne` returns it through `overChildren`. Only
   `buildSceneTree` paints that part after the children.
3. (Fixed in stage 3.) **A ghost ignores level of detail.** A group drawn as one box turns into all its members while dragged.
4. (Fixed in stage 4.) **The selection crop carries a group's own border through its copies.** `boxesOf` in
   `packages/export/src/selectionRegion.ts` does what d-77a15d2020 fixed in `sceneContentBounds`.
5. (Fixed in stage 4.) **SVG drops a visible child of a container on a hidden layer.** `include` in `packages/svg/src/export/sceneSvgWalk.ts`
   answers `false` for the container, which leaves out everything under it. The painter draws the child, and the
   selection crop makes room for it.
6. (Fixed in stage 4.) **A region SVG loses copies drawn by a nested group.** `include` in `packages/svg/src/export/regionSvgNodes.ts` tests a
   node's own box and the copies above it, not the copies drawn further down.
7. (Fixed in stage 5.) **A click on a copy can select the node behind it.** The painter draws a container's copies after all its authored
   children. `pickWalk` answers in tree order, so where child A's copy covers child B, it ranks B on top.
8. (Fixed in stage 5.) **In worker mode a press picks inside a collapsed group.** Only the page's scene layers write the page's `LodState`,
   and a worker paints those layers.
9. (Fixed in stage 4.) **The symmetry knob ignores visible children of a container on a hidden layer.** `reachUnder` in
   `packages/symmetry/src/frames.ts` skips the node and its subtree on `scene.isHidden`.

The painter had one slip of its own, number 10 in the tests, fixed in stage 2. A node that consumes its children draws no copies of
them, but `buildSceneTree` draws its stand-in under each copy when a rung skips children.

Stage 1 confirmed all ten by running them, and found seven more:

11. (Fixed in stage 5.) **A press misses a collapsed container where its box stands in for a copy.** `reaches` carries a query into the copies
    the ancestors of a node draw, never into its own.
12. (Fixed in stage 5.) **A press on a group's paint over its children lands on the child.** The painter draws `overChildren` last, and
    `pickWalk` answered in tree order. A source has no painter to ask, so the view's record keeps what each container
    painted over its children (`LodState.paintedOver`), and the pick tests that paint's box.
13. (Fixed in stage 2.) **The cull drops a collapsed container whose copy alone is in view.** The visibility index carries a container's
    children through its copies and not its own box, which a rung that skips children paints there.
14. (Fixed in stage 3.) **A ghost ignores an override's alpha.** `buildSceneLayer` applies `slot.alphaFor`, and no ghost does.
15. (Fixed in stage 3.) **A departure ghost shows a node's stored data**, whatever an override was showing it with. `RemovedNode` carries the
    shown pose and not the shown data.
16. (Fixed in stage 3.) **A copy drawn above a ghost's root by a container on a parallax layer lands off its plane.** Both ghosts apply
    `copiesWithin` in the camera's world without carrying it, as `copyCarrier` does for the painter.
17. (Fixed in stage 4.) **A minimap's fit leaves out the box a group paints.** `sceneLeafBounds` boxes marks alone.

### The cause

`core/scene/nodeGates.ts` says it is the one place that answers whether a node is shown. It answers `hidden`, a yes or
no, and the real answer has more values:

- A node with the `hidden` flag draws nothing, and nothing under it draws.
- A node on a hidden layer draws nothing itself, and **its children still draw**.
- A node that consumes its children draws itself, and its children do not.
- A node at a rung that skips children draws a stand-in, again under each copy.

Because the gate cannot say this, each reader rebuilds it. `sceneContentBounds` and `shownIds` both make two
`nodeGates`, one without layers, to tell the first two cases apart, and climb the ancestors again for the third.

## How it works today

| Reader | Module | Traversal |
|---|---|---|
| Painter | `canvas/buildSceneTree.ts` `buildSceneTree` | Top-down, per layer; folds poses; visits children again per copy; emits commands |
| Off-screen, minimap, worker, PNG, PDF | `canvas/sceneViewRender.ts` `buildSceneViewCommands` | The painter's |
| Visibility cull, tile damage | `canvas/reach/reachTree.ts` `createReachTree`, `sceneVisibility.ts`, `tileDamage.ts` | Bottom-up boxes, updated from the scene's change feed |
| Picking | `canvas/pickWalk.ts` `pickWalk`, `pickReach.ts` `reaches`, over `scenePickSource.ts` or `adapterPickSource.ts` | Candidates from an index, then up each one's ancestors, carrying the query into copies by their inverses |
| Content bounds | `canvas/contentBounds.ts` `sceneContentBounds` | Top-down for roots, then every copying container |
| Drawn box of one node | `canvas/drawnBounds.ts` `drawnBoundsOf` | Down through painted members, copies left out |
| Selection crop | `packages/export/src/selectionRegion.ts` | Its own version of content bounds |
| Minimap fit | `packages/minimap/src/minimapMath.ts` `sceneLeafBounds` | Its own box per node, then `sceneContentBounds` |
| SVG | `packages/svg/src/export/sceneSvgWalk.ts`, `fromKit.ts` `svgNodesFromKit` | Top-down, nested as the tree is |
| Ghosts | `usePreviewGhostLayer.ts`, `useDepartureGhostLayer.ts` | Copies of the painter's |
| 3D picks | `packages/kernel3d/src/picking/pickIndex.ts` `WorldIndex` | A reach tree in three dimensions, then `passesPickGates` |

Three facts shape the design:

- **The painter builds its whole output each time it runs.** It is not incremental. What saves work sits around it:
  `sceneSubtreeCull` prunes subtrees out of view, a slot's `cache` skips the walk while a layer's deps hold
  (`sceneLayerStamps.ts`), and the renderer keeps the pixels of unchanged layers (`core/layers/retain.ts`).
- **Sharing already works where it exists.** The reach tree serves the cull, tile damage, the 2D pick index and the 3D
  one. PNG and PDF run the painter. None of the nine items above is in those exporters.
- **Picks stay at the stored pose.** `QuantizeRule.drawn` in `core/scene/useSceneOptions.ts` moves paint by under half
  a dot and says every other reader keeps the stored pose. That ruling stands.

## The design

### 1. The rules: `core/scene/drawnParts.ts`

A new module beside `nodeGates.ts`. It reads flags and layers only. No pose, box or path appears in it, so it holds for
a 3D scene unchanged.

```ts
/** What of a node reaches a view, as bits. A number, so a walk over every node allocates nothing. */
export type DrawnParts = number;
export const DRAWS_NOTHING = 0;
export const DRAWS_SELF = 1;      // its own paint
export const DRAWS_CHILDREN = 2;  // what is under it, as authored and in each copy it draws
/** With DRAWS_SELF: its paint stands in for its children, so it is drawn in each copy too. */
export const DRAWS_STAND_IN = 4;

export interface PartsNode { readonly hidden?: boolean; readonly consumesChildren?: boolean }

/** `node`'s parts by its own flags and whether its layer draws. For a walk going down, which prunes
 *  where this is DRAWS_NOTHING and does not descend without DRAWS_CHILDREN. */
export function drawnParts(node: PartsNode, layerDraws: boolean): DrawnParts;

/** `parts` once a level-of-detail rung is chosen. Ask for a rung only where `parts & DRAWS_SELF`. */
export function partsAtRung(
  parts: DrawnParts, pick: { readonly rung: string; readonly skip: boolean } | null,
): DrawnParts;
```

The whole table, which is also the unit test:

| Node | Parts |
|---|---|
| `hidden` | nothing |
| On a layer not drawn | children |
| On a layer not drawn, consumes its children | nothing |
| Drawn, consumes its children | self |
| Drawn | self, children |
| Drawn, rung `'none'` | nothing |
| Drawn, rung that skips children | self, stand-in |
| The same, and it consumes its children | self |

`NodeGates` gains the answer for a reader holding one id, with ancestors counted:

```ts
export interface NodeGates {
  // hidden, locked, structure: unchanged
  /** Nothing under a hidden or consuming ancestor; otherwise `drawnParts` of the node. */
  parts(id: string | GatedNode): DrawnParts;
}
export function nodeGates(scene: GateSource, layerDraws?: (layer: string) => boolean): NodeGates;
```

`layerDraws` affects `parts` alone and defaults to the scene's own `visible` flag. A view passes its layer gate
combined with that flag; an export passes one that also refuses annotation layers. `hidden` keeps its meaning, "nothing
of its own is drawn", because the lock guard and picking want it.

### 2. A container's clip and copies

`canvas/ownClip.ts` already answers a node's clip. `canvas/copiesAbove.ts` gains its partner:

```ts
/** The copies `node` draws of its children, painted at `pose`; empty for none. */
export function ownCopiesOf<TPose>(node: CopyBearing<TPose>, pose: TPose): readonly Affine[];
```

It replaces the direct `copiesFromPose` calls in the painter, both ghosts, `pickWalk`, `sceneVisibility`,
`copiesWithin` and symmetry's `reachFrom`. Symmetry's `bake.ts` stays: it turns copies into nodes. SVG keeps its own
call, because its tree type is structural and has no scene node.

The module comment states the rule once: clips above, then the copy, then the container's own clip, then the children;
the container's own paint is never copied. The painter computes clip and copies from the drawn pose and picks from the
stored one. `sceneVisibility`'s `imagesOf` moves to the drawn pose, since it must box what the painter will paint.

Copies are `Affine` and clips are `Path`: 2D by choice. They place paint in the scene's plane, and a 3D host has
neither today. `reachTree`'s `BoxImage` is where a 3D copy would enter.

### 3. The painter, and ghosts that call it

`buildSceneTree` keeps its traversal and its output. Inside it, the hidden, layer, rung and consume checks become
`drawnParts` and `partsAtRung`. Its eleven positional parameters become `(adapter, drawOne, view, options)`. It is not
on the public barrel.

A ghost is a tree that is not the scene's: previewed nodes with their interim data, or nodes already removed. It
becomes an adapter the painter can walk:

```ts
/** canvas/ghostTree.ts */
export interface GhostNode<TNode, TPose> {
  readonly node: TNode;                              // with the data it is shown by
  readonly pose: TPose;                              // world
  readonly children: readonly GhostNode<TNode, TPose>[];
}
/** The commands that draw `roots` as the scene slot draws nodes: gates, planes, clips, copies, rungs
 *  and what goes over children included. */
export function ghostCommands<TNode, TPose>(
  roots: readonly GhostNode<TNode, TPose>[], slot: WiredSceneSlot<TNode, TPose>, ctx: GhostCtx,
): DrawCommand[];
```

Its adapter gives no `composePose`, so the painter takes each pose as world. It gives no `pickIdOf`, so a ghost never
enters an id frame. `GhostCtx` carries the scene's layers and painters, the view, the density, which layers the view
draws, and how a root's containers are read for inherited paint. Level of detail reads the view's last rungs for
hysteresis and records none.

Each ghost layer keeps only what is its own:

- **Preview:** `resolvePreviews`, the settled and ghosted groups, the skip under a hidden container, and the copies
  drawn by containers above a root. Roots with no copies above go in one call. The rest go in one call per container,
  so a large selection does not start a walk per root.
- **Departure:** each removal's glide pose, alpha and held parent frame. It still folds removed children itself, using
  the scroll they had when they went.

A ghost starts at its root, so an operand dragged inside an entered boolean group is still ghosted. One change is
visible: a ghost's parts on different scene layers now stack in layer order, as the scene's do.

### 4. One bounds fold

`sceneContentBounds` takes a starting set and a layer rule:

```ts
export interface ContentBoundsOptions {
  /** Box only what these nodes draw, in every copy the containers above them draw. Default: the roots. */
  of?: readonly NodeId[];
  /** Which layers count. Default: those the scene shows. */
  layerDraws?: (layer: string) => boolean;
  /** What a container's children cover, with nothing of its own. Default: the union of `boxOf` over them. */
  childrenBoxOf?: (id: NodeId) => Bounds | null;
  /** A container's box apart from its children's. Default: unknown, so a clipping container's `boxOf` counts whole. */
  ownBoxOf?: (id: NodeId, clips: boolean) => Bounds | null;
  /** For a clip outlining `{ px }` text, and for boxes given in the camera's world. */
  scale?: number | Scale2;
  planeOf?: ((layer: string) => PlaneMap | null) | null;
}
export function sceneContentBounds<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>,
  boxOf: (id: NodeId) => Bounds | null,
  poseOf?: (node: Node<TData, TLayer, TPose>) => TPose,
  opts?: ContentBoundsOptions,
): Bounds | null;
```

`boxOf` keeps its contract: a node's box with everything under it, copies left out. The fold decides which nodes count
and adds the copies. It carries the children's union when copies preserve the box axes and carries individual boxes
when copies mix the axes, within the 4,096-place limit. Each copy transforms the corners in the box's own frame
before taking an upright box. Copies compose up to the nearest clip above: there what is held is cut to the clip, and what is left is carried on
through that container's own copies and those above it (`canvas/contentLevels.ts`). Under a clip each child is boxed and cut by
itself. Past 4,096 composed copies it carries the box one level at a time instead, which can only give a larger box.
Symmetry's `reachFrom` already bounds nested wallpapers this way.

This is not the reach tree. The cull's boxes are padded, taken at a rounded zoom, and kept for hidden nodes, all of
which is right for a cull and wrong for a crop.

### 5. Picking

The traversal stays. Three changes:

- `copiesOf` reads `ownCopiesOf`.
- A hit carries its paint position when a container above it draws copies: for each container, outermost first, which
  pass it was in (0 as authored, then each copy), then its place among its siblings. Hits under a copying container
  sort by that within their layer. `reaches` tries the last copy first, so it reports the topmost one. A scene without
  copies computes none of this.
- In worker mode the pick source computes rungs on the page with `createLodWalk` and no record. The worker does exactly
  that (`serveSceneRender.ts` passes options and no state), so both choose the same rung.

Ruling 2 adds a fourth: the marquee and the lasso are handed the same answer, through `CanvasPickers.lodFor`, for the
canvas's own view. `hitTestRect` and `hitTestLassoPolygon` called without one still test every node in full.

`passesPickGates` is unchanged. Lock, `pickable`, alpha and annotation layers are reasons not to pick something that is
drawn. They are not part of what is drawn.

### 6. Callers, one by one

| Caller | Becomes |
|---|---|
| `buildSceneTree`, and the `objects` loop in `buildSceneLayer` | `drawnParts`, `partsAtRung`, `ownCopiesOf` |
| `usePreviewGhostLayer`, `useDepartureGhostLayer` | Build `GhostNode`s, call `ghostCommands` |
| `contentBounds.ts` | `drawnParts` in the fold; its two gates and ancestor climb go |
| `drawnBounds.ts` `paintedMembers` | `drawnParts` |
| `adapterPickSource.ts` | `drawnParts` for which children to walk |
| `selectionRegion` | `sceneContentBounds` with `of: ids`; `shownIds`, `nestedCopyContainers` and `boxesOf` go |
| `regionSvgNodes` `include` | `sceneContentBounds` with `of: [id]`, tested against the region |
| `sceneSvgWalk` `include` | Answers `'children'` for a node on a layer not exported |
| `sceneLeafBounds` | `drawnParts`; `layerDraws` from the view; a group that paints a box counts it |
| symmetry `reachUnder` | `drawnParts` and `ownCopiesOf`; it still measures distance, not boxes |
| kernel3d | No change to picks. A host deciding what to draw in 3D can ask `nodeGates(scene).parts` |

SVG's `include` widens from `boolean` to `boolean | 'children'`: write what is under the node and nothing of its own.
Its clip and copies still apply, and a leaf that inherits paint from it is written with that paint, as no `<g>` carries
it. A hidden container's children are each marked hidden. With neither clip nor copies, the children are written in its place, with no extra `<g>` to come back
as a group on import.

### 7. Where each piece lives

The rules, the fold and the ghost adapter need core's scene and painter and are no functional area of their own, so
they stay in core. A player needs the rules and the painter, and gets no editing code with them. `ghostTree.ts` draws
transitions, which a player also shows. `export`, `svg`, `minimap` and `symmetry` already reach core, so no dependency
changes direction.

### 8. The render worker and retained layers

**Worker.** It rebuilds a real `Scene` from saved form and runs `buildSceneViewCommands` on it, so it gets the rules
with no protocol change. `drawnParts` reads `hidden`, `layer`, `consumesChildren` and the layer list, and all four
already cross. Ghosts, picks and bounds stay on the page.

**Retained layers.** A kept layer is safe only if everything its paint reads moves its key. The rules read no new
input: node flags and layers arrive through `changesSince`, and a rung depends on zoom and density, which are in
`sceneLayerDeps`. Keys, cached arrays and the one-wrapper-per-node shape stay as they are. Ghost layers have no deps
and are never retained.

## Alternatives considered

**One walk yielding drawn items.** This was the hypothesis. It fails for each reader in turn:

- **Copies multiply.** A wallpaper group draws up to 4,096 copies, and nested groups multiply. The painter must place
  each copy, because it paints each one. Bounds carry one box per container through the copies, and a pick carries the
  point back by each inverse, asking only about candidates near it. An item stream gives both the painter's cost.
  d-2eabd6955f is that mistake: 16.8 million transforms per guide draw.
- **The order differs.** The painter goes down. Picking starts from an index and goes up. The reach tree goes from
  children to parents and recomputes only what changed.
- **A node is not one item.** It can paint under its children and over them, and it needs a wrapper for its pick id
  even when empty.
- **It allocates on the hot path**, an item with a clip chain per node per frame, to serve readers that run on a click
  or an edit.
- **Ghosts and SVG do not fit.** Ghosts are not in the scene. SVG must keep the tree's nesting to reopen.

**Read everything from the painter's commands.** They are the truth, and `geometry.picking: 'pixels'` already picks
this way. But boxing a document would mean painting all of it: the recorded bench puts 100k nodes at about 90 ms
unpruned. The result also depends on the view's rungs and cull, and annotations and locks are not in it. It is the
right oracle for a test, so stage 1 uses it as one.

**Make the reach tree the only bounds.** It is incremental and handles copies. Its boxes are conservative on purpose,
and loosening a crop to match is a regression. A second tree with exact ink boxes could later make content bounds
incremental. That is a performance change and should be argued with its own numbers.

**Only add the differential test.** It would catch the nine items above, and it is worth having alone. It leaves every
rule written about ten times, so the next rule is still ten edits. Built first, it makes the rest safe.

## What this does not fix

- **Group B.** How far one node's ink reaches belongs to its painter's `bounds`, `drawnBounds`, `ink` and `silhouette`.
  d-3039157096, d-271e5c9005 and d-fbefe1eba8 would still occur. The differential test uses plain filled boxes so that
  it does not blur into that question.
- **Which pose a reader asks for.** Snapping or path editing can still read the document pose where it should read the
  shown one (d-ee1fc88414, d-17c58b4056). `effectivePose` and `documentOf` already name the choice; the rules take the
  pose they are given.
- **Registered canvas layers.** Order and visibility in `canvas/useExtraLayers.ts` (d-14eb66309a, d-3c9b5fc994,
  d-e44cf63a11) concern render layers, not nodes.
- **Edit gates.** Actions that write to locked nodes (d-f6e3bf6374) are about lock, not drawing.
- **SVG stacking across layers.** SVG nests a child in its parent, so a child on a higher layer can stack differently
  from the canvas. Fixing it would break the nesting that lets a file reopen.
- **Pixel picking over copies. Fixed since (2026-12-23).** `pixelPickEvery` orders what it read by which was painted
  over which at a pixel, so disagreement 7 is gone there too.
- **A consumer's own `pickEvery`, `boundsOf` or 3D draw loop.** Nothing makes it ask the rules.

## Migration

Each stage merges alone and leaves the tree consistent.

| Stage | What lands | What is deleted | Public API | Size |
|---|---|---|---|---|
| 1. Differential test. **Landed**: 17 disagreements confirmed; 1,500 to 3,000 scenes an arm | The generator, the oracle and an arm per reader. Each confirmed disagreement is an expected failure naming its number above | Nothing | None (test seams only) | Medium |
| 2. Rules. **Landed**: no case rose past 5%; fixes 10 and 13. See "Stage 2's measurement" | `drawnParts.ts`, `NodeGates.parts`, `ownCopiesOf`; the painter, `drawnBounds` and `adapterPickSource` read them; the painter takes an options object | The inline checks; `copiesOf` in `buildSceneTree` | Adds `drawnParts`, `partsAtRung`, the four constants, `parts`, `ownCopiesOf` | Medium |
| 3. Ghosts. **Landed**: fixes 1, 2, 3, 14, 15 and 16; one case over 5%, a drag of one node, by 0.08 µs. See "Stage 3's measurement" | `ghostTree.ts`; both layers call it. The painter paints what a container's copies hold once | `drawEntry` and `draw`, with their plane, clip and copy code; `copiesAbove()` | `RemovedNode` gains `data` and `alpha` | Medium |
| 4. Bounds and SVG. **Landed**: no case rose past 5%; ruling 1 followed it. See "Stage 4's measurement" and "Ruling 1's measurement" | The fold's options; the crop, region SVG, minimap and symmetry move onto it. Fixes 4, 5, 6, 9, 17 | `shownIds`, `nestedCopyContainers`, `boxesOf` | `sceneContentBounds` takes a fourth argument; SVG's `include` may answer `'children'`; adds `paintsGroupBox` and `contentBoxes` | Medium |
| 5. Picking. **Landed**: no case rose past 5% at fifteen runs a side; fixes 7, 8, 11 and 12, and ruling 2. See "Stage 5's measurement" | Paint position under copies; page-side rungs in worker mode; the marquee and lasso read the view's rungs | Nothing | Adds `LodState.paintedOver`, `PickSource.overOf`, `CanvasPickers.lodFor`, a third argument to `regionPickOptions`, and the renderer's `commandsBox`; a click on a copy can now select a different node | Medium |

Stages 3, 4 and 5 depend on 2 and not on each other. Every API change adds; none breaks. Stage 4 updates the guide's
`08-what-a-container-does-for-its-children.md`, and stage 5 its `16-picking.md`.

### Stage 2's measurement

Measured on teitou on 2026-12-16, before and after alternating. Figures are medians of the runs' medians in ms. The raw
runs and the script that made them are in `tests/perf/recorded/drawn-parts-2026-12-16/`.

| Case | Runs a side | Before | After | Change |
|---|---:|---:|---:|---:|
| `visibility`: 100, cull on | 15 | 0.106 | 0.104 | -1.7% |
| `visibility`: 100, cull off | 15 | 0.045 | 0.043 | -4.4% |
| `visibility`: 1000, cull on | 15 | 0.879 | 0.861 | -2.1% |
| `visibility`: 1000, cull off | 15 | 0.449 | 0.435 | -3.1% |
| `visibility`: 10000, cull on | 15 | 9.451 | 9.191 | -2.7% |
| `visibility`: 10000, cull off | 15 | 4.766 | 4.603 | -3.4% |
| `visibility`: 1k alone | 15 | 0.847 | 0.817 | -3.6% |
| `visibility`: 100k flat, 1% on screen | 15 | 1.742 | 1.702 | -2.3% |
| `visibility`: 100k flat, one dragged | 15 | 1.235 | 1.232 | -0.3% |
| `visibility`: 100k nested, 1% on screen | 15 | 1.474 | 1.465 | -0.6% |
| `visibility`: 100k nested, one dragged | 15 | 1.134 | 1.120 | -1.3% |
| `lod`: 1000 all on screen | 5 | 0.846 | 0.852 | +0.6% |
| `lod`: 10000 all on screen | 5 | 8.574 | 8.553 | -0.2% |
| `lod`: 100k nested, 1% on screen | 5 | 1.350 | 1.267 | -6.2% |
| `lod`: 100k in 1000 groups, collapsed | 5 | 0.574 | 0.590 | +2.8% |
| `lod`: 100k in 1000 groups, in full | 5 | 107.719 | 106.447 | -1.2% |
| `lod`: 1000 rects alone | 5 | 0.839 | 0.830 | -1.1% |

Index memory did not move (242 bytes a node). The `visibility` rows are a second set of runs. In the first five a side, two
of them rose past the limit, `10000, cull on` by 15.1% and `100k flat, one dragged` by 11.1%: two of the five after runs
matched the before runs, and three were slower. Fifteen fresh runs a side read -2.7% and -0.3%, so that was noise.

**What the first attempt paid for.** It put six cases over the limit, by up to 10.7% (its runs are in
`drawn-parts-2026-12-15/`). Looking the layer up twice was not it: taking that out changed nothing. Two things fit what was
measured. These benches run under Vite's module runner, which turns each imported name into a getter call, and the rules
added several per node; with Node importing the code itself, the cases of 1,000 nodes or fewer in `visibility` rose
5.1% at most. Three `lod` cases still rose 6 to 15% there. In the profiles no one function held that: the time moved between
`visit` and what it calls, which is what V8 does when a function grows past what it will inline. That last step is an
inference, not something the profiles prove.

**What paid it back.** The walk worked out a clip, a child frame and copies for every node, though only children take them
and most nodes have none. It now does so only under a node with children, and applies a rung only where one was chosen. The
rules still cost something per node; the work dropped covers it.

With Node importing the code, which is nearer what ships, two cases read over 5% in the first five runs a side: `100k
flat, one dragged` by 16.0% and `100k flat, 1% on screen` by 7.7%. Fifteen fresh runs a side gave 0.729 and 0.739 ms
(+1.4%), and 1.203 and 1.216 ms (+1.1%), the runs of each side overlapping. No other `visibility` case in that set rose
more than 1.6%.

The output held: command trees for 200 seeded scenes matched, 191 of them exactly and the other nine but for pick-id
numbers, since a consuming node on a hidden layer is no longer given one before it paints.

### Stage 3's measurement

Measured on teitou on 2026-12-16 under Vite's module runner, the sides alternating. Figures are medians of the runs'
medians in ms. `after` is the source at `539c1ee489`, `before` the source at `df79800ff6`. The raw runs and their script are
in `tests/perf/recorded/drawn-ghosts-2026-12-16/`; the table is `final.runs.jsonl`, and the other two files time drafts.

`ghost.bench.ts`, fifteen runs a side. Both sides draw the same thing in every case. The last column is the new code with
three questions left out: each ghost's alpha, whether it paints over its children, and its rung.

| Case | Before | After | Change | Without the three |
|---|---:|---:|---:|---:|
| drag 1 root | 0.00081 | 0.00090 | +10.3% | +0.9% |
| drag 1000 roots | 0.620 | 0.566 | -8.7% | -13.7% |
| drag 10000 roots | 7.874 | 7.103 | -9.8% | -14.2% |
| hold 10000 roots still | 5.637 | 5.029 | -10.8% | -16.4% |
| drag a group of 10000 | 9.249 | 8.765 | -5.2% | -6.3% |
| drag a group of 100 with 64 copies | 0.087 | 0.086 | -0.8% | -4.7% |
| drag 100 roots under 64 copies | 1.715 | 0.088 | -94.9% | -95.1% |
| 1000 nodes leaving | 0.418 | 0.388 | -7.2% | -15.3% |
| 1000 nodes leaving one after another | 0.407 | 0.378 | -7.2% | -15.7% |
| a group of 10000 leaving | 5.439 | 5.136 | -5.6% | -12.6% |
| a group of 100 with 64 copies leaving | 0.057 | 0.057 | +0.1% | -4.4% |

**One case is over the limit: a drag of one node, by 10.3%, which is 0.08 µs a frame.** Those three questions are what
fixes 14, 2 and 3 need asked, and the old ghosts never asked them. With them left out the case is +0.9%. At more nodes the
walk saves more than they cost.

**Accepted (Mike, 2026-12-16):** this one case may stay over the limit. The limit holds for every other case.

`visibility.bench.ts`, five runs a side, since the painter changed:

| Case | Before | After | Change |
|---|---:|---:|---:|
| 100, cull on | 0.105 | 0.104 | -1.7% |
| 100, cull off | 0.044 | 0.043 | -1.8% |
| 1000, cull on | 0.879 | 0.878 | -0.0% |
| 1000, cull off | 0.448 | 0.451 | +0.8% |
| 10000, cull on | 9.397 | 9.064 | -3.5% |
| 10000, cull off | 4.662 | 4.490 | -3.7% |
| 1k alone, all on screen | 0.823 | 0.827 | +0.5% |
| 100k flat, 1% on screen | 1.704 | 1.744 | +2.3% |
| 100k flat, one node dragged | 1.235 | 1.200 | -2.8% |
| 100k nested, 1% on screen | 1.529 | 1.410 | -7.8% |
| 100k nested, one node dragged | 1.122 | 1.127 | +0.4% |

Index memory did not move (242 bytes a node).

**What the painter had to learn.** Section 3 had the painter's output staying as it was. Its walk painted a container's
children again for each copy, where the old ghosts painted them once and placed the result 64 times. Calling it unchanged
took the drag of a group with 64 copies from 0.082 to 3.79 ms (two runs a side; only their medians were kept). So
`buildSceneTree` now paints what copies hold once and places it under each, and shares it with the original too where
nothing is cut to the view. The commands nest one group deeper under a copying container. What they draw, and in what
order, is the same: the differential test holds it to the model.

### Stage 4's measurement

Measured on teitou on 2026-12-16, before and after alternating, each job alone on the node. Figures are medians of the runs'
medians in ms, over scenes of 10,000 marks. Both sides gave the same answer in every case. The raw runs, the profiles and the
scripts are in `tests/perf/recorded/drawn-walk-bounds-2026-12-16/`; the table is `one-answer.runs.jsonl`,
where `after4` is what was committed.

| Case | Runs a side | Before | After | Change |
|---|---:|---:|---:|---:|
| content flat | 15 | 6.513 | 6.342 | -2.6% |
| selection flat: every mark | 15 | 8.402 | 6.088 | -27.5% |
| selection flat: one mark, 1000 times | 15 | 1.216 | 0.893 | -26.6% |
| region svg flat: 1% | 15 | 9.133 | 8.987 | -1.6% |
| content 100 groups | 15 | 9.258 | 9.670 | +4.4% |
| selection 100 groups: groups | 15 | 7.716 | 7.627 | -1.2% |
| selection 100 groups: every mark | 15 | 11.399 | 8.286 | -27.3% |
| selection 100 groups: one mark, 1000 times | 15 | 1.589 | 1.190 | -25.2% |
| region svg 100 groups: 1% | 15 | 10.018 | 10.324 | +3.1% |
| content 100 groups of 8 copies | 15 | 19.984 | 19.207 | -3.9% |
| selection 100 groups of 8 copies: groups | 15 | 8.091 | 8.211 | +1.5% |
| selection 100 groups of 8 copies: every mark | 15 | 39.193 | 23.948 | -38.9% |
| selection 100 groups of 8 copies: one mark, 1000 times | 15 | 4.038 | 3.524 | -12.7% |
| region svg 100 groups of 8 copies: 1% | 15 | 11.125 | 11.447 | +2.9% |
| content 10 of 4 copies, 10 of 8 in each | 15 | 30.693 | 29.757 | -3.0% |
| selection 10 of 4 copies, 10 of 8 in each: groups | 15 | 9.163 | 9.211 | +0.5% |
| selection 10 of 4 copies, 10 of 8 in each: every mark | 15 | 126.815 | 84.841 | -33.1% |
| selection 10 of 4 copies, 10 of 8 in each: one mark, 1000 times | 15 | 11.982 | 10.855 | -9.4% |
| region svg 10 of 4 copies, 10 of 8 in each: 1% | 15 | 19.769 | 16.257 | -17.8% |

**The region SVG asks of each node once.** The walk asks whether a node reaches the region again for every copy it writes the
node in, and the answer counts all the copies. Asked each time, a region SVG of nested copies rose 7.5%
(`children-rerun.runs.jsonl`); answered once and kept, it falls 17.8%. What is left of the rise at one level is the visit under
each node whose own box misses the region, for containers there that draw copies: what defect 6 left out. In a profile taken
before the answer was kept, that took 0.50 ms a call where the base took 0.09, of about 10.

**Three earlier versions cost more.** The first measured a copying group's members twice, once for its box and once for its
copies, and the four cases over copying groups rose 62 to 85% (`first.runs.jsonl`). The second kept each member's box in a
map, and they rose 10 to 17% (`member-map-rerun.runs.jsonl`). Its profile put 0.6 ms a crop in `membersExtents`, where the map was
written, and 0.65 ms in boxing the members a second time. `contentBoxes` now keeps one box a container, what its children
cover, which measuring the container works out anyway. Both crop cases are level with the base.

A selection of every mark takes 27 to 39% less, as the crop no longer climbs each id's ancestors for its gates and again for
its copies.

### Stage 5's measurement

`tests/perf/bench/hit-test.bench.ts` on teitou on 2026-12-16, before (`5ba67da02f`) and after (`782d78b966`)
alternating, fifteen runs a side. Figures are medians of the runs' medians in microseconds. Every case is in the raw
runs, with the script that made them, in `tests/perf/recorded/drawn-pick-2026-12-16/`; this is a selection.

| Case | Before | After | Change |
|---|---:|---:|---:|
| Point pick under 64 copies, on a copy | 2524 | 2538 | +0.6% |
| Point pick under 64 copies, on the original | 2372 | 2410 | +1.6% |
| Point pick, indexed, 100 nodes | 0.917 | 0.958 | +4.5% |
| Point pick, indexed, 1,000 nodes | 1.291 | 1.292 | +0.1% |
| Point pick, indexed, 10,000 nodes | 8.167 | 8.042 | -1.5% |
| Point pick, full walk, 10,000 nodes | 3664 | 3667 | +0.1% |
| Marquee, 1,000 24-gons, 25% of the area | 60.71 | 62.96 | +3.7% |
| Marquee, 1,000 24-gons, all of them hit | 162.5 | 168.3 | +3.6% |
| Area pick, full walk, 10,000 nodes, 25% of the area | 493.0 | 465.5 | -5.6% |

The largest rise, 4.5%, is one 42 ns tick of the timer. The first five runs a side had one case over the limit, the
indexed point pick at 10,000 nodes by 8.8% (7.583 to 8.250); at fifteen it read -1.5%. Between the two sets the walk
took to reading `overOf` once, so the second set is of slightly different code. The marquee over 24-gons rose in both
sets, by 2.3 to 5.0%, so part of that is likely real. Not timed: a pick handed a view's rungs, and one that works them
out for a worker's canvas, which none of these cases does.

A scene without copies allocates nothing for paint position: `reaches` answers one shared empty array, and the walk
makes its map of positions only at the first hit under a copy or on paint over children.

### Ruling 1's measurement

Measured on teitou on 2026-12-16 with stage 4's cases, before (`322c0b69b2`, the branch point) and after (`1aa9422835`)
alternating, the job alone on the node. Figures are medians of the runs' medians in ms, over 10,000 marks. The raw runs are
in `tests/perf/recorded/drawn-clip-fits-2026-12-16/`; the scripts are stage 4's. The tables are `fifth.runs.jsonl`. No case
rose past 5%; the most is region svg flat, by 0.4%. Both sides gave the same answer in every case of the first table.

| Case | Runs a side | Before | After | Change |
|---|---:|---:|---:|---:|
| content flat | 15 | 5.916 | 5.523 | -6.7% |
| selection flat: every mark | 15 | 5.622 | 4.960 | -11.8% |
| selection flat: one mark, 1000 times | 15 | 0.893 | 0.774 | -13.2% |
| region svg flat: 1% | 15 | 8.652 | 8.686 | +0.4% |
| content 100 groups | 15 | 9.228 | 8.491 | -8.0% |
| selection 100 groups: groups | 15 | 7.451 | 5.676 | -23.8% |
| selection 100 groups: every mark | 15 | 7.748 | 6.166 | -20.4% |
| selection 100 groups: one mark, 1000 times | 15 | 1.175 | 1.014 | -13.7% |
| region svg 100 groups: 1% | 15 | 9.736 | 9.471 | -2.7% |
| content 100 groups of 8 copies | 15 | 18.984 | 18.018 | -5.1% |
| selection 100 groups of 8 copies: groups | 15 | 7.723 | 5.793 | -25.0% |
| selection 100 groups of 8 copies: every mark | 15 | 21.992 | 9.680 | -56.0% |
| selection 100 groups of 8 copies: one mark, 1000 times | 15 | 3.481 | 2.066 | -40.6% |
| region svg 100 groups of 8 copies: 1% | 15 | 10.991 | 10.418 | -5.2% |
| content 10 of 4 copies, 10 of 8 in each | 15 | 28.774 | 26.687 | -7.3% |
| selection 10 of 4 copies, 10 of 8 in each: groups | 15 | 8.736 | 6.338 | -27.5% |
| selection 10 of 4 copies, 10 of 8 in each: every mark | 15 | 85.493 | 38.701 | -54.7% |
| selection 10 of 4 copies, 10 of 8 in each: one mark, 1000 times | 15 | 10.766 | 4.580 | -57.5% |
| region svg 10 of 4 copies, 10 of 8 in each: 1% | 15 | 15.236 | 14.128 | -7.3% |

**With clips:** 100 groups, each clipping its 100 marks to the top left quarter of its box. The two sides answer different
boxes here, which is the change; the region SVG writes the same nodes. "Own boxes told apart" is the read a canvas makes.

| Case | Runs a side | Before | After | Change |
|---|---:|---:|---:|---:|
| content 100 clip groups | 15 | 9.324 | 8.947 | -4.0% |
| content 100 clip groups, own boxes told apart | 15 | 9.325 | 8.711 | -6.6% |
| selection 100 clip groups: groups | 15 | 7.968 | 6.025 | -24.4% |
| selection 100 clip groups: every mark | 15 | 8.248 | 6.591 | -20.1% |
| selection 100 clip groups: one mark, 1000 times | 15 | 1.241 | 1.193 | -3.9% |
| region svg 100 clip groups: 1% | 15 | 10.595 | 9.964 | -6.0% |
| content 100 clip groups of 8 copies | 15 | 20.094 | 19.127 | -4.8% |
| content 100 clip groups of 8 copies, own boxes told apart | 15 | 10.239 | 9.744 | -4.8% |
| selection 100 clip groups of 8 copies: groups | 15 | 8.985 | 6.559 | -27.0% |
| selection 100 clip groups of 8 copies: every mark | 15 | 23.389 | 7.893 | -66.3% |
| selection 100 clip groups of 8 copies: one mark, 1000 times | 15 | 3.689 | 1.746 | -52.7% |
| region svg 100 clip groups of 8 copies: 1% | 15 | 12.754 | 12.286 | -3.7% |

**Four earlier versions cost more.** In five runs a side (`first.runs.jsonl`) four cases read over the limit, the worst a region
SVG of 100 groups by 7.8%. Both it and the crop built an object of the boxes' readers on each call; naming the readers instead
brought all four under it. Fifteen runs a side of that (`second.runs.jsonl`) put the crop of every mark under copies 22% over,
at one level and at two, with runs of the same code from 20 to 33 ms. Each mark is carried through each copy, and each carry
put four corners in arrays; kept as numbers, those cases fell below the base (`third.runs.jsonl`). That set had four clip
cases over, the worst the region SVG of clip groups under copies by 46.5%: it boxed every clipped mark a second time, alone,
and a crop folded each container's pose again for every mark (`profiles.txt`). Asking first for the box with clips left out,
and folding each pose once a read, brought them under (`fourth.runs.jsonl`), but put content flat 5.3% over, its runs
higher than the same round's before on 13 of 15. Boxing a mark built a closure, read the hidden layers and flat-mapped
its empty child list to learn it held nothing; a node with no children now skips that. The before side still pays it, which
likely explains most of the fall in the plain content cases (an inference, not profiled).

### Order with the other specs

Stage 4 here and stage 5 of `2026-12-15-format-coverage-design.md` both change how `packages/svg` reads a scene.
Land this one first: it decides which nodes are written, and the other decides what is said about each one's fields.

## How it is proven

### The differential test (stage 1)

The invariant: **every reader agrees with the painter on the same scene, except where this table says not.**

**Scenes.** `canvas/drawnScene.fixture.ts` extends `canvas/pbt.fixture.ts`, which today makes clipping groups, layers
and flags. It adds copies (nested too), consuming containers, children on a higher layer than their parent, annotation
layers, `lod` on groups and marks, pose and data overrides, both compositions, a parallax layer, and an output grid.
Every mark is a filled box with no stroke. Copies are translations and quarter turns, so boxes stay exact.

**The oracle.** `paintedItems(commands)` flattens `buildSceneViewCommands`' output, uncut, into one entry per paint:
node id, transform, clips, alpha, layer, position. A second check holds the painter itself to a small model written
from the parts table. Without it, a wrong rule shared by all would pass.

**The arms.** Each reader is asked its own question, and the answer is worked out from the items:

| Reader | Compared |
|---|---|
| Point pick, indexed and full | The ids whose box and clips hold the point, and which is topmost |
| Marquee | The ids whose clipped box meets it |
| `sceneContentBounds` | The union of item boxes |
| `drawnAabbOf` of each node | The union of items at or under it, as authored |
| Preview ghost of random roots | The items the painter gives those roots under the same overrides |
| Departure ghost of a deleted root | The items it had before the delete |
| Culled and pruned walk | The items that meet the view |
| Worker mirror | The same commands from a scene sent through `sceneDiff` and `sceneMirror` |
| `selectionRegion` (in `export`) | The union of items at or under the ids |
| SVG nodes (in `svg`) | The same ids at the same boxes, hidden ones left out |
| Minimap fit (in `minimap`) | The view fitted to the union |
| 3D ray pick (in `kernel3d`) | The same flags on `Pose3` boxes: the ids `parts` says draw themselves |

The last four live in their own packages and take the generator from `@weasel-js/core/test-seams`, because core cannot
import them.

**Intended differences.** Each is a named exception in the test with its reason, never a filter on results:

| Difference | Readers | Why |
|---|---|---|
| Locked, `pickable: false` and annotation nodes are drawn and not hit | Picks | Out of reach is not the same as undrawn |
| Operands are answered by the raw pick walk | Scene picks, 3D picks | `reachableInGroup` admits them only while their node is entered |
| A node at alpha 0 counts | Bounds, crop, SVG | Alpha is a view's, or a passing override's |
| Level of detail is ignored | Bounds, crop, SVG, minimap | Content does not change size with zoom |
| Level of detail is ignored | A region select handed no record, as one in a view that is not the canvas's own | That view keeps no record of what it drew |
| A container's paint over its children ranks it above them, and does not reach past its own box | Picks | The order is the painter's; what is hit is the container's own region |
| Overrides are ignored, annotation layers left out | Crop, SVG; overrides also by the minimap's `'scene'` fit | They read the document, and annotations are not exported |
| Copies are left out | `drawnAabbOf` | Selection chrome sits on the original |
| A group's pose box counts though it paints nothing, unless it clips | `sceneContentBounds`, crop | Today's contract for a container's box. One that clips bounds nothing that is seen |
| A group's pose box counts though it paints nothing | `drawnAabbOf` | Today's contract for a container's box |
| The pose differs by under half a dot | Picks, bounds, SVG | `QuantizeRule.drawn` |
| Clips are ignored | `drawnAabbOf` | Selection boxes sit on what the node is; see ruling 1 |
| A clip cuts by its box | `sceneContentBounds`, crop, minimap fit | A larger box is safe, and cutting by the path is not worth its cost |
| A clipping container's box counts whole | `sceneContentBounds` given no `ownBoxOf`, as on a canvas with a `geometry.boundsOf` | Node and contents come as one box, and nothing drawn may be cut off |
| A consuming node and a rung above a root are left out. A departure keeps ancestor clips | Ghosts | A preview starts at its root. A departure fades within the paint previously visible |
| A group's box is left out where it paints nothing | Minimap fit | It frames ink alone |
| Hidden nodes are present, marked hidden | SVG | So the file reopens |

The test counts how often each feature, and each exception, decided an answer, and fails if one never did.

### Other tests

- `drawnParts`: the eight-row table, and `parts` against a walk from the roots on generated scenes.
- **Stage 2 changes no output.** Command trees for 200 seeded scenes, hashed before the stage, hash the same after it.
  Scenes with a consuming node at a skipping rung are left out and tested on their own.
- **A kept layer is never stale.** For random edits, a layer whose stamp did not move has the same commands.
- Each of the nine items gets a named example test in the package where the bug was.

### Benchmarks

Stages 2 and 3 touch what runs every frame. Both sides run on the same fleet node with `--kind bench`, one job at a
time, alternating before and after, five runs each, raw runs kept under `tests/perf/recorded/`.

| Stage | Bench | Cases |
|---|---|---|
| 2 | `tests/perf/scene/visibility.bench.ts` | 100, 1k and 10k nodes on screen; 100k at 1%; a drag; memory |
| 2 | `tests/perf/scene/lod.bench.ts` | All six |
| 3 | New `tests/perf/scene/ghost.bench.ts` | Dragging 1, 1k and 10k roots; one group of 10k; a group with 64 copies |
| 4 | New case in `visibility.bench.ts` | `sceneContentBounds` and `selectionRegion` at 10k, with and without copies |
| 5 | `tests/perf/bench/hit-test.bench.ts` | Its cases, and a point pick under 64 copies |

**The number that stops it:** a case whose median over the five runs rises more than 5%. Single runs of the small cases
have read −3% to +7% on unchanged code (`tests/perf/README.md`), so one run proves nothing. For scale, the recorded
baseline is 1.1 ms for 1k nodes and 11.4 ms for 10k.

I expect no measurable change in stage 2 (an estimate): `drawnParts` does the flag reads the walk already does and
returns a number. Stage 3 adds one bucket map per call and a wrapper group per ghosted node. If `ghost.bench.ts` shows
more than 5% at 10k roots, batch the roots differently before merging. Do not keep a second walk.

## Rulings

Mike answered yes to every question here on 2026-12-15, so each recommendation below is the decision.

1. **Should zoom to fit and the selection crop honor clips?** Today `sceneContentBounds` boxes a clipped child whole,
   and the guide says so. A whole-document SVG already cuts to clips (`svgBoundsOf`), so one picture gets two frames.
   *Recommendation: yes, as a follow-on to stage 4. A clipped-away part is not drawn, and an export should not be
   framed around it. Fits would get tighter in documents with clip groups. Selection boxes would not change.*
   *Built (2026-12-16).* The three answers it needed:
   - *A node's own box comes from `ownBoxOf`, which `contentBoxes` answers beside the children's part. Only the children's
     part is clipped, as the painter clips: a container's own paint, under its children or over them, takes only the clips
     above it. Where `boxOf` answers node and contents as one, a clipping container counts whole.*
   - *A group that clips and paints nothing adds only what its clip leaves. One that does not clip keeps its pose box, so a
     plain group around a clip group still frames its own pose, which covers the clipped parts where that pose is the union
     of its children's.*
   - *A clip stops the composing of copies. Boxing one container at a time everywhere was not built: it widens nested turned
     copies that no clip touches, as the path past 4,096 copies does.*

   What changes for each reader:

   | Reader | Change |
   |---|---|
   | Zoom to fit, `viewBounds: 'content'` and edge pan, through `useContentBounds` | Leave out what a clip cuts away. A canvas with a `geometry.boundsOf` still counts a clipping container whole. Pages still frame, by the page run's box; what hangs over a page's edge no longer does |
   | `selectionRegion`, for every export format | Crops to what the clips leave, above the selection and in it; `null` where they leave nothing |
   | `regionSvgNodes` | A node whose copies reach the region only where a clip cuts them is not written. What is written for a node whose own box meets the region is unchanged |
   | Minimap `'scene'` and `'live'` fits | Leave out what a clip cuts away. A group that paints nothing already added no box |
   | Whole-document SVG (`svgBoundsOf`) | None. It agrees with the crop of the same content, which `packages/svg/src/export/drawnScene.pbt.test.ts` now holds where every group paints its box |
   | Selection boxes (`drawnAabbOf`) | None |

2. **Should a marquee or lasso treat a group drawn as one box as one item?** A click does. Region selects ignore level
   of detail, by the guide, so a marquee over a collapsed group selects members nobody can see. *Recommendation: yes,
   in stage 5. `pickWalk` already supports it; the region selects only need to be handed the view's record.*
