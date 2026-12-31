# 36. Large scenes

Every Stoat document so far has held about a dozen nodes, and a frame could walk and paint all of them. This
chapter gives Stoat a document of 50,000 boxes and keeps a frame's cost tied to what is on screen rather than to what
is in the scene. Stoat uses the visibility index, which skips what the view cannot see; the pick index, which does the
same for a press; and level of detail, which draws a small box or group as something cheaper. The chapter also covers
tiles, streaming, and the render worker, and why Stoat leaves each of them off. A readout under the canvas shows the
engine's own count of what each frame paints.

```weasel-embed
chapter: 36
width: 832
height: 756
```

Choose File, then Open large document. The view fits Page 1 of ten, and each of its 50 groups is a plain gray-blue
panel. Zoom in a few steps and the groups open into boxes drawn as solid blocks; at 100% each box is a rounded rect
again. There, open View and choose Count what each frame paints: the line under the canvas says how many nodes the
last frame painted, a dot marks each one, and a panel at the canvas's top left times each layer. Pan, and the count
stays about the same. Turn off Skip what is off screen, and it climbs to every node in the document.

## Where a frame's time goes

A frame of a scene layer has four parts. The **walk** visits the scene's tree in paint order, and hands each node
to its **painter**, which returns draw commands (Chapter 4). The renderer packs the commands into **batches** and
dispatches them, and the **GPU** draws. The walk and the painters run on the CPU for every node visited, so in a
large document they are what grows, and every technique here cuts one or the other.

Measure before changing anything. A canvas's `debug` prop turns on its **debug sink**, where the engine records what
it does each frame. With `origins` set, a scene layer records each node it paints, and the sink clears its records as
each frame begins. `fps` adds the frame panel: the CPU milliseconds of the last paint and its draw calls, in total and
per layer. GPU time is not in it, since the GPU runs on its own.

```tsx
--8<-- "stoat/src/steps/36-large/Stoat.tsx:layers-and-readout"
```

The readout reads the sink after each paint, through the canvas handle's `subscribeFrame` and `getDebug`. It costs
something itself, a record and a dot per node painted, so it is a preference and off by default (Chapter 20).

```tsx
--8<-- "stoat/src/steps/36-large/FrameReadout.tsx:readout-debug"
```

## The visibility index

The first cut is to the walk. **Culling** skips a node whose paint misses the view, but checking every node still walks
every node. So the engine keeps a **visibility index**: a **reach tree** holding each node's own box and its **reach**,
the union of its box and every descendant's reach. The walk asks it which children of a container meet the view, and
never enters a subtree that cannot.

The tree updates from the change feed Chapter 25 introduced: a touched node and its ancestors recompute, and nothing
else does. So a pan costs what is in view, and a drag recomputes one box and the groups above it.

Culling is off by default, because a culled layer's commands depend on the view: anything that draws the layer
once and shows it under another view would show the first view's cull. The scene slot turns it on with `cull`, and
Stoat builds its slot for both canvases from the preferences:

```tsx
--8<-- "stoat/src/steps/36-large/Stoat.tsx:layers"
```

The index has to know where each node paints: the slot's `paintBounds`. With the default painter, `<SceneCanvas>`
supplies `defaultPaintBounds`, which asks each node's painter for its `bounds`. A painter without one answers
`null`, "cannot be bounded", and such a node is painted at every view. Stoat's painters had none, and culling would
never have skipped a box, so this step gives them one. A box that is too small makes a node vanish before it leaves
the screen, so `bounds` errs wide: it is the pose box grown by the stroke's whole width. Stoat's bounds also
declare `boundsShrinkWithZoom`, because their boxes hold the paint at every larger scale; a painter whose paint
depends on the scale and does not declare it is culled exactly, frame by frame.

```ts
--8<-- "stoat/src/steps/36-large/drawBox.ts:bounds"
```

A scene under 512 nodes is walked whole, since the walk costs less than asking. There is an index per `paintBounds`
function, so a slot handed a new inline function each render builds a new index each render; Stoat keeps the
default. The rest of the rules are in
[The visibility index](reference/04-drawing/12-large-scenes.md#the-visibility-index).

## Picking at scale

A press has the same trouble as a frame: it asks which nodes are under one point, and a walk answers by visiting all of
them. So every scene keeps a **pick index** too, a reach tree over the widest box a pick could accept a hit on each
node in, and a pick tests only the candidates it names. Nothing turns it on. It builds when the scene holds still:
after a change the feed cannot name, such as a load, the first pick walks, and the next pick that finds the scene
unchanged builds. When the candidates pass half the scene, the lookup costs more than a walk, and the pick walks
instead.

The GPU **id pass**, `geometry.picking: 'pixels'`, picks from what the canvas last painted instead, so a custom
shader or a transparent texture picks as it looks ([The id pass](reference/05-input/16-picking.md#the-id-pass)).
Stoat leaves it off: its boxes are opaque shapes the walk tests exactly, and a pixel pick draws the frame again to
read it, on every pointer move while hovering.

## Level of detail

Culling saves nothing when the whole page is in view. There, the boxes are small, and each can be drawn as something
cheaper: that is **level of detail**. A painter declares a **ladder** of **rungs**, coarse to fine, each shown from a
size in device pixels up. A node's size is the longest side of its pose times the view's device pixels per world unit.
A rung named `'full'` with no `paint` of its own draws with the painter's `paint`.

Below 12 device pixels a Stoat box is a block: one plain rect in the box's fill, with no corners to round. It should
look like the full drawing made cheap. An outline in world units shrinks with its box, so the block keeps the outline
only while it is at least one device pixel wide, or when the fill shows nothing. The rung has the painter's `bounds`,
so culling still skips it:

```ts
--8<-- "stoat/src/steps/36-large/drawBox.ts:ladder"
```

Fifty thousand blocks are still fifty thousand nodes to visit, so small groups collapse. The scene slot's
`lod.collapseBelowPx` gives every group without a ladder three rungs: nothing below 2 device pixels, its box filled up
to the value, and its children from there up. The box rung skips the children, so a collapsed group of 100 boxes costs
one node. It fills with the group's `background`, so a generated group has one, and the panel under its boxes and the
collapsed group are the same color:

```ts
--8<-- "stoat/src/steps/36-large/prefs.ts:collapse-below-px"
```

```ts
--8<-- "stoat/src/steps/36-large/large.ts:add-group"
```

A node can also carry thresholds of its own, saved with it: `scene.setLod(id, lod)` takes `{ as, fromPx }` pairs, each
naming a rung of its ladder or `'full'`, `'box'`, or `'none'`. Stoat sets none.

A view parked on a threshold would flicker, so the walk records what it drew each node as, and a rung changes only
past a margin: up at 1.5 times the next rung's threshold, down below 0.67 times its own (`DEFAULT_HYSTERESIS`). With
no record it takes the highest rung the size reaches. So a group of the large document is collapsed when its page is
fitted, and opens only after a few steps in.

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
between them (`DEFAULT_TILE_PX` and `DEFAULT_TILE_BUDGET`). An edit **stales** only the tiles its changed boxes meet,
which rebake once the edit has held still for a frame.

Tiles win on a large layer viewed far out and rarely edited, such as a backdrop or a map under the editable layer.
Stoat leaves them off: every edit lands on the layer its boxes are on, and collapsed groups already make the fitted
page cheap without holding textures. See [Tiled layers](reference/04-drawing/12-large-scenes.md#tiled-layers).

## Streaming

A `SceneSource` answers the nodes of one cell of a grid over the world, and `streamScene(scene, source)` adds a
cell's nodes when its load lands and removes them once the view leaves (`useSceneStream` in a component, updated
from `onViewChange`). Both happen inside `scene.untracked`, so a pan records nothing. A streamed node that a recorded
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
would repeat all of them. See [The render worker](reference/04-drawing/12-large-scenes.md#the-render-worker).

## The edit path

A technique has to pay for itself while the document is being edited, and cost nothing measurable where it cannot
help. `tests/perf/README.md` records the engine's benchmarks, each run before and after a technique went in. With 1%
of 100,000 nodes on screen, the visibility index cut a frame's build from about 90 milliseconds to under 2, and a frame
of a drag by as much, since an edit updates the index in place. With 100,000 nodes in groups small enough to collapse,
level of detail cut it from about 160 milliseconds to 1. On scenes wholly on screen and with no ladders, where neither
can help, the runs differ by no more than their noise.

So the reason to leave one off is seldom its cost. It is that its condition is gone: culling when a layer's output is
shown under another view, collapsing when small groups must still show what is in them, tiles on a layer that changes
every frame, streaming when the document is saved whole, and the worker when the painters cannot be registered in one.
Stoat makes the two it can switch into preferences, aliased into the View menu as Chapter 28 did with snapping:

```ts
--8<-- "stoat/src/steps/36-large/prefs.ts:large-prefs"
```

## The example

The techniques above say nothing of where the document comes from, or of what else in the app has to change to hold
it. Open large document is a command like Chapter 32's New, named in the File menu. It builds the document in a scene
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

Chapter 32's session cannot keep it: that saves the whole scene to `localStorage` a moment after each change, and a
site's `localStorage` holds a few megabytes. So a document past 5,000 nodes gets other session options. Nothing is
saved after a change, only as the page is hidden or closed, and a toast says so if storage refuses. A reload then
opens the last document Stoat could keep, and Save writes the large one to a file:

```tsx
--8<-- "stoat/src/steps/36-large/Stoat.tsx:large-session-options"
```

The panels change too. The Boxes and Paint order tabs draw a row per node, and the kit's lists draw every row they are
given, so past 2,000 nodes each tab shows a line instead (`Panels.tsx`). And both canvases zoom further out. A page of
the large document fits the main canvas at about 11%, and less in a narrow one, so its least zoom is now 2%; the
overview shows all ten pages, and its least zoom is whatever fits them (`overview.ts`).

## Testing the step

```tsx
--8<-- "stoat/src/steps/36-large/Stoat.browser.test.tsx"
```

Both tests open the large document. The first reads the pixel at one box's middle: with the page fitted it is the
group's panel color, since the group is collapsed; at 100% it is the box's fill; and zoomed out far enough for the
block, it is the fill still. The second reads the readout at 100%, where fewer than 1,000 of more than 50,000 nodes
are painted, then presses a box with Mod+Alt and finds that box in the inspector. Nothing asserts on time, which would
vary with the machine; the count of nodes painted does not.
