---
packages: [core, tiles, renderer]
---

# 4.12 Large scenes

What keeps a frame's cost near what is on screen rather than what is in the scene: a visibility index that
prunes subtrees the view cannot see, level of detail that draws a small node or group as something cheaper,
tiled layers kept as pyramids of baked textures, and a render worker that moves the scene walk and the painting
off the page. This page also says where each is benchmarked.

| Import path | What it holds | React |
|---|---|---|
| `@weasel-js/core` | `createReachTree`, `BOX_NONE`, `BOX_SOME`, `BOX_ALL`, the reach types, `indexedCandidates`; `createLodWalk`, `createLodState`, `poseSizeOf`, `paintLodBox`, and the ladder exports; `createTileHost`, `tileHostOf`, `createSceneTileSources`, `DEFAULT_TILE_PX`, `DEFAULT_TILE_BUDGET`, `TileOptions`, `TileDamage`, `TileBudgetOptions`; `startSceneRenderWorker` and the worker handle types | The worker views (`<SceneViewCanvas worker>`, `<SceneCanvas worker>`) are components; everything else is plain functions |
| `@weasel-js/core/render-worker` | What a worker module imports: `serveSceneRender`, `hostSceneRender`, `SceneRenderServeOptions`, `RenderPort`, `SceneMirrorOptions`, `WorkerAnimation`, `WorkerAnimationContext`; `registerNodeShape`, `refreshNodeShapes` and the painter types (`NodeShapeEntry`, `RegisterNodeShapeOptions`, `NodePaintCtx`, `NodeInk`, `NodeInkCtx`, `NodeSilhouetteCtx`) for the page's painters, and `defaultDrawOne` with `defaultPaintBounds` and `PaintBoundsFn` for a worker `drawOne` that defers to it: a wrapping `drawOne` keeps culling by passing `paintBounds: defaultPaintBounds`. Kept off the main entry so a worker bundle reaches no component and no stylesheet | No |
| `@weasel-js/tiles` | `createPlaneScheme`, `planeFloor`, `boxesMeet`, `LEVEL_SLACK`, `TileCache`, `DEFAULT_MIN_TILE_COUNT`, `TilePyramid`, `subRect`, `TileStream`, and their types. No GPU, no DOM, no dependencies; core depends on it | No |
| `@weasel-js/renderer` | `RendererTiles`, `TileBake`, `TileTexture` (types); a renderer's `tiles` | No |

Painters and a ladder as a painter's entry field are [§4.6](06-painters.md#level-of-detail). The scene slot's
`cull`, `paintBounds`, `lod`, and `tiles` fields, and retained layers, are
[§4.5](05-render-layers-and-slots.md). The renderer is [§4.2](02-the-renderer.md) and the paint loop
[§4.4](04-the-paint-loop.md). Rendering off screen is [§4.10](10-rendering-off-screen.md). Streaming cells into a
scene is [§3.20](../03-the-scene/20-streaming.md), and the change feed every index here updates from is
[§3.14](../03-the-scene/14-the-change-feed.md). Picking is [§5.16](../05-input/16-picking.md), and 3D is
[§10.1](../10-other-spaces/01-3d.md).

## The visibility index

A **reach tree** holds two boxes per node: its **own** box, and its **reach**, the union of its own and every
descendant's reach, under each copy its container paints. It updates from the scene's touched-ids feed, so a
touched node and its ancestors recompute and nothing else does. Three indexes are built on it: the render
index the culled walk prunes by, the pick index, and kernel3d's 3D pick index.

### Reach trees

```ts
function createReachTree(source: ReachSource, wideAt = WIDE_AT, damage?: ReachDamage): ReachTree;
```

Nothing in a reach tree is 2D. A box is `[min…, max…]` in `source.dim` dimensions, laid out in one
`Float64Array`, own box then reach per node. The tree is built on its first `ensure`.

| `ReachSource` | Meaning |
|---|---|
| `dim` | Dimensions of every box. |
| `changesSince(token?)` | The scene's touched-ids feed (`SceneTouches`). `ids: 'unknown'` builds the tree again from the whole scene. |
| `childrenOf(id)` | Children in sibling order; `null` is the roots. |
| `parentOf(id)` | The parent, `null` for a root, `undefined` for a node not in the scene (which drops its record). |
| `ownBox(id, out, at)` | Write the node's box at `out[at…]` and answer a `BoxKind`. |
| `tagsOf(id)` | The node's tag bits. |
| `imagesOf?(id)` | The copies a container paints its children in, each a `BoxImage`, or `null`. |

A `BoxKind` is `BOX_NONE` (0: paints nothing, meets nothing), `BOX_SOME` (1: read the coordinates), or `BOX_ALL`
(2: nothing bounds it, so no query prunes it).

| `ReachTree` | Meaning |
|---|---|
| `ensure(rebuild = true)` | Bring every box up to date and answer true. When only a whole build would do and `rebuild` is false, forget every box and answer false. |
| `invalidate()` | The next `ensure` builds from the whole scene. |
| `childrenMeeting(parent, children, q)` | Those of `children` whose reach meets `q`, in their order. |
| `collect(q, visit)` | Every node whose own box meets `q`, in tree preorder, until `visit` answers false. |
| `reachOf(id)` | A node's reach (`null` for the roots together): a copy of its box, `'all'`, or `null` when it paints nothing or is not held. |
| `stats()` | `{ builds, records, wide }`. |

A `ReachQuery` is `{ wanted, regions }`. A node meets it when one of its tag bits is in `wanted` and its box meets
that bit's region; a wanted bit with no region meets everywhere. A `ReachRegion` is `{ box }`, `{ planes }` (the
inside of every `HalfSpace`, such as a frustum), or `{ ray }`, where a `ReachRay` is `{ origin, dir, tMax }` and a
reader may shorten `tMax` as it finds nearer hits.

- **Meeting is closed:** a box touching the region meets it.
- **Updates climb.** Touched records recompute deepest first, and a parent recomputes only when a child's reach
  moved or the child joined it.
- **A wide container** (at least `WIDE_AT`, 64, children) indexes its children's reaches in a BVH, plus a list of
  the unbounded ones, so `childrenMeeting` costs what it finds. It stays wide until it falls below half that.
  Children that join at the end keep the ranks of the rest; any other reorder ranks them again.
- **A container whose reach lies wholly inside every wanted region** answers all its children without asking.
- **A list other than the source's children** is asked one child at a time.
- **`damage`**, a `ReachDamage` `(box, id?, tags?)`, hears each moved box as it was and as it is, before and
  after an update, or `'all'` on a rebuild or an unbounded box. A node's own box comes with each copy the
  containers above paint of it, up to 64 copies, past which the copying container's reach stands for them.

### The render index

When the scene slot culls (`cull`, or `<SceneViewCanvas cull>`, with a `paintBounds`), the walk asks a render
index which children of each container can paint in the view, and never walks the subtrees that cannot. The
index is internal; these are its rules.

- **Scenes under 512 nodes are walked whole** (`PRUNE_FROM_NODES`): the walk costs less than asking.
- **Boxes come from the slot's `paintBounds`** at each node's drawn pose, the same function the per-node cull
  reads, except that under `defaultPaintBounds` a group that paints nothing of its own is boxed at its pose box
  rather than everywhere.
- **A tree per zoom octave.** A stroke sized in screen pixels widens a box as the view zooms out, so boxes are
  taken at the view's scale rounded down to a power of two, which holds for every scale up to the next. Crossing
  one builds a tree for the new octave; three are kept per index, least recently used dropped. Scale-dependent boxes
  participate in subtree pruning when their provider declares `boundsShrinkWithZoom`. A provider can declare it
  when its box at one scale encloses its paint at every larger scale.
- **Four indexes per scene,** one per `paintBounds` and `toPose` pair. An inline function is a new pair every
  render, and a new index.
- **A tag bit per layer,** for 30 layers; layers past that share one bit, which meets everywhere. The query's
  region is the view's world box widened by one screen pixel.
- **A tile bake** may use a tree kept at a coarser octave rather than build one: its boxes are wider, so it
  prunes less but never wrongly.
- A change to the stroke markers' generation rebuilds the tree, since a marker's shape moves every box that
  draws one.

### The pick index

Every scene keeps a pick index per pose descriptor, a reach tree over each node's **broad box**: a world box no
query accepts a hit outside of, before the query's own screen-pixel slop. It is the union of the box a region
query reads and the frame box a point query reads, grown by the ink's outset, or a derived node's path box grown
the same way. The ink's outset measured in screen pixels cannot sit in a world box: the index keeps the largest
it has seen, which only grows, and widens each query by it.

- **A node under a copying ancestor, or one that cannot be boxed** (a throw, a non-finite or inverted box), is
  `BOX_ALL` and meets every query.
- **Build when still.** After a change the feed cannot name, the first pick walks the scene and only records
  its state; the next pick that finds the scene unchanged builds. A scene changed that way before every pick
  never pays for a build; one edited by ops keeps its index and updates the nodes edited.
- **Past half the scene,** an index lookup costs more than the walk, so the lookup answers `null` and the pick
  walks.

`indexedCandidates(scene, descriptor, broadFor)` is what a scene pick source's `candidates` answers: the
candidates in render order, or `null` to walk. It answers `null` while the index is not built, when `broadFor`
answers `undefined` for a layer, or when a box is NaN.

kernel3d's `WorldPickIndex` is a reach tree of `dim` 3 over each node's world box as shown, asked with a ray
(`nearestOnRay`, `onRay`, which shorten `tMax` as they find nearer hits) or the half-spaces of a screen rect
(`inScreenRect`). It rebuilds whole only when the feed cannot say what changed, or the world takes a new `scene`
or `bounds` function ([§10.1](../10-other-spaces/01-3d.md)).

## Level of detail

A walk picks one **rung** per node per frame by its size on screen and hands it to the painter as `ctx.rung`.
`Ladder`, `Rung`, `BUILT_IN_RUNGS`, `DEFAULT_HYSTERESIS`, `rungIndexAt`, and `paintLodBox` are
[§4.6](06-painters.md#level-of-detail). This section covers the walk.

```ts
function createLodWalk<TNode extends LadderNode, TPose>(args: {
  shapes?: NodeShapes; dpr: number; state?: LodState; key?: string; options?: LodOptions;
  selected?: readonly string[]; clock?: LodClock;
  sizeOf?: (node: TNode, pose: TPose) => number; pixelsPerUnitAt?: (node: TNode, pose: TPose) => number;
}): LodWalk<TNode, TPose>;
// LodWalk: pick(node, pose, view): LodPick | null; end(): void
// With pixelsPerUnitAt: pick(node, pose): LodPick | null; end(): void
```

**Which rungs a node has**, first that applies:

1. **Its own `lod`** (`NodeLod`, `{ as, fromPx }[]`), over its painter's ladder: each `as` names one of the
   ladder's rungs or a built-in, and a name neither knows draws `'full'`.
2. **Its painter's `ladder`.**
3. **For a group, `collapseBelowPx`,** when the options set it. A page and the page run are structure, not content
   (`isPageStructure`), and never take it: what they hold is walked at every size, each node at its own rung.

A node without a ladder, or with only a plain `'full'` rung, draws in full. The walk returns `null` once any fade to full settles.

**Its size** defaults to the longer edge of the pose box after its rotation, affine transform, and view scale, in device pixels.
A ladder's `sizeOf(node, pose)` supplies a world length, multiplied by device pixels per world unit. A size of `Infinity`
or NaN takes the finest rung and records that choice for hysteresis and replay. The rung is then `rungIndexAt` from the rung the node showed last under the same
walk key, which gives hysteresis; with no record, the highest rung the size reaches. A host whose size on screen
depends on where a node is passes `sizeOf` and `pixelsPerUnitAt` and no view; kernel3d's `drawnNodes3d` does.

**A change of rung** is made in one frame, or with `state` and a `clock` (`{ now, reducedMotion() }`) over `fadeMs`: the
pick then carries `fade` (`{ from, t }`), both drawings are drawn, and the state is `fading()` until it settles.

| `LodOptions` | Default | Meaning |
|---|---|---|
| `collapseBelowPx` | off | Every group with neither a `lod` of its own nor a ladder from its painter draws `'none'` below 2 device pixels (or below this value, if smaller), `'box'` up to this many, and `'full'`, its children walked, from here up. The default hysteresis applies. A page and the page run are left out. |
| `fadeMs` | each ladder's own | How long every change of rung takes in this view, in milliseconds, kept under `prefers-reduced-motion`. 0 makes each in one frame. |

`collapseBelowPx` is set on the scene slot's `lod` (`<SceneCanvas layers={{ scene: { lod: … } }}>`), crosses to a
render worker as its `lod` input, and is `buildSceneViewCommands`' `lod.options`. A node's `lod` is set with
`scene.setLod(id, lod)` (`null` clears it), saves with the node, and loads only as a list of `{ as, fromPx }`
whose `fromPx` is a number other than NaN; an infinite threshold is a rung never reached.

### `LodState`

`createLodState()` makes one view's record of what it drew each node as last frame, which hysteresis and
picking both read. `<SceneCanvas>` makes one per canvas, and within it one per `<CanvasView>`; `<SceneViewCanvas>`
makes one, or writes its `lodState` prop; a render worker keeps its own.

| `LodState` | Meaning |
|---|---|
| `rungOf(id)` | The rung the view drew `id` at last frame; `undefined` for a node not visited or with one rung. |
| `skips(id)` | Whether `id` was drawn at a rung that skips its children. |
| `collapsedAbove(ancestors)` | The outermost of `ancestors` (innermost first) drawn at a skipping rung, or `null`. |
| `paintedOver?(id)` | What `id` painted over its children last frame (`overChildren`), or `undefined`. |
| `overPaints?()` | The nodes `paintedOver` answers for, with their commands, leaving out the kit's own `data.label`, which the pick index boxes from the scene. |
| `size()` | Rungs held: at most what the last frame's walks visited. |
| `generation?()` | Moves when a walk ends having chosen otherwise than the last. |
| `skipping?()` | Each node drawn at a skipping rung, with the rung. |
| `fading?()`, `subscribe?(fn)` | Whether a change of rung is under way, and a call as each walk ends with one. |
| `within?(viewId)`, `keepWithin?(viewIds)` | The record of a view declared on this one's canvas, and dropping those of views gone. |
| `begin(key)` | Start a walk under `key`, one per scene layer painted; answers a `LodWalkRecord` (`prev(id)`, `record(id, pick)`, `recordOver?(id, commands)`, `end()`), and `end` replaces the key's record whole. |
| `keep(keys)` | Drop the record of every walk key not in `keys`, as when a scene layer stops being painted. |

A walk with no `state` picks each rung afresh, with no hysteresis. That is what a tile bake and an export do: a bake
is no frame of the view's, so it records nothing.

### What is drawn is what is hit

A pick on a `<SceneCanvas>` reads the canvas's `LodState`:

- **A node drawn at `'none'` cannot be hit.**
- **A node inside a subtree drawn as one skipping rung cannot be hit;** the group drawn as that rung answers for
  it, as one candidate even to a query that leaves groups out, so the marquee and the lasso take it as one item.
- **A canvas a render worker paints** has its record in the worker, which posts the nodes whose rung enters or leaves
  one that skips children with the frame that changed them. The page works the other rungs out.
- **Each view reads its own.** A pick in a `<CanvasView>` reads that view's record. One asking through a view the canvas
  does not draw (another scale or offset, or its own `alphaOf` or layer gate) reads no level of detail.
- **Snapping** asks `SnapCollect.drawnAs` ([§5.18](../05-input/18-snapping.md)), and an affordance
  `ChromeState.drawnNow()`.

## Tiled layers

A **tiled layer** keeps its pixels as a tile pyramid: square tiles baked at power-of-two scales in the layer's
own world space, so a zoom draws the tiles it holds and bakes only what is missing, under a frame budget, a
coarser or finer held tile standing in meanwhile. The pyramid's logic is in `tiles`, which holds no GPU; core's
tile host bakes through the renderer's `tiles`.

`<SceneCanvas tiles={{ backdrop: {} }}>` tiles scene layers by id, merged over the scene slot's own `tiles`. It is
a view's choice, not the document's: nothing of it is saved. Any `RenderLayer` takes `tiles` too.

| `TileOptions` | Default | Meaning |
|---|---|---|
| `tilePx` | `DEFAULT_TILE_PX`, 512 | A tile's side in texels, without its 1-texel gutter each side. Changing it drops the layer's tiles. |
| `maxLevel` | none | The finest level; past it the layer draws live, so a deep zoom stays sharp. |
| `floorTiles` | 2 | The floor holds the layer's whole reach in at most this many tiles a side; at least 2. |
| `fadeMs` | 160 | A new tile's crossfade over its stand-in. |
| `bounds()` | the scene's reach, for a scene layer | Where the content lies, `[x0, y0, x1, y1]`. Absent or `null`, there is no floor, and nothing stands in for a tile until it is baked. |
| `damage` | the scene's, for a scene layer | Where content changed (`TileDamage`). Without one, only the layer's `deps` moving stales its tiles, all of them; with neither, the layer is taken to be still. A different object than last frame's stales every tile. |
| `live(data)` | none | Whether this frame draws the layer live in place of its tiles. `data` is what the layer's `draw` is handed. |

- **Draws live instead:** a screen-space layer (with a warning), a layer with `effects`, a parallax scene
  layer, whose plane moves against the world tiles are kept in, a frame whose `live` answers true, and a scene
  layer while the canvas's debug sink records each node it paints (bounds, ids, origins, or a highlight), as
  `DebugSink.wantsNodeRecords` answers. A bake records nothing into the sink.
- **`deps` must not read the view:** their moving stales every tile. A tiled scene layer's `deps` are removed,
  since its damage keeps it.
- **A bake is culled to its tile** whatever the slot's `cull` says, picks rungs with no `LodState`, and is drawn
  with `dims.bake` set.
- **An edit in progress draws live** through the spots its stale tiles cover, while those spots are no more than
  a quarter of the screen's, in place of their quads; the tiles rebake once the edit has held still for a frame.

### The budget and the host

```ts
function createTileHost(baker: TileBaker, budget?: TileBudgetOptions, clock?: () => number): TileHost;
```

A canvas's tiled layers share one host per renderer, made the first frame any layer is tiled
(`tileHostOf(renderer)` reads it, or `undefined`). The canvas's `tileBudget` prop (`<Canvas>`, `<SceneCanvas>`)
sets its budget, and a change applies from the next frame with the tiles held kept; a host made by hand takes its own.

| `TileBudgetOptions` | Default (`DEFAULT_TILE_BUDGET`) | Meaning |
|---|---|---|
| `ms` | 10 | Milliseconds a frame may spend baking, across every tiled layer; the first bake of a frame runs however long it takes. 0 pauses bakes. |
| `tiles` | 4 | Tiles a frame may bake, which caps GPU work a clock cannot see. 0 pauses bakes; what is held still draws. |
| `bytes` | 256 MiB | Bytes the tiled layers hold together, an equal part each. Soft: a layer keeps its floor and on-screen tiles past its part rather than leave the screen blank. |

| `TileHost` | Meaning |
|---|---|
| `layerFrame(layerId, opts, view, dims, draw, deps)` | The commands drawing the layer from its tiles under `view`, in world space; `draw` is the layer's own, called under a tile's view to bake it. |
| `endFrame()` | Free the pyramids of layers this frame did not draw, and the scratch buffer if no tile finished. |
| `owesFrame()` | Tiles are still wanted, fading, or part-baked: draw another frame. |
| `setBudget(budget)` | Share `budget` from the next frame on, unset fields at their defaults; the tiles held stay. |
| `stats()` | `TileHostStats`: `baked` (tiles finished this frame), `bakeMs` (CPU), `standIns`, `liveDraws`, `held`, `bytes`. |
| `dispose()` | Free every tile. |

A `TileBaker` is the shape of a renderer's `tiles`: `bake`, `begin`, `release`, `idle`, `bytes`, `generation`.
When `generation` moves, every texture went with the context and the host starts over.

### Damage

`TileDamage` is `since()`, the boxes changed since the last call (`'all'`, or `[]` for nothing), and an
optional `reachPx(box)`: how far paint sized in screen pixels reaches past that box, which stales a tile where
the box grown by that many texels at the tile's own level meets it. A host reads each feed once a frame and hands
its boxes to every layer given it, so two canvases need a feed each.

```ts
function createSceneTileSources(scene, paintBounds, toPose?): (layer: string) => SceneTileSource;
// SceneTileSource: { bounds(): TileBox | null; damage: TileDamage }
```

A tiled scene layer gets its `bounds` and `damage` here unless its `TileOptions` give them. One reach tree serves
every layer of the scene:

- **Boxes are taken at 1/16 scale,** so a screen-sized stroke is boxed as it draws 16 times zoomed out. Each
  node's box at scale 1 beside it gives the screen-pixel reach `reachPx` answers.
- **`bounds()`** is the whole scene's reach, which holds every layer's, so the floor errs wide.
- **Each layer's queue** collapses to `'all'` past 256 boxes, so a layer that stops reading holds one entry.
  Layers past the 30th share a tag bit and take each other's damage. Asking twice for one layer answers the
  same source.

### Baking in parts

A tile whose bake would pass what the frame has left is baked over several frames, each part culled and clipped
to its own square of texels. The host learns each level's cost per texel from the parts it bakes.

- **Parts split in quarters,** never below 1/16 of the tile's side; at a level with no measured cost, the first
  part is a quarter of the side.
- **A part may always cost 2 ms,** even when the frame has nothing left, so a bake always moves.
- **One tile is part-baked at a time.** It keeps its place while asked for this frame or the one before;
  another tile asked first meanwhile bakes only whole. Not asked for two frames, it is thrown away.
- **Damage meeting the part-baked tile,** gutter included, throws it away, and its next bake starts over.

### The pyramid (`tiles`)

A **scheme** names tiles by key and answers their structure; a `TilePyramid` holds the tiles in a `TileCache` and
plans each frame over it. Boxes are `[min…, max…]` in the scheme's dimension, so a scheme over a plane, a cube's
faces, or a volume fits the same cache and planner.

| `TileScheme<K, V>` | Meaning |
|---|---|
| `dim`, `idOf(key)`, `levelOf(key)` | Dimension; a unique string per tile; its level. |
| `parentOf(key)`, `childrenOf(key)` | One level coarser (`null` at the top); one finer. `childrenOf` may throw a `RangeError` where it cannot name them. |
| `boundsOf(key)`, `texelsPerUnit(key)` | The tile's extent; texels per world unit at its level. |
| `keysMeeting(box, level)` | The tiles at `level` meeting `box`; none for a box with a side of no length. |
| `levelFor(view, prev)` | The level a view wants, given the last one shown. |
| `wanted(view, level)` | `WantedTile`s (`key`, `priority`, `ring?`): on screen nearest the center first, then a ring past the screen, never drawn. |
| `shownCount?(view, level)` | How many tiles are on screen, without listing them. |

`createPlaneScheme(tilePx = 512)` is the plane's: `PlaneTileKey` `{ z, x, y }`, a tile at level `z` covering
`tilePx / 2^z` world units a side, `texelsPerUnit` `2^z`. Its `PlaneTileView` is `{ box, pxPerUnit, motion?,
ring? }`: the world box on screen, device pixels per unit on the larger axis, the movement since last frame
(the ring leans toward it), and ring tiles (default 1). `levelFor` keeps the last level until `log2(pxPerUnit)`
passes its boundary by `LEVEL_SLACK` (1/16), and never picks a level so fine that a tile index near the view
stops being an exact integer.

`planeFloor(scheme, tilePx, bounds, floorTiles = 2)` is the tiles holding `bounds` at the finest level where it
spans at most `floorTiles` a side; it throws a `RangeError` when `tilePx` is not the scheme's or `floorTiles` is
below 2. `boxesMeet(a, b, dim)` counts touching edges out.

| `TilePyramidOptions` | Default | Meaning |
|---|---|---|
| `scheme` | required | |
| `floor()` | required | Tiles always held, never evicted, so something can stand in. |
| `bytesOf(payload)`, `release(payload)` | required | Size and free a payload. |
| `maxBytes` | `Infinity` | Bytes held at once. |
| `minCount` | `DEFAULT_MIN_TILE_COUNT`, 128 | The count bound never falls below this. |
| `maxLevel` | `Infinity` | Past it, and at a non-finite level, the frame answers `live`. |
| `fadeMs` | 160 | |
| `standInLevels`, `finerLevels` | 8, 2 | Levels searched above and below a missing tile for a stand-in; the floor is searched past them. |
| `bytesPerTile` | none | Lets the pyramid see when the screen alone would break the byte bound, and show a coarser level, fewer tiles at half the sharpness each step. |

`run(view, now, bake, budget)` plans and runs one frame and answers a `TileFrame`:

- **Bake order:** the floor, then what is missing on screen, then what is stale there, then the level above and
  the ring, as far as the byte bound leaves room. A stale tile rebakes once its damage has held still for a frame.
- **The `TileBudget`** (`ms`, `tiles`, `clock`) bakes at least one tile whenever any is wanted, unless `tiles` is 0.
  `bake(key)` answers the payload, or `null` for one not finished; a bake that arrives after an edit met it
  arrives stale.
- **`TileFrame`:** `level`; `draws` (`TileDraw`: `at`, `tile`, `source` as fractions of the tile, `alpha`), coarse to
  fine, each over the last; `live`; `baked`; `pending` (another frame is owed while above 0); `fading`; `stale`.
- **Eviction** is least recently drawn first, down to twice the working set (never below `minCount`) and within
  `maxBytes`, never a floor tile and never one drawn this frame.

`dirty(box, padTexels = 1)` and `dirtyAll()` mark held tiles stale; a stale tile still stands in until its
rebake lands. `clear()` frees every tile. `subRect(scheme, outer, inner)` is where `inner` lies in `outer`, as
fractions.

### On the GPU

A renderer's `tiles` (`RendererTiles`) bakes draw commands, in a tile's own texel space (a texel to the unit,
y down), into a texture drawn by a `TileDrawCommand` ([§4.1](01-draw-commands.md#tile)).

| `RendererTiles` | Meaning |
|---|---|
| `bake(commands, size)` | A new `TileTexture`, `size` texels a side, or `null` where the context is lost. Call between frames, never inside `render`. A `size` past the device's largest texture throws a `RangeError`. |
| `begin(size)` | A `TileBake` for a tile baked over several calls: `draw(commands)` adds over what is there (false once the context was lost), `finish()` keeps it as a tile or `null`, `cancel()` frees it. |
| `release(tile)` | Give the texture back; freed textures are pooled for the next bake, 16 across every size. |
| `idle()` | Free the scratch buffer, once a frame baked nothing. |
| `bytes`, `count`, `generation` | GPU memory held (pool and scratch included); tiles held; bumped when every tile was lost at once. |

A tile is drawn into a scratch buffer multisampled as the canvas is, then resolved into a single-sampled texture
sampled bilinearly.

### Retained groups drawn in tiles

A retained group ([§4.1](01-draw-commands.md#retained-groups)) larger than `RETAIN_TILE` (1024 device pixels) a
side is drawn into its surface a scratch-buffer tile at a time, each tile drawing only the commands whose
device box meets it, at any depth of nested groups. A group with effects, `isolate`, or its own composite is kept
or dropped whole.

## The render worker

A scene view can be painted by a worker, into a canvas handed to it with `transferControlToOffscreen`. The page
sends scene changes, never draw commands, so the walk, every painter, tessellation, and text layout move to the
worker. Hit-testing, input, selection, and overlays stay on the page, which still holds the scene.

| Side | Entry | React |
|---|---|---|
| Page | `<SceneViewCanvas worker>`, `<SceneCanvas worker>` | Yes |
| Page, no React | `startSceneRenderWorker(worker, canvas, inputs, options?)`, driven by a frame loop of the host's own | No |
| Worker module | `serveSceneRender(options?)`, or `hostSceneRender(port, options?)` over a `RenderPort` (several hosts may share a worker, one per port). Each answers a stop | No |

| `SceneRenderServeOptions` | Default | Meaning |
|---|---|---|
| `drawOne` | `defaultDrawOne` | Paints one node. A shape the page registers must be registered in the worker module too. |
| `paintBounds` | `defaultPaintBounds` with the default `drawOne` | For a page that asks for `cull`. |
| `scene` | | `SceneMirrorOptions`: the registry the worker's scene resolves node functions against, and its `composition`, `layoutFrame`, and `quantize`. Match the page's. |
| `shaders` | | Programs from `registerProgram`. |
| `animations` | | `WorkerAnimation`s the page plays by key. |
| `flattenTolerance`, `imageMinification`, `retainBudget` | | The worker renderer's options. |

### What the page sends

| `SceneRenderInputs` | Meaning |
|---|---|
| `scene`, `view`, `width`, `height` (CSS pixels) | |
| `dpr` | Default `devicePixelRatio`, read per frame. The worker sets its own `globalThis.devicePixelRatio` to it. |
| `cull`, `lod` | As the scene slot's. |
| `alphaFor` | Called on the page for every node each frame; only changed alphas cross. |
| `clock` | A `FollowedClock` the worker's animator follows; without it, the page's frame times. |
| `extraCommands` | World-space commands over the scene, sent whole whenever the array changes. |
| the `SceneViewLayers` fields | Layer visibility and order. |

- **The scene mirror.** The worker holds a real `Scene`, built with `loadScene` from the page's `scene.toJSON()`
  and brought to each delta with `reconcileSpecs`, so it walks exactly as the page would. Function fields cross as
  their registry keys; a node whose function has no key fails `toJSON` on the page, as it fails a save.
- **The diff.** On a frame where the content version moved, the page reads the nodes the touched-ids feed names,
  or the whole scene when it cannot say, and sends the nodes whose fields changed by reference, removed ids, and
  the whole preorder when it moved. A change to the layer stack or document values resets the mirror. Pose
  overrides cross with their `data` function already applied; scroll offsets cross all at once.
- **Pick ids** cross with the nodes they introduce, so the worker numbers nodes as the page's `scenePickIds(scene)`
  does.

### Frames

The worker runs no loop. The page's frame loop calls `sync()`, which sends one frame; the worker paints it as it
arrives, so it paints nothing while the canvas is off screen or the tab hidden. **One frame is in flight at a
time:** a `sync()` while one is out marks a frame owed, and the worker's answer asks for it. A frame unanswered
for the timeout counts as lost, and the next carries everything.

| `SceneRenderWorker` | Meaning |
|---|---|
| `update(inputs)` | Change what the next frame paints; fields left out keep their value. |
| `sync()` | Send what changed and ask for a frame. `false` once failed or disposed. |
| `subscribe(fn)` | Hear when a frame is due: the scene, its overrides, or the worker's own pixels moved. |
| `animator` | The `WorkerAnimator`. |
| `resumed()` | The frame loop is back after unseen time, which the animator does not count unless it follows a clock. |
| `readIds(rect, options?)` | The pick ids the last frame painted over `rect`, a round trip away. `null` when there is no answer. |
| `snapshot()` | What the canvas shows, as an `ImageBitmap`, or `null`. |
| `status`, `subscribeStatus(fn)` | `RenderWorkerStatus`. |
| `dispose()` | Stop the worker, and its context with it. |

### Worker animations

An animation is code, so the worker module registers each `WorkerAnimation` under a key, and the page plays it by
that key. A program receives a `WorkerAnimationContext` (`animator`, the worker's `scene`, `params`) and returns
the `AnimationHandle` to steer, or nothing. Its color and trim overrides paint as an `animator` does on the page.
The program's pose overrides and proposed nodes stand alongside the page's. A write to the worker's document
state is overwritten by the page's next change.

| `WorkerAnimator` | Meaning |
|---|---|
| `play(program, params?)` | A `WorkerAnimationHandle` (`id`, `cancel`, `pause`, `resume`, `setTimeScale`). `params` must survive `structuredClone`, or it throws a `TypeError`. |
| `cancelKey`, `pauseKey`, `resumeKey` | By the keys programs gave what they started. |
| `cancelAll`, `pause`, `resume`, `setTimeScale` | Every run. |

Each call goes with the next frame, after that frame's scene changes. While no frame goes, a call that settles an
earlier one replaces it, and a run canceled before it was sent never starts. The animator moves only on frames,
at the time each carries.

### Health

Every request (a frame, a snapshot, an id read) waits at most the timeout (`RenderWorkerOptions.timeout`, the
views' `workerTimeout`; `DEFAULT_WORKER_TIMEOUT`, 10 000 ms; `Infinity` waits forever), then settles as missing
and sends a ping.

| What happens | `status` |
|---|---|
| The canvas is handed over, not yet taken | `{ state: 'starting' }` |
| An error before the worker's first message | `failed`, reason `'startup'` |
| No context on the canvas | `failed`, `'init'` |
| A ping unanswered for another timeout | `failed`, `'unresponsive'` |
| No `ready` within the timeout of handing over the canvas, then a ping unanswered too | `failed`, `'unresponsive'` |
| An error after it started, or one the worker caught; a frame it could not take in | `running`: what waited is answered as missing or lost, and later frames go |

A failed worker is terminated and every request after it answers as missing. A canvas can be handed over only
once, so recovery is a new canvas: `WorkerCanvasHandle.restart()` (the views' `workerRef`; `ref.worker` on
`<SceneCanvas>`) mounts one and calls `worker` again, and its `status` follows the workers across restarts, the
first failure among several first.

### `<SceneCanvas worker>` { .react }

The canvas's layers are cut into runs by who paints them, each run its own canvas in one stack: the page paints
what is below the scene and what is above it (ghosts, selection chrome, overlays, the canvas that takes input),
and a worker paints the scene layers. A page layer between two scene layers cuts the scene in two, each part with
a worker of its own; `worker` is called once per part, and the ref's animator plays in every one. In worker mode
the scene slot takes data only (`cull`, `lod`, `ghostAlpha`); `drawOne`, `paintBounds`, `animator`, `backend`,
`paintInto`, and `inputElement` are type errors. `readIds` and `pickAt` read every canvas of the stack, the
worker's a round trip away; `readIdsSync` answers `null`, so `geometry.picking: 'pixels'` walks the shapes.

## Measured costs

All are fleet jobs (`onto do --kind bench`), and their raw runs are under `tests/perf/recorded/`. The commands
and full tables are in `tests/perf/README.md`. `docs/PERF.md` holds no entry for these subjects.

| Subject | Benchmark | A figure read there |
|---|---|---|
| The render index | `tests/perf/scene/visibility.bench.ts`: a culled frame's commands, no GL, edits, and heap | 100k flat nodes, 1% on screen: 92.136 ms before the index, 1.698 after; about 218 bytes a node (Apple M3 Max, 2026-11-19). |
| Level of detail | `tests/perf/scene/lod.bench.ts` | 101k nodes in 1000 groups at 10 px, collapsed below 24 px: 160.953 ms before, 0.965 after (2026-11-21). |
| Tiled layers | `tests/perf/tile-zoom.spec.ts`: 100k rects zoomed 64× and back, live against tiled | Whole zoom median 2.185 ms live, 0.880 tiled, p95 79.910 against 11.085; tiles peaked at 249.9 MiB of 256 (2026-11-21). |
| Streaming | `tests/perf/scene/stream.bench.ts` | `streamScene` frame median 2.535 ms, with 0 undo entries against 2378 for recorded edits (2026-11-21). |
| Retained groups in tiles | `tests/perf/retain-redraw.spec.ts` | 4 layers of 1,000 commands at 2560 × 1600: 4.8–5.4 ms tiled at 1024, 5.0–5.9 untiled (2026-11-03). |

The pick index and the render worker have no benchmark there.

## Read from

`packages/core/src/canvas/reach/` (`reachTypes.ts`, `reachTree.ts`, `reachBoxes.ts`, `reachRec.ts`,
`reachRegion.ts`, `reachCopies.ts`, `wideChildren.ts`, `boxes2d.ts`, `sceneVisibility.ts`, `tileDamage.ts`),
`packages/core/src/canvas/` (`paintCull.ts`, `buildSceneTree.ts` for `SubtreeCullFor`, `buildSceneLayer.ts`,
`sceneSlotWiring.ts`, `tileHosts.ts`, `pickWalk.ts`, `SceneViewCanvas.tsx`), `pickIndex/scenePickIndex.ts`,
`pickIndex/nodeBroadBox.ts`, `lod/` (`ladder.ts`, `lodState.ts`, `lodWalk.ts`), `SceneCanvas/props.ts`,
`SceneCanvas/workerProps.ts`, `SceneCanvas/usePointPick.ts`, `SceneCanvas/useSceneWorkerSurface.ts`, and
`renderWorker/` (`README.md`, `startSceneRenderWorker.ts`, `serveSceneRender.ts`, `sceneMirror.ts`,
`sceneDiff.ts`, `frameSync.ts`, `frameWriter.ts`, `workerAnimations.ts`, `workerAnimator.ts`, `workerHealth.ts`,
`statusRelay.ts`, `WorkerSceneView.tsx`, `workerStack.ts`); `packages/core/src/core/layers/` (`tiles.ts`,
`tileHost.ts`, `tileSplit.ts`, `tileQuads.ts`, `render.ts`), `packages/core/src/core/scene/` (`nodeLod.ts`,
`nodeTypes.ts`, `declaredFieldSetters.ts`, `snapshotShape.ts`), `packages/core/src/barrel/canvas.ts`,
`barrel/viewport.ts`, `import-shims/render-worker.ts`, and `packages/core/package.json`; `packages/tiles/src/`
(`index.ts`, `scheme.ts`, `cache.ts`, `pyramid.ts`, `pyramidLevel.ts`, `pyramidFiner.ts`, `bakeLedger.ts`,
`stream.ts`), `packages/tiles/README.md` and `package.json`; `packages/renderer/src/retain/` (`bakeTile.ts`,
`TileTextures.ts`, `tileCull.ts`, `RetainedSurfaces.ts`) and `packages/renderer/src/index.ts`;
`packages/kernel3d/src/picking/pickIndex.ts`; and `tests/perf/README.md` (2026-12-12).

Not yet covered here, and still to be read from the source: `TileStream` and `TileStreamOptions` in full (its load
order and bound are §3.20's), `TileCache` and `HeldTile` as a standalone API, `BakeLedger`'s rules for a bake
forgotten past its bound, the render worker's image and font requests (`workerImages.ts`), the protocol's message
shapes (`protocol.ts`), `useWorkerStack` and `WorkerCanvasStack`, and `CanvasWorkerSurface`.
