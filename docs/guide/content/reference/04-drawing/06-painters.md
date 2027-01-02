---
packages: [core, text-tools, measure, diagram]
---

# 4.6 Painters

A **painter** turns one node into draw commands. The scene slot calls a `drawOne` function for each node it
walks; the default, `defaultDrawOne`, asks a registry of **node shapes** which painter claims the node and
draws what that painter returns. A node shape (`NodeShapeEntry`) is more than its `paint`: it also answers the
node's silhouette, how that silhouette is inked for picking, the box its paint can reach, and the representations
it has at smaller sizes on screen. Teaching the kit a new kind of node means registering a node shape, not
replacing `drawOne`.

Everything on this page comes from the root of `@weasel-js/core` and needs no React; `InheritedPaint` and the
inheritance functions in `packages/core/src/core/scene/nodeFields/inheritedPaint.ts` are also on `@weasel-js/core/engine`. The painters other
packages ship are plain values: `TEXT_PAINTER` from `@weasel-js/text-tools`, `MEASURE_PAINTER` from
`@weasel-js/measure`, and `diagramShape` and `markShape` from `@weasel-js/diagram`. Those packages need React
elsewhere, and what installs their painters on a canvas (a preset, a contribution, `DiagramView`) does too.

The commands a painter returns are [§4.1](01-draw-commands.md). The scene slot, its `cull`, `paintBounds`,
`lod`, and `shapes` fields, and the preview ghost are [§4.5](05-render-layers-and-slots.md#the-scene-slot).
Paint values, `'inherit'`, `resolveFill`, and `resolveStroke` are
[§2.2](../02-foundations/02-paint-and-stroke.md). A node's `data`, `kind`, and `lod` are
[§3.2](../03-the-scene/02-nodes.md); derived paths are [§3.7](../03-the-scene/07-derived-nodes.md); `clip` is
[§3.8](../03-the-scene/08-what-a-container-does-for-its-children.md). Image nodes and effects are
[§4.9](09-images-shaders-and-effects-on-nodes.md). The level-of-detail walk, `LodState`, and
`collapseBelowPx` are [§4.12](12-large-scenes.md). Picking by ink is
[§5.16](../05-input/16-picking.md). Renders with no canvas are [§4.10](10-rendering-off-screen.md).

## `drawOne`

```ts
type SceneViewDrawOne<TData, TLayer extends string, TPose> = (
  node: SceneNode<TData, TLayer, TPose>,
  pose: TPose,
  view: View,
  ctx?: NodePaintCtx,
) => DrawCommand[];
```

One signature serves `<SceneCanvas>`'s scene slot, `renderSceneToCanvas`, and `renderSceneToPixels`, so one
callback draws a main canvas and a detached view alike.

- **Output is world space, before the node's own frame.** The walk wraps each node's commands itself: it turns
  them by the pose's rotation about the pose box's center, then wraps them in a group carrying the node's alpha
  when that is not 1. A painter draws upright and opaque, and a replacement `drawOne` gets both wraps too.
- **Called once per walked node.** A node on a rung that draws nothing is not called at all, and a node whose
  rung skips its children is called in their place. The cull reads `paintBounds` only for a node drawing in
  full.
- **`ctx` is filled by the scene.** A `drawOne` that drops it, or calls on with a fresh object, loses derived
  geometry, inherited paint, and the rung with it.

### `NodePaintCtx`

| Field | Filled by | Meaning |
|---|---|---|
| `pixelScale` | the walk | Device pixels per world unit: the view's larger axis scale times the device-pixel ratio. `defaultDrawOne` fills it from its `view` and `globalThis.devicePixelRatio` when absent. |
| `scale` | the walk | `meanScale(view.scale)`: what a `{ px }` length resolves against. Absent is 1. |
| `shapes` | the scene | The registry to resolve painters through, `nodeShapesOf(scene)`. Absent, `defaultNodeShapes`. |
| `rung` | the level-of-detail walk | The representation chosen for the node, when it has more than one. Absent is `'full'`. |
| `viewKey` | the level-of-detail walk | One object per view, beside `rung`, to keep a summary by. Absent for a tile or an export. |
| `derivedPath` | the scene | The node's derived path, already where it is drawn. **Absent** for a node that derives from nothing; `null` for one that derives and has nothing to draw. |
| `inherited` | the scene | What the node's `'inherit'` fill and stroke resolve to. Absent for a node that inherits nothing. |
| `vertexColors(channel, base)` | `PaintOverrides` | Animated per-anchor colors: given the colors a painter would paint on `channel`, those to paint instead. Absent when nothing animates the node. |
| `trim(base)` | `PaintOverrides` | Animated stroke trim, applied to the drawn stroke and never to picking. Absent when nothing animates the node. |
| `resolveImage(node)` | the caller | Authoritative bitmap lookup for image nodes: the global image cache is not read, and `undefined` paints the gray placeholder. `renderSceneToPixels` passes its own. |

A scene fills each field only for a node that needs it, and hands every other node the caller's `ctx`
untouched. A field the caller already set wins: a ghost whose containers are mid-edit arrives with its own
`inherited`. `PaintOverrides` (`colorOverrides`, `trimOverrides`) holds an animator's registries: `<SceneCanvas animator>` on a
canvas, `overrides` for `renderSceneToCanvas`.

## The default painter

```ts
function defaultDrawOne<TData, TLayer extends string, TPose>(
  node: SceneNode<TData, TLayer, TPose>, pose: TPose, view?: View, ctx?: NodePaintCtx,
): DrawCommand[];
```

1. **Find the painter**: `findNodeShape(node, ctx?.shapes)`. A group is claimed by none: its `fill`, `stroke`,
   `path`, and `shape` are its children's. Only the rungs of a ladder a painter matching it declares are its own.
2. **Pick the rung.** `'box'` returns `paintLodBox`; `'none'` returns `[]`; a rung the painter's ladder names with
   a `paint` of its own returns that. Any other rung, `'full'` included, falls through.
3. **Paint.** The painter's `paint`; with none, a group paints its box (`GroupBoxData`) and anything else paints
   nothing.
4. **Label.** A node whose `data.label` is set and whose `data.text` is not gets the label laid over it: 11 px
   sans-serif in `rgba(0,0,0,0.7)`, at the pose's `x + 6`, `y + 14`, or a `Path` pose's bounds corner. Skipped
   when the painter sets `drawsLabel`, when the rung is not `'full'`, and for a pose with neither. A group's
   label is drawn over its children.

The painter's array is copied before the label is added, never grown in place.

| `GroupBoxData` field | Type | Meaning |
|---|---|---|
| `background` | `Fill | null` | Fills the group's pose box, under its children. |
| `border` | `Stroke | null` | Strokes it. |

`paintsGroupBox(data, pose)` says whether a group with that data paints its box at all: it has a `background` or a
`border`, and `pose` is a rect.

`defaultPaintBounds(node, pose, view, ctx?)` is the box `defaultDrawOne`'s output fits in, which the scene
slot's `cull` reads (`ctx` may carry `inherited`, `shapes`, and `derivedPath`). It is the painter's `bounds`, a
group's box grown by its border, or `null`, meaning always paint: when no painter answers, when a label
overlay adds text, or when the stroke is `'inherit'` and `ctx.inherited` is absent. It passes the painter a
`scale` and `leastScale` that account for the pose's own frame.

### Built-in painters

Registered on first use, in this order within their tiers ([evaluation order](#registries)):

| Id | Tier | Claims | Notes |
|---|---|---|---|
| `kit:derived` | built-in | A node with a non-empty `dependsOn` and a `derivePath` | Paints `ctx.derivedPath` in `data.fill` and `data.stroke`, box-relative paint resolved against the path's own bounds. A path in parts paints one command per part in the part's paint. Silhouette is `ctx.derivedPath`, `null` without it. |
| `kit:path` | built-in | Rect pose, `data.path` set | `data.path` fitted to the pose box. A pose override's path on `ctx.derivedPath` is painted as `kit:derived` paints. Filled for picking only when the fill resolves. |
| `kit:shape` | built-in | Rect pose, `data.shape` one of `SHAPE_KINDS` (`rect`, `ellipse`, `polygon`, `star`) | Inscribed in the pose box; `data.sides` and `data.points` count a polygon's and a star's. `shapePathOf(data, pose)` returns the outline, or `null`. |
| `kit:image` | built-in | Rect pose, `data.image.src` a non-empty string | Paints the decoded bitmap, else `image.previous`'s while `src` loads, else a 1-unit gray outline (reddish with a slash once the load fails). `snapsToBox`. |
| `kit:path-pose` | fallback | A pose that is a `Path` and not a rect | The pose itself, in `data.fill` and `data.stroke`; filled for picking whatever the fill. |
| `kit:rect-fallback` | fallback | Any non-group with a rect pose | Draws as `kit:shape` draws `rect`; filled for picking whatever the fill. |

"Rect pose" is `paintsPose(pose)`: a rect, or no pose at all. A scene whose poses are another shape matches only
`kit:derived` and `kit:path-pose`, and otherwise paints through a painter of its own or not at all. Ahead of the
others, `kit:derived` wins for a derived node whose `data` also carries `path`, `shape`, or `image`.

## Node shapes

### An entry

`NodeShapeEntry<TData, TPose>`; only `id`, `matches`, and `paint` are required.

| Field | Shape | Meaning |
|---|---|---|
| `id` | `string` | Names the painter; unique within a registry. |
| `matches` | `(node) => boolean` | Whether this painter draws the node. |
| `paint` | `(node, pose, ctx?) => DrawCommand[]` | The node's commands. |
| `silhouette` | `(node, pose, ctx?) => Path | null` | The node's closed outline in the pose's local, unrotated frame. Read by `clip: 'outline'`, by non-rect picking, and by lasso and area select. Absent or `null`: none. |
| `ink` | `(node, pose, ctx?) => NodeInk | null` | How the silhouette is inked, for picking. Absent: `DEFAULT_INK`, `{ filled: true, outset: 0, inset: 0 }`. |
| `bounds` | `(node, pose, ctx?) => FramedRect | null` | A box enclosing every pixel `paint` can put down, stroke, markers, and miter spikes included, in `paint`'s frame before rotation. Conservative. Absent or `null`: always painted. |
| `drawnBounds` | `(node, pose, ctx?) => FramedRect | null` | The tight box `paint` covers, stroke as drawn, in `bounds`' frame; what selection chrome sits on. Absent or `null`: the pose box. |
| `overflowBounds` | `(node, pose, ctx?) => FramedRect | null` | Where the silhouette can reach past the pose box, as overflowing text's does: a box no smaller than it, found without a layout, or `null` where the pose box holds it. Absent, the silhouette's own box is read. A pick that misses the pose box asks the silhouette only where this box is met, and the pick index boxes the node by it. |
| `snapsToBox` | `boolean` | Snap to the pose box's edges, corners, and center rather than the silhouette. |
| `drawsLabel` | `boolean` | `paint` draws `data.label` itself, so `defaultDrawOne` lays none over it. |
| `outline` | `(node, pose, ctx?) => NodeOutline | null` | The geometry the node is made of where `silhouette` does not carry it, such as glyphs. Booleans, Create Outlines, and Outline Stroke read it; absent or `null`, the node is not converted to paths. |
| `contentKeys` | `readonly string[]` | The `data` fields content is drawn from, which a path made from `outline` does not carry. |
| `geometryGeneration` | `() => number` | A counter that only grows, moving when this kind's outlines change with no edit to the node. Silhouette memos, the snap index, and derivations check against it. |
| `silhouetteKey` | `(node, ctx?) => number` | A value `silhouette` depends on beyond the node, its pose, and `geometryGeneration`, such as the view scale. |
| `effectItems` | `(node, pose) => readonly EffectItem[]` | The node as rigid pieces a path effect lays along a path; `[]` while they load. |
| `ladder` | `Ladder` | Representations by on-screen size; see [Level of detail](#level-of-detail). Absent: always `paint`. |

- **`paint`'s array belongs to the painter.** It may be memoized; a caller copies before appending.
- **`ink`, `bounds`, and `drawnBounds` are cheap field reads.** Picking calls `ink` on every pointer move.
- **A `bounds` too small makes the node vanish** before it reaches the edge of the view.
- **Picking indexes box nodes once for every zoom**, so an `outset` that changes with `scale` goes unpicked; a
  reach measured on screen goes in `outsetPx`.

`NodeInk`:

| Field | Type | Meaning |
|---|---|---|
| `filled` | `boolean` | The interior is painted, and so grabbable. |
| `outset` | `number` | Reach outside the outline, world units. |
| `inset` | `number` | Reach inside it, world units. |
| `outsetPx`, `insetPx` | `number` | Reach past those, in screen pixels, as a `{ px }` stroke's. |
| `stroke` | `Stroke` | The resolved stroke drawn along the silhouette: its ribbon is what the ink covers, and its trim the only grabbable stretch. Absent where the stroke follows something else. |

The context the other callbacks get:

| Field | In | Meaning |
|---|---|---|
| `derivedPath` | `NodeSilhouetteCtx`, `NodeInkCtx` | As on `NodePaintCtx`. |
| `scale` | `NodeSilhouetteCtx`, `NodeInkCtx` | View scale; the mean of the two axes under non-uniform zoom. Absent is 1. |
| `shapes` | `NodeSilhouetteCtx`, `NodeInkCtx`, `NodeOutlineCtx` | The registry, for a painter that asks after another node's shape. |
| `inherited` | `NodeInkCtx`, `NodeOutlineCtx` | As on `NodePaintCtx`. |
| `leastScale` | `NodeInkCtx` | The smaller axis's scale, where a `{ px }` stroke reaches farthest in world units. |
| `screen` | `NodeInkCtx` | `[a, b, c, d]`: the view scale times the pose's rotation and `transform`, so a `{ px }` length is measured as the renderer builds it. |

### Registries

```ts
interface NodeShapes {
  readonly parent: NodeShapes | null;
  register<TData, TPose>(painter: NodeShapeEntry<TData, TPose>, opts?: RegisterNodeShapeOptions): () => void;
  entries(): readonly NodeShapeEntry[];
  readonly serial: number;
}
```

| Name | Does |
|---|---|
| `defaultNodeShapes` | The root registry: the built-ins and every `registerNodeShape`. What a scene with no painters of its own, a headless render, or an export resolves through. |
| `nodeShapesOf(scene)` | The scene's own registry, made on first ask, with `defaultNodeShapes` as parent. An editing session and a `documentOf` reading answer their scene's. |
| `createNodeShapes({ parent? })` | A registry consulted ahead of `parent`, which defaults to `defaultNodeShapes`; `null` makes a root. |
| `registerNodeShape(painter, opts?)` | `defaultNodeShapes.register`: for every scene. |
| `refreshNodeShapes()` | Something a painter reads besides the node changed: every painter, silhouette, and ink is read again, and every mounted canvas repaints. |
| `nodeShapeEntries(shapes?)` | The painters `shapes` resolves, in evaluation order. |

| `RegisterNodeShapeOptions` | Default | Meaning |
|---|---|---|
| `priority` | `'normal'` | `'high'` goes ahead of every built-in. `'normal'` goes after the built-ins that claim by data and ahead of the two fallbacks. |
| `replace` | `false` | Take the place of a different painter held under the same `id`, as on hot reload. The displaced painter's disposer then does nothing. |

- **Evaluation order**: `'high'` painters, nearest registry first; the built-ins; `'normal'` painters, nearest
  registry first; the fallbacks. Registration order within each. The first `matches` that returns true paints.
- **Ids.** Registering a different painter under an `id` the registry holds throws `ExtensionConflictError`
  unless `replace` is set; in `defaultNodeShapes` the built-ins' ids count. The same painter registered twice is
  two registrations, and each disposer removes only its own.
- **A painter in a scene's registry paints nothing in another scene.**
- **Every registration and release repaints** mounted canvases and drops the memoized lookups, as
  `refreshNodeShapes` does.
- **Presets install painters per scene.** `FeaturePreset.shapes` takes entries or `PresetNodeShape`s
  (`{ painter, priority? }`); a canvas registers them in `nodeShapesOf(scene)` while it runs the preset. Two presets
  installing one painter at different priorities throw. `createNodeKindPreset`'s `shape` is one of these.

### Lookups

Each takes the registry on its `ctx` or options (`shapes`), defaulting to `defaultNodeShapes`.

| Function | Returns |
|---|---|
| `findNodeShape(node, shapes?)` | The painter that draws `node`, or `undefined`. Memoized per node on its `data`, `kind`, pose shape, and whether it derives a path. |
| `findShapeSilhouette(node, pose, ctx?)` | The silhouette in **world** coordinates, the pose's rotation and `transform` applied, or `null`. Memoized on `data` and `pose`, except when `ctx.derivedPath` is a path. |
| `findShapeInk(node, pose, ctx?)` | The painter's `NodeInk`, or `null`; callers substitute `DEFAULT_INK`. |
| `findShapeOverflow(node, pose, ctx?)` | Where the silhouette can reach past the pose box, in world: the box the painter's `overflowBounds` says, or the silhouette's own where it declares none; `null` where the pose box holds it. |
| `findShapeBounds(node, pose, ctx?)` | The painter's `bounds`, or `null`. |
| `findShapeDrawnBounds(node, pose, ctx?)` | The painter's `drawnBounds`, or `null`. |
| `clipOutline(node, pose, derived?, shapes?, scale?)` | What `clip: 'outline'` clips children to, in world coordinates: the silhouette, else a group's box, else `null`. |
| `findNodeOutline(node, pose, ctx?)` | The painter's `outline`, or `undefined`. `sceneNodeOutline(scene, id)` asks it for a leaf where it is drawn. |
| `contentKeysOf(scene, id)` | The painter's `contentKeys`, or `[]`. |
| `shapeCoversPoint(node, pose, x, y, opts?)` | Whether the painted shape covers the world point. |

`shapeCoversPoint` answers `true` for a group and for a node with no silhouette ("no opinion"), so callers keep
their own box test as a pre-filter. Otherwise an unfilled shape covers only a band along its outline, as wide
as the ink's reach plus `tolerance`, and trimmed where the stroke is.

| `ShapeCoversPointOptions` | Default | Meaning |
|---|---|---|
| `tolerance` | `0` | Extra grab distance: world units, or `{ px, scale }` measured on screen. |
| `scale` | `1` | View scale, passed to `ink`. |
| `derivedPath` | | Without it a derived node has no silhouette and the answer is `true`. |
| `inherited` | | Without it an `'inherit'` field reads as none. |
| `shapes` | `defaultNodeShapes` | The registry. |

### Level of detail

A painter with a `ladder` has representations by size on screen. The walk picks one per node per frame and
passes it as `ctx.rung`; the walk itself is [§4.12](12-large-scenes.md).

| `Ladder` field | Default | Meaning |
|---|---|---|
| `rungs` | required | `Rung`s by ascending `fromPx`. The first is shown from 0 whatever it says. |
| `sizeOf(node, pose)` | the pose box's longest side | World length measured against `fromPx`. `Infinity` keeps the finest rung. |
| `hysteresis` | `DEFAULT_HYSTERESIS`, `{ up: 1.5, down: 0.67 }` | Moving up to a rung waits for `fromPx × up`; moving down off one waits for `fromPx × down`. |
| `fadeMs` | 0 | How long a change of rung takes, in milliseconds; 0 under `prefers-reduced-motion`. |

| `Rung` field | Default | Meaning |
|---|---|---|
| `id` | required | A `RungId` (a string). |
| `fromPx` | required | Shown from this many device pixels up to the next rung's. |
| `paint(node, pose, ctx?)` | the painter's `paint` | What this rung draws. |
| `children` | `'walk'` | `'skip'` draws this rung in place of the node's children, which are not visited. |
| `keeps(node, children, { get, selected, childrenVersion })` | none | Under `'skip'`, the children drawn all the same, over this rung and as part of the node: a title, or a selected mark. Asked every frame, so one that reads many children holds its answer while `childrenVersion` stands ([§3.14](../03-the-scene/14-the-change-feed.md#childrenversionparent)). |

- **Every node also has `BUILT_IN_RUNGS`**: `'full'` (the painter's `paint`), `'box'`, and `'none'`; the last two
  skip children. `'box'` is `paintLodBox(node, pose, inherited?)`: one filled rect over the pose box, in a group's
  `background`, else the node's `fill`, else `LOD_BOX_FILL` (`rgba(128,128,128,0.45)`).
- **A node's own `lod`** (`NodeLod`, a list of `{ as, fromPx }`) overrides the ladder's thresholds; each `as`
  names a ladder rung or a built-in, and a name neither knows draws `'full'`.
- **`rungIndexAt(from, sizePx, prev, h?)`** is the rule: from rung *i* it climbs once the size reaches the next
  `from × up`, and drops once it falls below `from[i] × down`. With no previous rung (`prev` of -1) it takes
  the highest rung the size reaches.

### Writing a painter

The helpers the kit's painters and text-tools' are built from:

| Name | Does |
|---|---|
| `nodeMemo(node, slot, pose, derive, also?)` | `derive()`'s value, recomputed only when `node.data`, `pose`, `also`, or the global generation changes. `pose` is an argument because a ghost paints at a pose that is not `node.pose`; pass `inherited` as `also`. |
| `createNodeMemoScope()` | Creates a private slot for a painter’s memoized output. Make one scope per painter and pass it to `nodeMemo`. |
| `createNodeMemoScope()` | A private slot whose entries go when the scope does. |
| `paintsPose(pose)` | Whether a built-in painter can read the pose: a rect, or `undefined`. |
| `inkReach(stroke, scale)` | `NodeInk`'s `outset`, `inset`, `outsetPx`, and `insetPx` for a resolved stroke, markers and `align` included. |
| `strokeOutsetPerAxis(stroke, ctx)` | How far the stroke reaches past each side, per axis of the frame `ctx.screen` maps from. |
| `strokedBounds(path, stroke, scale, screen?)` | The box a stroke along `path` covers, or `null` when it paints nothing. |
| `pathPaintOf(data, inherited?)` | A path node's `fill` and `stroke`, resolved. |

## Painters packages register

| Painter | Package | Id | Installed by |
|---|---|---|---|
| `TEXT_PAINTER` | text-tools | `kit:text` | `createTextPreset`'s `shapes` (and `textPreset`), in the scene's registry. |
| `MEASURE_PAINTER` | measure | `measure:measurement` | `createMeasurementsContribution`, in the scene's registry on attach. |
| `diagramShape(opts)` | diagram | `diagram:outline` | `registerDiagramShape`, `'high'`, in `defaultNodeShapes`. |
| `markShape(opts)` | diagram | `diagram:mark` | `registerMarkShape`, `'high'`, in `defaultNodeShapes`. |
| link nodes | path-tools | `path-tools:constraint-link` | `constraintLinkNode`, `'high'`, in `defaultNodeShapes`. Paints nothing. |
| point marks, lens parts | labkit | `labkit:point-mark`, `labkit:lens-body`, `labkit:lens-reticle`, `labkit:lens-leader` | labkit's annotation scenes and loupe, `'high'`, in their scene's registry. |

### Text

`TEXT_PAINTER` claims a node with a rect pose and a `data.text` string (`TextNodeData`, [§6.10](../06-editing/10-text-on-a-canvas.md)).

| Field | What it does |
|---|---|
| `paint` | The box's `background`, `edge`, and `shadow`, then the glyphs, cut to the box under `overflow: 'clip'`. Memoized with the layout scale, inherited paint, and the faces and layout engines as keys. |
| `silhouette` | The whole box, with any line that runs out of it, when `background` resolves; otherwise the line boxes; either cut to the box under `overflow: 'clip'`. `null` with no background and no non-blank line. |
| `overflowBounds` | The sum of the text's own advances, wrapped at its spaces, with a margin for shaping; `null` under `overflow: 'clip'` and for text that fits. A click or a marquee on a line past the box takes the node. |
| `ink` | Always `filled`, since the silhouette is line boxes and not glyph ink; reach is the widest stroke's, and none under `overflow: 'clip'`. |
| `bounds` | None: a text node is always painted, then its commands are culled by their glyphs. |
| `drawnBounds` | With a stroke, the line boxes grown by it, unless `overflow: 'clip'` cuts it; joined with the shadow's box when there is one. Otherwise `null`. |
| `outline`, `effectItems` | Glyph outlines, and grapheme clusters for a path effect. |
| `geometryGeneration`, `silhouetteKey` | The faces and layout engines' generation; the layout scale for `{ px }` text. |
| `snapsToBox`, `contentKeys` | `true`; every `data` field but its paint, and a sticky note's `minSize`. |

Its `ladder` is `TEXT_LADDER`, measured by `textFontSizeOf`: the largest font size the node sets, after a
`fit: 'shrink'`, and `Infinity` when any size is in `{ px }`.

| Rung | From | Draws |
|---|---|---|
| `backdrop` | 0 | Background, edge, and shadow; skips children. |
| `greek` | `TEXT_GREEK_FROM_PX` (3) | The backdrop, and one bar per line at 0.35 alpha, in the fill of each run on it, or its stroke's paint without one, (`paintGreekText`). |
| `full` | `TEXT_FULL_FROM_PX` (6) | The glyphs. |

### Measurements

`MEASURE_PAINTER` claims a node with a rect pose or none whose `data.measure` has a `start` and an `end`
([§6.12](../06-editing/12-measuring.md)). It paints the line and a tick across each end in the canvas's
measure stroke at 1 screen pixel, ticks `MEASURE_TICK_PX` (5) screen pixels each side of the line; with no
`ctx.scale` it draws as at scale 1. It has no silhouette, ink, or bounds: a measurement is not content to pick.
`measureDrawCommands(start, end, perPx)` builds the same commands.

### Diagram bodies

`diagramShape(opts?)` claims a node whose diagram trait (`data.diagram`, or what `read` returns) names an
`outline`, a lane, or a sequence part's outline. It paints the outline in the node's `fill` and `stroke` over the
frame's box, with a header band, the outline's solid and detail parts, body rules, and the header divider; its
silhouette is the outline. Rows are scene nodes under the container, painted by their own painters.
`registerDiagramShape` also calls `refreshNodeShapes` whenever the named-outline table changes.

`markShape(opts?)` claims a node whose `data.diagram.mark.d` is a string: SVG path data in a unit square,
stretched over the box in the node's `fill` and `stroke`.

| Option | Of | Default | Meaning |
|---|---|---|---|
| `id` | both | `'diagram:outline'`, `'diagram:mark'` | The painter's id. Painters built with a different `read`, `poseDescriptor`, or `frame` registered side by side need ids of their own. |
| `read` | `diagramShape` | the node's own `data.diagram` | How the trait is read. |
| `poseDescriptor` | both | `RECT_POSE_DESCRIPTOR` | Reads the box, where no `frame` is given. |
| `frame` | both | the descriptor's space | The plane the diagram lives on; a 3D host passes the projection onto it. |

Both registrations return a disposer, and calls with the same options share one painter, so each may come and
go on its own. `DiagramView` registers both while mounted.

## Inherited paint

A node's `fill` or `stroke` set to `'inherit'` takes its nearest enclosing container's, whole. Any ancestor, mark
or group, is a source; one whose own field is `'inherit'` passes the question up, and running out of ancestors
is none. On a group, `fill` and `stroke` are what its children inherit; its own box paints from `background` and
`border`.

```ts
interface InheritedPaint {
  readonly fill: PaintedFill | null;   // null for none, or a field the node does not inherit
  readonly stroke: DrawnStroke | null;
}
```

The scene walk resolves it onto `ctx.inherited` for each node that inherits; a painter hands it to
`resolveFill(data.fill, ctx.inherited?.fill)` and `resolveStroke`, and to `nodeMemo` as `also`.

| Function | Returns |
|---|---|
| `inheritsPaint(node)` | Whether the node's fill or stroke is `'inherit'`. |
| `inheritedPaintOf(node, ancestors)` | `InheritedPaint` from ancestors innermost first. Returns the same object while both values are the same references. |
| `inheritedPaintIn(scene, node)` | The same, read off `scene`, or `undefined` for a node that inherits nothing. `sceneInheritedPaintOf(scene)` binds it. |
| `paintAbove(scene, node)` | What `'inherit'` would take, whatever the node holds now: what an editor offering the choice shows. |
| `paintInheritors(scene, id, key)` | The descendants inheriting `key` all the way up to `id`, parents first. |
| `withInheritedPaint(data, inherited)` | `data` with its `'inherit'` fields replaced, `null` for none; `data` itself when nothing inherits. |
| `withInheritedPaints(scene, drawOne)` | A `drawOne` that resolves `ctx.inherited` before calling `drawOne`, unless the caller set it. For a walk of the caller's own. |
| `withInheritedPaintBounds(scene, paintBounds)` | The same for a cull's `paintBounds`. |

## Painting without a canvas

A render with no canvas paints with what is registered where it runs. The scene walk behind
`renderSceneToPixels` and `renderSceneToCanvas` resolves through `nodeShapesOf(scene)`, so painters in
`defaultNodeShapes` count, and so do those in the scene's own registry while something holds them there. A preset's painters are held only while a canvas runs the preset.

| Route | What it needs |
|---|---|
| `renderSceneToPixels` | Default `drawOne` is `defaultDrawOne` with `resolveImage` merged into the walk's `ctx`. A custom `drawOne` keeping the resolver calls `defaultDrawOne(node, pose, view, { ...ctx, resolveImage })`. |
| `exportRegionPng` (`@weasel-js/export`) | The caller registers the scene's painters (`registerNodeShape`) and fonts first. |
| `svgNodesFromKit` (`@weasel-js/svg`) | `shapes`, default `nodeShapesOf(tree)`. A node a registered painter draws is written from that painter's paths. |
| `regionSvgNodes` (`@weasel-js/svg`) | `painters`, asked before the registered ones. |
| `serveSceneRender` (render worker) | The worker module registers every node shape the page registers: functions do not cross to the worker. `drawOne` defaults to `defaultDrawOne`. |

For a scene drawn without its canvas, register a scene's painter in its own registry
(`nodeShapesOf(scene).register(MEASURE_PAINTER)`), or globally with `registerNodeShape`. The rest of off-screen
rendering is [§4.10](10-rendering-off-screen.md).

## Read from

`packages/core/src/canvas/` (`nodeShapeTypes.ts`, `nodeShapeRegistry.ts`, `NodeShape.ts`, `defaultDrawOne.ts`,
`inheritedPaints.ts`, `sceneShapes.ts`, `paintOverrides.ts`, `sceneSlotWiring.ts`, `buildSceneLayer.ts`,
`buildSceneTree.ts`, `wrapNodeOutput.ts`, `pixelScale.ts`, `drawnBounds.ts`, `ownClip.ts`, `nodeOutline.ts`,
`sceneViewRender.ts`, `renderSceneToPixels.ts`, `renderSceneToPixelsTypes.ts`,
`renderWorker/worker/serveSceneRender.ts`, and `derivedPath.ts` for `withDerivedPaths`),
`packages/core/src/canvas/nodeShapes/` (`derivedPainter.ts`, `pathPainter.ts`, `shapePainter.ts`,
`imagePainter.ts`, `pathPosePainter.ts`, `rectFallbackPainter.ts`, `groupBoxPainter.ts`, `poseBox.ts`,
`memo.ts`, `nodePaint.ts`, and the signatures in `strokedBounds.ts`), `packages/core/src/canvas/lod/` (`ladder.ts`,
`lodBox.ts`, `lodState.ts`, `lodWalk.ts`), `packages/core/src/canvas/SceneCanvas/` (`features.ts`,
`presetTraits.ts`, `nodeTraits.ts`), `packages/core/src/core/scene/` (`inheritedPaint.ts`, `nodeLod.ts`,
`nodeMemo.ts`), `packages/core/src/barrel/` (`canvas.ts`, `paint.ts`, `renderer.ts`, `input.ts`,
`editingSeams.ts`), `packages/core/src/import-shims/engine.ts`, `packages/text-tools/src/node/textPainter.ts`,
`textLadder.ts`, and `featurePresets.ts`, `packages/measure/src/measurePainter.ts` and
`measureContribution.ts`, `packages/diagram/diagram/src/shape.ts`, `marks.ts`, `layoutFrame.ts`, and `DiagramView.tsx`,
`packages/path-tools/src/constraints/constraintLinks.ts`, `packages/labkit/src/annotations/` and
`loupe/lens/`, `packages/export/src/regionPng.ts`, and `packages/svg/src/export/fromKit.ts` and `regionSvgNodes.ts`
(2026-12-12).

Not yet covered here, and still to be read from the source: how `kit:derived` picks a path in parts
(`partsCover`, `pickOutline.ts`), `strokedBounds.ts`'s per-pose helpers, `NodeOutline` and its errors
(`NodeOutlineError`, `geometryGenerationOf`), `drawnBoundsOf`, `inkExtentsOf`, and `drawnAabbOf`, the
`TextNodeData` fields, and the diagram trait's outline table.
