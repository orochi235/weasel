# 36. Large scenes

Every Stoat document so far has held about a dozen nodes, and a frame could walk and paint all of them. This chapter
gives Stoat a document of 50,000 boxes and keeps a frame's cost tied to what is on screen rather than to what is in
the scene. Stoat uses three of the engine's techniques: the visibility index, which skips what the view cannot
see; the pick index, which does the same for a press; and level of detail, which draws a small box or group as
something cheaper. Tiles, streaming, and the render worker are taught from the reference, and Stoat leaves each off
for a reason given below. A readout under the canvas shows the engine's own count of what each frame paints.

```weasel-embed
chapter: 36
width: 832
height: 756
```

Choose File, then Open large document. The view fits Page 1 of ten, and each of its 50 groups is a plain gray-blue
panel. Zoom in a few steps and the groups open into boxes drawn as solid blocks; at 100% each box is a rounded rect
again. There, turn on View, then Count what each frame paints: the line under the canvas says how many nodes the
last frame painted, a dot marks each one, and a panel at the canvas's top-left times each layer. Pan, and the count
stays about the same. Turn off Skip what is off screen and it climbs to every node in the document.

## Where a frame's time goes

A frame of a scene layer has four parts. The **walk** visits the scene's tree in paint order, and hands each node
to its **painter**, which returns draw commands (Chapter 4). The renderer packs the commands into **batches** and
dispatches them, and the **GPU** draws. The walk and the painters run on the CPU for every node visited, so in a
large document they are what grows, and every technique here cuts one or the other.

Measure before changing anything, with the engine's own instruments. A canvas's `debug` prop turns on its **debug
sink**, where the engine records what it does each frame. With `origins` set, a scene layer records each node it
paints, and the sink clears its records as each frame begins. `fps` adds the frame panel: the CPU milliseconds of
the last paint and its draw calls, in total and per layer. GPU time is not in it, since the GPU runs on its own.

```tsx
--8<-- "stoat/src/steps/36-large/Stoat.tsx:layers-and-readout"
```

The readout reads the sink after each paint, through the canvas handle's `subscribeFrame` and `getDebug`. It costs
something itself, a record and a dot per node painted, so it is a preference and off by default (Chapter 20).

```tsx
--8<-- "stoat/src/steps/36-large/FrameReadout.tsx:readout-debug"
```

## The visibility index

Culling skips a node whose paint misses the view, but checking every node still walks every node. So the engine
keeps a **visibility index**: a **reach tree** holding each node's own box and its **reach**, the union of its box
and every descendant's reach. The walk asks it which children of a container meet the view and never enters a
subtree that cannot. The tree updates from the change feed Chapter 25 introduced: a touched node and its
ancestors recompute, and nothing else does. A pan costs what comes into view, and a drag recomputes one box and the
groups above it.

Culling is off by default, because a culled layer's commands depend on the view: anything that draws the layer
once and shows it under another view would show the first view's cull. The scene slot turns it on with `cull`, and
Stoat builds its slot for both canvases from the preferences:

```tsx
--8<-- "stoat/src/steps/36-large/Stoat.tsx:layers"
```

The index has to know where each node paints: the slot's `paintBounds`. With the default painter, `<SceneCanvas>`
supplies `defaultPaintBounds`, which asks each node's painter for its `bounds`. A painter without one answers
`null`, "cannot be bounded", and such a node is painted at every view. Stoat's box painter had none, so until this
step culling never skipped a box. Its `bounds` is the pose box grown by the stroke's whole width, and the lane painter
takes the same, with room for its title. A box too small
makes a node vanish before it leaves the screen, so it errs wide; `strokeReach`, above it in the file, converts a
width in screen pixels to world units at the view's scale. Stoat's bounds declare `boundsShrinkWithZoom` because
their boxes hold the paint at every larger scale. A scale-dependent painter without that declaration uses the
exact per-frame cull.

```ts
--8<-- "stoat/src/steps/36-large/drawBox.ts:bounds"
```

A scene under 512 nodes is walked whole, since the walk costs less than asking (`PRUNE_FROM_NODES` in
`sceneVisibility.ts`). There is an index per `paintBounds` function, so a slot handed a new inline function each
render builds a new index each render; Stoat keeps the default. The rest of the rules are in
[The visibility index](reference/04-drawing/12-large-scenes.md#the-visibility-index).

## Picking at scale

A press asks which nodes are under one point, and a walk answers by visiting all of them. Every scene keeps a
**pick index** beside the visibility index, a reach tree over each node's broad box, the widest box a pick could
accept a hit in, and a pick tests only the candidates it names. Nothing turns it on; Stoat's select tool uses it
from the first press. It builds when the scene holds still: after a change the feed cannot name, such as a load,
the first pick walks, and the next pick that finds the scene unchanged builds. When the candidates pass half the
scene the lookup costs more than a walk, and the pick walks instead (`MAX_SHARE` in `scenePickIndex.ts`).

The GPU **id pass**, `geometry.picking: 'pixels'`, picks from what the canvas last painted instead, so a custom
shader or a transparent texture picks as it looks ([The id pass](reference/05-input/16-picking.md#the-id-pass)).
Stoat leaves it off: its boxes are opaque shapes the walk tests exactly, and a pixel pick draws the frame again to
read it, on every pointer move while hovering.

## Level of detail

**Level of detail** draws a node in a cheaper form when it is small on screen. A painter declares a **ladder** of
**rungs**, coarse to fine, each shown from a size in device pixels up: the longest side of the pose times the
view's device pixels per world unit. A rung named `'full'` with no `paint` of its own draws with the painter's
`paint`. Below 12 device pixels a Stoat box is one plain rect with no corners to round, which should look like the
full drawing made cheap. An outline in world units shrinks with its box, so most boxes are nearly all fill here: the
block is a rect in the fill, outlined in the stroke only while the outline is at least one device pixel wide, the
least an outline can be drawn at its own width. A small box with a thick stroke, or a stroke in screen pixels, keeps
its outline. A box whose fill shows nothing is a rect outlined in its stroke. A paint at opacity 0, a transparent
color, or a stroke of width 0 shows nothing, and the block is bounded as the full drawing is, so culling still skips
it:

```ts
--8<-- "stoat/src/steps/36-large/drawBox.ts:ladder"
```

The scene slot's `lod.collapseBelowPx` gives every group without a ladder three rungs: nothing below 2 device
pixels, its box filled up to the value, and its children from there up. The box rung skips the children, so a
collapsed group of 100 boxes costs one node. It fills with the group's `background`, so a generated group has one,
and the panel under its boxes and the collapsed group are the same color:

```ts
--8<-- "stoat/src/steps/36-large/prefs.ts:collapse-below-px"
```

```ts
--8<-- "stoat/src/steps/36-large/large.ts:add-group"
```

A node can carry thresholds of its own, saved with it, the level of detail Chapter 23 said a container can pick:
`scene.setLod(id, lod)` takes `{ as, fromPx }` pairs, each naming a rung of its ladder or `'full'`, `'box'`, or
`'none'`. Stoat sets none.

A view parked on a threshold would flicker, so the walk records what it drew each node as, and a rung changes only
past a margin: up at 1.5 times the next rung's threshold, down below 0.67 times its own (`DEFAULT_HYSTERESIS` in
`ladder.ts`). With no record it takes the highest rung the size reaches. A group of the large document, 448 units
across, is collapsed when its page is fitted and opens only after a few steps in.

**What is drawn is what is hit.** A pick on a `<SceneCanvas>` reads the same record: a node drawn at `'none'`
cannot be hit, and a collapsed group answers for everything in it. At the fitted page, Mod+Alt and a press (Chapter
22's `select.deep`) selects the group, since its boxes are not on screen. The site's `LevelOfDetailDemo` collapses
a grid of groups the same way; the rules are in
[Level of detail](reference/04-drawing/12-large-scenes.md#level-of-detail) and
[Painters](reference/04-drawing/06-painters.md#level-of-detail).

## Tiles

A **tiled layer** keeps its pixels as a pyramid of square textures baked at power-of-two scales, so a zoom draws
the tiles it holds and bakes what is missing under a budget per frame. `<SceneCanvas tiles={…}>` tiles scene layers
by id. A tile is 512 texels a side, and a frame may bake for 10 ms and 4 tiles, the tiled layers holding 256 MiB
between them (`DEFAULT_TILE_PX` and `DEFAULT_TILE_BUDGET` in `core/layers/tiles.ts`). An edit **stales** only the
tiles its changed boxes meet, which rebake once the edit has held still for a frame.

Tiles win on a large layer viewed far out and rarely edited. In `tests/perf/README.md`'s `tile-zoom.spec.ts` run
(100,000 rects at 1280 × 800 and dpr 2, Apple M3 Max, 2026-11-21), frames near fit-all took a median of 65.825 ms
live and 10.785 ms tiled, and the tiles peaked at 249.9 MiB of the 256 MiB bound. Stoat leaves tiles off: its one
scene layer is where every edit lands, and collapsed groups already make the fitted page cheap without holding
textures. A backdrop or a map under the editable layer is what tiles are for; see
[Tiled layers](reference/04-drawing/12-large-scenes.md#tiled-layers).

## Streaming

A `SceneSource` answers the nodes of one cell of a grid over the world, and `streamScene(scene, source)` adds a
cell's nodes when its load lands and removes them once the view leaves (`useSceneStream` in a component, updated
from `onViewChange`). Both happen inside `scene.untracked`, so a pan records nothing. A streamed node a recorded
edit touches is **adopted** into the document, and persisting it is the source owner's job. The site's
`StreamingDemo` pans an endless world this way.

Stoat leaves streaming off. Save writes the scene Stoat holds, which under a stream is only the cells near the view
and what was adopted from them, so a file would hold part of the document. See
[Streaming](reference/03-the-scene/20-streaming.md).

## The render worker

`<SceneCanvas worker>` paints the scene in a worker, into a canvas handed over with `transferControlToOffscreen`.
The page sends scene changes, never draw commands, so the walk, the painters, and text layout leave the main
thread, while input, selection, and overlays stay. The worker mirrors the scene, so every painter and registry key
the page uses is registered again in the worker module. Stoat leaves the worker off: its painters arrive through
the presets its canvases run (Chapter 17), its labels through the text preset and its fonts, and a worker module
would repeat all of them. `tests/perf/README.md` has no benchmark of the worker, so there is no figure for what it
would save. See [The render worker](reference/04-drawing/12-large-scenes.md#the-render-worker).

## The edit path

A technique has to cost nothing measurable where it cannot help. The runs in `tests/perf/README.md`, on Apple M3
Max, read each of these within the node's noise:

| Technique | Where it cannot help | Read there |
|---|---|---|
| Visibility index | 1k nodes all on screen, cull on | 1.167 ms before the index, 1.152 after (2026-11-19) |
| Visibility index | 10k nodes all on screen, cull on | 11.200 ms before, 11.399 after (2026-11-19) |
| Level of detail | 1k nodes with no ladders, all on screen | 1.292 ms before, 1.205 after (2026-11-21) |
| Tiles, on a canvas that tiles nothing | 1k nodes all on screen, cull on | 1.168 ms before, 1.146 after |

Where they help, the same runs show it. A frame of 100,000 flat nodes with 1% on screen took 92.136 ms to build
before the index and 1.698 after, and one with a node of the 100,000 dragged 94.357 and 1.412, since an edit
updates the index in place. 101,000 nodes in 1,000 groups about 10 px across took 160.953 ms before level of detail
and 0.965 after, collapsed below 24 px. The index holds about 218 bytes a node.

So leave each off where its condition is gone: culling when a layer's output is shown under another view,
collapsing when small groups must still show what is in them, tiles on a layer that changes every frame, streaming
when the document is saved whole, and the worker when the painters cannot be registered in one. Stoat makes the
two it can switch preferences, aliased into the View menu as Chapter 28 did with snapping:

```ts
--8<-- "stoat/src/steps/36-large/prefs.ts:large-prefs"
```

## The example

Open large document is a command like New (Chapter 9), named in the File menu. It builds the document in a scene
of its own and loads it in place, so it clears the history and the frame fits the first page:

```ts
--8<-- "stoat/src/steps/36-large/commands.ts:open-large"
```

The document is ten pages of 50 groups of 100 boxes, built in one untracked batch. A box's paint comes from the
seed and the box's number, so the same seed builds the same document, and a test can know any box's colors without
building it. The boxes have no labels, which would double the nodes:

```ts
--8<-- "stoat/src/steps/36-large/large.ts:create-large-scene"
```

The session cannot keep it: it saves the whole scene to `localStorage` a moment after each change, and a site's
`localStorage` holds a few megabytes. A document past 5,000 nodes gets other session options, with no save after a
change, only the one the frame makes as the page is hidden or closed, and a toast if storage refuses that. A reload
then opens the last document Stoat could keep, and Save writes the large one to a file:

```tsx
--8<-- "stoat/src/steps/36-large/Stoat.tsx:large-session-options"
```

The Boxes and Paint order tabs draw a row per node, and the kit's lists draw every row they are given, so past
2,000 nodes each tab shows a line instead (`Panels.tsx`). The main canvas now zooms down to 2%, since a page of
the large document fits at about 11%, and at under 3% in the narrowest canvas the sidebar leaves. The overview
shows all ten pages, which fit at under half a percent, so its own zoom goes down as far as that fit
(`overview.ts`).

| File | Change |
|---|---|
| `large.ts` | New: the large document's layout, its seeded paints, the builder, the load, and the two node limits. |
| `FrameReadout.tsx` | New: the readout, and the debug flags it needs. |
| `overview.ts` | New: the overview's fit, which has no zoom floor, and how far out the overview may then zoom. |
| `drawBox.ts` | The box painter's `bounds` and two-rung ladder; a group's `background`. |
| `sideFit.ts` | New: fits the sidebar into the frame, under the canvas where there is no room beside it, and measures the canvas that leaves. |
| `Stoat.tsx`, `Stoat.css` | The scene slot from the preferences, the debug sink and readout, the large document's session, and a canvas that narrows with the frame. |
| `prefs.ts`, `menus.ts` | The Large documents group, aliased into the View menu; Open large document in the File menu. |
| `commands.ts` | Open large document, and zoom down to 2%, which fits one of its pages in the narrowest canvas. |
| `document.ts` | `createBlankScene`, which both documents start from; the session's keys carry this chapter's number. |
| `Panels.tsx` | A line in place of either list past the limit. |
| `icons.ts` | Its comment no longer names the stories, which this step leaves out. |

## Testing the step

```tsx
--8<-- "stoat/src/steps/36-large/Stoat.browser.test.tsx"
```

Both tests open the large document from the File menu. The first reads pixels with `pixelAt`: at the fitted page a
box's middle is its group's panel color, since the group is collapsed; at 100% it is the box's fill; zoomed out
past the block rung's threshold and its hysteresis margin, with the steps worked out from the device pixel ratio, it
is the box's stroke color. The second turns the readout on from the View menu and, at 100%, where the view shows a
corner of the first page, expects fewer than 1,000 nodes painted of more than 50,000. Then it presses a box with
Mod+Alt and finds the box's own place in its group in the inspector's X and Y. Each test loads a new document before
it ends, so the session Stoat saves as it unmounts is a small one. Nothing asserts on time.
