---
packages: [path-tools, core, geom, editing]
---

# 6.9 Path effects and warps

A **path effect** is a live shape made from other nodes, its **sources**: steps tweened between two shapes, a shape
bent along a spine, copies or text laid along a path, or one shape roughened, zigzagged, or puckered and bloated.
Editing a source remakes the effect, until the effect is expanded into ordinary paths. A **warp** reshapes the
selected paths themselves through a set of controls (a plane warp's four corners, a cloth warp's mesh, a pin
warp's pins), and the path keeps the warp beside the geometry it made, so the warp can be dragged again until it
is expanded.

| Import | Carries | React |
|---|---|---|
| `@weasel-js/path-tools` | The actions that make, edit, release, retarget, and expand an effect; their forms (`PATH_EFFECT_PARAMS`, `PATH_EFFECT_SETTINGS_SCHEMA`, `pathEffectSettingsForm`) and param types (`PathEffectParams`, `TweenParams`, `EditPathEffectParams`); the warp tools (`usePlaneWarpTool`, `useClothWarpTool`, `usePinWarpTool`, `WARP_TOOLS`); the warp actions and forms; and the held-warp helpers (`heldPathWarpOf`, `resolvePathWarp`, `withoutPathWarp`, `withPathWarp`). | A required peer (`>=18`). Only the `use…WarpTool` hooks need it. |
| `@weasel-js/path-tools/presets` | `pathTools.pathEffects` and `pathTools.warp`. | As above. |
| `@weasel-js/path-tools/groups` | `pathEffects`, the `group` every effect action is in. | As above. |
| `@weasel-js/core` | The effect as scene data: `PathEffect` and its kinds, `pathEffectNode`, `pathEffectOf`, `withPathEffectsRegistry`, and the hidden-source queries. | A required peer. Only `useEffectSourcesLayer` needs it. |
| `@weasel-js/geom` | The geometry behind each effect: `bendAlongPath`, `repeatAlongPath`, `roughenPath`, `zigzagPath`, `puckerBloatPath`, `prepareTween`, and their option types. | No. |
| `@weasel-js/geom/warp` | Warps as maps and as data: `PathWarp`, `boxWarpMap`, `warpPath`, and the quad and mesh maps. | No. |
| `@weasel-js/geom/warp/pins` | The pin warp's map and solve, and what takes a warp of any kind: `applyPathWarp` and `pathWarpMap`. It triangulates with `earcut`, an optional peer of geom. | No. |

An effect is a derived node: how its `dependsOn` and derivations work, the `kit:pathEffect` registry key, the
`PathEffectOptions` fields, and the hidden-source queries (`sourcesHiddenBy`, `hiddenSourcesTakenWith`,
`effectSourceFor`, `effectsShowing`) are [§3.7](../03-the-scene/07-derived-nodes.md#path-effects). Path commands are
[§2.1](../02-foundations/01-geometry.md); node kinds, [§3.2](../03-the-scene/02-nodes.md); ops,
[§3.12](../03-the-scene/12-changing-a-scene.md); snapshots, [§3.19](../03-the-scene/19-saving-and-loading.md).
Actions are [§5.3](../05-input/03-actions.md), tools [§5.12](../05-input/12-tools.md), and presets
[§5.14](../05-input/14-presets.md). Live boolean groups, the sibling kind of derived shape, are
[§6.7](07-booleans.md); path edit, `GEOMETRY_BOUND_DATA`, and the rest of path-tools, [§6.8](08-paths.md); text
nodes, [§6.10](10-text-on-a-canvas.md); the last-operation panel that replays
a command with new params, [§6.16](16-the-last-operation.md).

## Presets

| Preset (`/presets` name) | Brings |
|---|---|
| `pathEffects` | `tween`, `bendAlong`, `repeatAlong`, `textAlong`, `roughen`, `zigzag`, `puckerBloat`, `editPathEffect`, `expandPathEffect`, `releasePathEffect`, `setEffectPath`, `setTweenSpine`, and `releaseTweenSpine`. |
| `warp` | `expandWarp` and `configureWarp`. The warp tools bring their own drags. |
| `pathTools` | Both, with every other path-tools family ([§6.8](08-paths.md#presets)). |

- **A scene must register the effect derivations.** Build it with `createScene({ registry:
  withPathEffectsRegistry() })`, or load it with `loadScene(json, { registry: withPathEffectsRegistry() })`.
  Without them every action that makes an effect is disabled (`NotApplicable`), and a saved effect does not load.
- The warp tools are not in a preset. `usePathToolsTools()` builds them with the rest, and `WARP_TOOLS` is the
  `ToolSet` naming them (`'plane'`, `'cloth'`, `'pin'`), shown as a stack labeled "Warp" inside `RESHAPE_TOOLS`.

## Effects

| Kind | Action `id` | Label | Key | Sources, from the selection | Where it goes | Hides its sources |
|---|---|---|---|---|---|---|
| `'tween'` | `tween` | Tween | Alt+Shift+B | The first two selected, in selection order; a third becomes the spine. | Just under the upper of the first two. | No |
| `'bendAlong'` | `bendAlong` | Bend Along Path | Alt+Shift+W | The first selected is the shape, the second the spine. | Just over the upper. | No |
| `'repeatAlong'` | `repeatAlong` | Repeat Along Path | Alt+Shift+R | The first selected is the shape, the second the path. | Just over the upper. | No |
| `'textAlong'` | `textAlong` | Text Along Path | Alt+Shift+X | Exactly one text and one other shape, in either order. | Just over the upper. | Yes |
| `'roughen'` | `roughen` | Roughen | Alt+Shift+G | Each selected shape, one effect apiece. | Just over its shape. | Yes |
| `'zigzag'` | `zigzag` | Zigzag | Alt+Shift+Z | Each selected shape, one effect apiece. | Just over its shape. | Yes |
| `'puckerBloat'` | `puckerBloat` | Pucker & Bloat | Alt+Shift+K | Each selected shape, one effect apiece. | Just over its shape. | Yes |

- **Only leaves count.** The selection is read through the `operands` dep, and only `'mark'` nodes are sources: a
  kind that takes two is disabled with fewer than two, the one-source kinds with none.
- **The new node** is `pathEffectNode(effect, sources, layer, derivations)` on the first source's layer, in the
  sources' parent when they share one and a root otherwise. One batch inserts it, hides the sources it hides,
  and selects what it made, so one undo removes it.
- **Every key** is Alt+Shift with `code` set too, since with Alt held on a Mac the key reads as another glyph.
  Each action is `eligible` under the `shape.create` capability and runs between gestures.
- **Params.** Each make action takes `PathEffectParams<E>` for its kind: every field of the effect but `kind` and
  `foundHidden`, each optional, and `hideSources` among them. The tween takes `TweenParams`, whose `reverse` also
  takes `'auto'`, which clears the direction and hands it back to `autoAlign`. A param of the wrong type is
  ignored rather than written into the document, and each count is rounded and held within its form's bounds.
- **Defaults** are stated once, in `PATH_EFFECT_PARAMS`: the form each make action shows in the last-operation
  panel, and the value an effect leaving a setting unset paints with.

### Tween

`TweenEffect` adds to `TweenPathsOptions` (how the second shape's anchors are matched to the first's).

| Setting | Default | Form bounds | Meaning |
|---|---|---|---|
| `steps` | 4 | 0 to 200 | Shapes between the two sources, spacing by count. |
| `spaceBy` | `'count'` | | `'count'` spreads `steps` evenly; `'distance'` puts one every `distance` from the first source, as many as fit short of the second, so the last gap is what is left. |
| `distance` | 10 | 0.01 to 1000 | From one step's middle to the next, along the spine where there is one. |
| `autoAlign` | `true` | | Pick each contour's start point, and one direction for all of the second shape's contours, so matched anchors stay closest. |
| `startOffset` | 0 | −100 to 100 | Turn the second shape's start point this many anchors further round each closed contour, after `autoAlign`. |
| `reverse` | unset | | Run the second shape's contours backwards. Unset, `autoAlign` decides. |
| `rotate` | `true` | | Where both sources are turned boxes, interpolate the turn about each middle instead of moving every point in a line. |
| `orient` | `false` | | With a spine, turn each step by how far the spine's heading differs from the straight run between the sources. |

- A tween draws at most 4096 steps, with a dev warning past it.
- Each step's fill and stroke are blended from the two sources' (`lerpFill`, `lerpStroke`).
- With a spine, each step's middle moves to the point the same share along the spine. A spine with no length
  draws nothing, and so does a named spine that is gone.

### Bend, repeat, roughen, zigzag, pucker and bloat

Each effect type extends its geom function's options with `PathEffectOptions`; `RepeatAlongEffect` leaves out
`flattenTolerance`.

| Kind | Setting | Default | Form bounds | Meaning |
|---|---|---|---|---|
| `bendAlong` | `fit` | `'stretch'` | | `'stretch'` spreads the shape's width over the whole spine; `'natural'` keeps it, one unit across for one along, from the spine's start. Past an open spine's end the shape runs on straight; round a closed one it wraps. |
| | `baseline` | 0.5 | 0 to 1 | Where across the shape's height the spine runs: 0 its top, 1 its bottom. |
| | `flip` | `false` | | Lay the shape on the other side of the spine, mirrored across it. |
| | `tolerance` | 0.5 | 0.05 to 5 | How far the refit curves may stray from the exact bend, in world units. |
| `repeatAlong` | `count` | 5 | 0 to 500 | How many copies. With no `spacing`, spread evenly over the whole path; with one, a cap on the run. At most 100,000 are placed. |
| | `spacing` | 0 | 0 to 1000 | Space between one copy's end and the next one's start; 0 spreads the copies evenly. |
| | `align` | `'start'` | | Where a run shorter than the path sits on it. |
| | `offset` | 0 | −1000 to 1000 | Slide every copy along the path. Off an open path's end a copy is dropped; round a closed one it wraps. |
| | `orient` | `true` | | Turn each copy to the path's heading. |
| `roughen` | `size` | 5 | 0 to 1000 | The largest offset on each axis. 0 or less leaves the outline as it is. |
| | `detail` | 4 | 0 to 100 | Points added to each segment first. |
| | `seed` | 0 | 0 to 9999 | Picks the offsets; the same seed always roughens the same way. |
| `zigzag` | `size` | 5 | −1000 to 1000 | How far each point is pushed off the outline; the sign picks the side it starts on. |
| | `ridges` | 4 | 0 to 100 | Points added to each segment. |
| | `smooth` | `false` | | Curve through the pushed points instead of meeting at corners. |
| `puckerBloat` | `amount` | 0.5 | −1 to 1 | A share of each handle's distance from the bounds' center. Positive bloats, pushing handles out and anchors half as far in; negative puckers anchors into spikes. 0 leaves the outline as it is. |

- **A bend** keeps every anchor an anchor, so a corner stays a corner, and refits each bent segment as cubics. A
  spine heading right to left turns the shape over. A spine with no length, or a shape with nothing to bend,
  draws nothing.
- **A roughen** joins its moved points with straight segments. A zigzag that would end a closed contour on the
  side it starts on gains one more point on its last segment.
- Roughen and pucker and bloat move a dot (segments of no length) as one point; all three leave a lone `M` as it
  is.

## Text along a path

`TextAlongEffect` lays its first source's **items** end to end along its second source and turns each to the
path. A text node's items are its grapheme clusters; any other shape is one item, its bounds' left edge at the
start and their vertical middle on the path.

| Setting | Default | Form bounds | Meaning |
|---|---|---|---|
| `align` | `'start'` | | Which part of the text sits at `start`: `'start'`, `'center'`, or `'end'`. |
| `start` | 0 | 0 to 1 | Where the text sits, as a share of the path's length from its first point. |
| `shift` | 0 | −1000 to 1000 | How far the line the text sits on is lifted off the path, toward the glyphs' up, in world units. |
| `anchor` | `'baseline'` | | What runs on the path: the baseline, or `'center'`, the glyphs' x-height middle. |
| `overflow` | `'clip'` | | Text longer than its room is cut at the path's end (`'clip'`), or has the gaps between items squeezed until it fits (`'fit'`). |
| `side` | `'auto'` | | Which side the glyphs stand on: `'auto'` whichever reads upright, `'path'` the path's own normal, `'flipped'` the other. Turned over, the text keeps its stretch of path. |

- **Only the first laid line** follows the path. A color glyph keeps its advance and paints nothing.
- **Dropping follows SVG `textPath`.** On an open path an item whose middle falls past either end is not drawn.
  On a closed path the text wraps past the seam, and an item a whole lap on from the first item's start is not
  drawn.
- **`'fit'` never reorders.** The gap may go negative, but never so far that an item steps back past the one
  before it. On a closed path the room is the whole length.
- **Decorations bend.** Underline, strikethrough, and overline are carried as bands; a band that runs to its
  item's end joins an alike one (same depth, fill, and stroke) starting the next, and the effect draws the run as
  one ribbon bent with the path while the glyphs stay rigid.
- A text node cannot be a Text Along Path's path.
- `textAlongParts(effect, items, path)` is the layout as a function, from `@weasel-js/core`; `EffectItem` and
  `EffectBand` are the shapes it lays ([§3.7](../03-the-scene/07-derived-nodes.md#path-effects)).

## Editing, retargeting, and expanding

| Action `id` | Label | Selection | What it does |
|---|---|---|---|
| `editPathEffect` | Edit Path Effect | Effects, or `params.ids` | Lays the settings in `params` over each effect's own, only on effects of `params.kind` when given. An edit that changes nothing commits nothing; consecutive edits of one effect coalesce into one undo step. |
| `expandPathEffect` | Expand to Paths | Effects | Replaces each effect with the paths it shows, in its slot and its paint, and selects them. Alt+Shift+E. |
| `releasePathEffect` | Release | Effects | Deletes each effect and selects its sources, shown again where it hid them. |
| `setEffectPath` | Set Path | One along effect and one path, either order | Lays a bend, repeat, or text along the new path. With two along effects selected, the first selected is retargeted. |
| `setTweenSpine` | Set Spine | One tween and one path, either order | Lays the tween's steps along the path, replacing any spine it had. |
| `releaseTweenSpine` | Release Spine | Tweens with a spine | Takes each off its spine, back to a straight run, and selects the spines. |

- **`EditPathEffectParams`** is every kind's settings, without `hideSources`, which only a new effect takes, plus
  `ids` and `kind`. Its settings form is `pathEffectSettingsForm`, whose schema `PATH_EFFECT_SETTINGS_SCHEMA` has
  a section per kind, shown while the selection holds one; a change in a section reaches only effects of that
  kind. An unset field shows the default the effect paints with.
- **Switching a tween to `'distance'`** with no `distance` set takes the form's 10; core alone would read the
  tween as spacing by count.
- **Expand** keeps the sources, which the paths no longer follow, except those the effect hid: they go with it
  unless another effect still reads them. Each new path is a `'mark'` with `data.path`, `fill`, and `stroke`.
- **A retarget** is one batch: a `setDependsOn` on the effect, the old path shown again where this effect hid it
  and nothing else still does, and the new one hidden (or, if it was hidden already, recorded in `foundHidden`).
  A path that is already a source of the effect, or derives from it, is refused (`NotApplicable`).
- Every action here is in the `pathEffects` group but `editPathEffect`, which is in none.

## Sources

| Rule | Where it is enforced |
|---|---|
| A new effect with `hideSources` hides its sources in the same batch, after the insert, so undo shows them before the effect goes. A source already hidden on its own is recorded in `foundHidden` and stays hidden when the effect goes. | The make actions. |
| A source two effects hide stays hidden until neither does. | `releasePathEffect`, `setEffectPath`, `setTweenSpine`, `releaseTweenSpine`. |
| `hideSources` is set only when the effect is made; `editPathEffect` never flips it, since that would leave the sources' `hidden` flags as they were. | `EditPathEffectParams`, which leaves it out. |
| Delete and Cut take the sources an effect hid when nothing staying reads them; Release and Expand do the same for theirs. | editing's `commitDeleteToScene` (`buildDeleteOps` with `takeHiddenSources`) and `hiddenSourceDeleteOps`. |
| An effect that hides its path is edited through itself: entering path edit from the selection opens the hidden path, and in that path edit a click on a text effect's glyphs opens its text (`editEffectText`, from text-tools). | `effectSourceFor(scene, id, 'path')` and `'items'`. |

`useEffectSourcesLayer(scene)` is a render layer that draws, faintly, the outlines of the sources each selected
effect hides.

## Saving

An effect saves as its node: `data.pathEffect` and `dependsOn`, its derivations by key
([§3.7](../03-the-scene/07-derived-nodes.md#saving-a-derivation)). A kind saved under an earlier name reads as its
new one.

In SVG, `exportDocumentSvg` writes an effect as a group of the paths it shows, so any reader sees what the canvas
shows. In the scene vocabulary (`wzs`) the group carries `effect`, the effect through core's snapshot codec, and
`depends-on`, its sources' element ids as a JSON list. Read back, `svgDraftSpecs` reopens the group as a live
effect where the scene registers the derivations and each source is a leaf, or an effect reopened earlier in the
file; the paths it was written as are left out. Otherwise, or where the group names more or fewer sources than its
kind reads (one for the outline kinds, two for the along kinds, two or three for a tween), it opens as a group of
those paths.

## Warp tools { .react }

| Hook | Tool `id` | Key | Controls | Cursor |
|---|---|---|---|---|
| `usePlaneWarpTool(options?)` | `plane` | F | The box's four corners and the quad they make. | `default` |
| `useClothWarpTool(options?)` | `cloth` | Shift+F | The mesh points and the grid lines through them. | `default` |
| `usePinWarpTool(options?)` | `pin` | B | The pins. | `crosshair` |

| Option | Tools | Default | Meaning |
|---|---|---|---|
| `label` | all | "Plane Warp", "Cloth Warp", "Pin Warp" | Palette label. |
| `keybinding` | all | as above | `null` omits it. |
| `tolerance` | all | 0.5 | How far a warped path's refit curves may stray from the exact warp, in world units. |
| `mode` | plane | `'free'` | A new plane warp's map: `'free'` (bilinear) or `'perspective'` (projective). |
| `rows`, `cols` | cloth | 3 each | A new cloth warp's patch rows and columns. |
| `mapping` | cloth | `'bicubic'` | How a new cloth warp interpolates its mesh: `'bicubic'` or `'coons'`. |

Each hook answers a `WarpTool`: a `Tool` with `attach`, which registers on each canvas a layer of controls
(`warpLayerId(kind)`, `'warp-<kind>'`) reading that canvas's deps. The tool carries `shape.create`, sits in the
palette group `'warp'`, and hides the selection's resize and rotation handles while active.

| Gesture | Target | Action |
|---|---|---|
| Drag | A control (`affordance:layer:warp-<kind>`) | `<kind>.drag` |
| Press, any modifiers, or click | A control | `<kind>.grab`, which does nothing, so the press stays the control's |
| Click | The selected body (pin only) | `pin.addPin` |
| Alt+click | A pin | `pin.removePin` |

- **What a warp works on** is the selection's path leaves (a selected group stands for every path inside it),
  and its text when the canvas has the `createOutlinesAdapter` dep (`pathTools.outlines`). Text converts to
  outlines when a warp begins on it, inside a journal: the conversion and the warp land as one undo entry, and a
  cancel puts the text back. Text whose face is still loading converts on a later move; `pin.addPin` cannot
  wait, so it drops that text and reports it through the `notices` dep.
- **A fresh warp.** Over paths holding no warp of the tool's kind, the controls of a fresh one are shown on the
  box around them and the text; the first drag (or, for a pin warp, the first click) makes it, from the
  binding's params. Paths warped together share one warp, so a drag moves them all.
- **A drag** is one undo step. The last-operation panel replays it under other settings (`warpDragParams(kind)`):
  the control moved as it was, then the warp remade, so a cloth warp's new grid is resampled from the bent mesh.
- **A new pin** goes where the shape is now: its unwarped point is found by inverting the warp, so the shape keeps
  its place until the pin is dragged.

## Held warps

A path holds its warp as `data.warp`, a `HeldPathWarp`, beside the `data.path` (or polygon pose) it made. Every
reader uses the geometry; the warp only says how to make it again.

| `HeldPathWarp` field | Meaning |
|---|---|
| `id` | Shared by every node warped together, so one control drives them all. |
| `source` | The path before warping, in the warp's frame. |
| `warp` | The `PathWarp`. |
| `tolerance` | How far the refit result may stray from the exact warp. |
| `frame` | From the warp's frame to the frame the node stores its path in, so moving, resizing, or rotating the node keeps the warp unchanged. |

| Name | What it does |
|---|---|
| `heldPathWarpOf(data)` | The warp `data` holds, whether or not it still matches, or `null`. A kind saved under an earlier name (`'distort'`, `'envelope'`, `'puppet'`) reads as `'plane'`, `'cloth'`, or `'pin'`, and the next edit writes the new name. |
| `resolvePathWarp(node)` | `{ held, toWorld }` for a warp that still reproduces the node's geometry, else `null`. |
| `withoutPathWarp(data)` | `data` without `warp`. |
| `withPathWarp(shape, warp, opts?)` | `shape` (a node's `pose` and `data`) warped by `warp`, whose controls are in world space, and holding it: for a scene that opens on a warp already made. `opts.id` and `opts.tolerance` (default `DEFAULT_WARP_TOLERANCE`). `null` when `shape` holds no editable polygon. |

- **A stale warp is ignored.** A writer that changes the geometry some other way leaves a warp that no longer
  makes it, and `resolvePathWarp` answers `null`. A polygon pose that was only moved, resized, or rotated still
  resolves: the affine map is recovered from the two sets of points. A writer replacing a path outright drops
  `warp` with the rest of `GEOMETRY_BOUND_DATA`.
- **A path parts from its group.** Each path keeps its own copy of a shared warp. Once one is moved or edited
  alone, its controls no longer sit where the others' do, and it comes back under an id of its own, which the
  next edit writes to it.
- **SVG drops the warp.** `exportDocumentSvg` writes the path the warp made; `warp` is not among the data it
  writes.

| Action `id` | Label | Enabled when | What it does |
|---|---|---|---|
| `expandWarp` | Expand Warp | A selected path holds a warp, stale or not. | Drops `data.warp` from each, keeping the geometry. |
| `configureWarp` | Warp Settings | A selected path holds a live warp. | Remakes each warp under `ConfigureWarpParams`, a `WarpSettings` plus an optional `kind` limiting it to one kind. One undo step. |

Both are in core's `path` group and tagged as commands. `configureWarp`'s settings form is `warpSettingsForm`
(schema `WARP_SETTINGS_SCHEMA`: a section per kind the selection holds, and the tolerance), and its last-operation
form, `configureWarpParams(params)`, shows only the settings a run changed.

| `WarpSettings` field | Kinds | Default | Form bounds |
|---|---|---|---|
| `mode` | plane | `'free'` | `'free'` or `'perspective'` |
| `rows`, `cols` | cloth | `DEFAULT_CLOTH_SIZE`, 3 | 1 to 16, rounded |
| `mapping` | cloth | `'bicubic'` | `'bicubic'` or `'coons'` |
| `tolerance` | all | `DEFAULT_WARP_TOLERANCE`, 0.5 | 0.05 to 5; one that is not a positive number keeps the old |

An absent field leaves a held warp as it is. A new grid size resamples the mesh where the current one carries an
even grid, so the shape changes as little as the coarser or finer grid allows. `settingsOfWarp(held)` answers the
settings a held warp was made with; `WARP_SETTING_FIELDS` is the field per setting that every form here is built
from.

## Warp geometry

From `@weasel-js/geom/warp`, or where marked *pins*, `@weasel-js/geom/warp/pins`. Every map takes and answers points in
the same space as the path it warps.

| `PathWarp` kind | Shape |
|---|---|
| `PlaneWarp` | `{ kind: 'plane'; mode: PlaneMode; box: WarpRect; corners: Quad }`, the corners in the order top-left, top-right, bottom-right, bottom-left. |
| `ClothWarp` | `{ kind: 'cloth'; mapping: ClothMapping; box: WarpRect; mesh: MeshGrid }`. A `MeshGrid` is `{ rows, cols, points }`: `(rows + 1) × (cols + 1)` points, row by row from the top. |
| `PinWarp` | `{ kind: 'pin'; pins: readonly WarpPin[] }`. A `WarpPin` is `{ from, to }`: where it was placed on the unwarped shape, and where it is now. |

| Function | Answers |
|---|---|
| `planeOver(box, mode = 'free')` | A plane warp over `box` that leaves it where it is. |
| `clothOver(box, rows, cols, mapping = 'bicubic')` | A cloth warp of `rows` × `cols` patches over `box` that leaves it where it is. |
| `resizeCloth(warp, rows, cols)` | `warp` resampled to a new grid; `warp` itself when the size is unchanged. |
| `boxWarpMap(warp, source)` | The point map of a plane or cloth warp. A perspective plane warp whose corners are not strictly convex falls back to bilinear until they are, and so does one over a `source` whose outline reaches the map's horizon. Only those read `source`. |
| `pathWarpMap(warp, source)` (*pins*) | The point map of a warp of any kind. |
| `applyPathWarp(source, warp, tolerance = 0.5)` (*pins*) | `source`'s drawn outline, corner specs expanded, warped and refit (`warpPath`). |
| `warpControls(warp)` | The points a user drags: corners, mesh points, or each pin's `to`. |
| `moveWarpControl(warp, index, to)` | `warp` with control `index` at `to`; `warp` unchanged for an index out of range. |
| `warpPath(path, map, opts?)` | `path` carried through `map` and refit as cubics within `opts.tolerance` (default 0.5). Every anchor stays an anchor; a segment the map keeps straight stays straight; fill rules carry over. Each segment is sampled 8 to 64 times, so a bend narrower than the spacing can pass unseen. `opts.expandCorners` (default false) warps the drawn outline of a path with corner specs; off, each spec stays on its anchor and rounds the result anew. |
| `bilinearQuad(q)` | The bilinear `UvMap` from the unit square onto `q`. |
| `projectiveQuad(q)`, `squareToQuadHomography(q)` | The projective map onto `q`, and its eight coefficients; `null` when `q` is not strictly convex. |
| `meshGridOver(box, rows, cols)`, `meshGridFrom(map, rows, cols)` | An even grid over `box`, or the grid `map` makes of an even one. Counts are rounded and at least 1; a count that is not finite throws a `RangeError`. |
| `bicubicMesh(grid)`, `coonsMesh(grid)` | The `UvMap` through a grid: Catmull-Rom splines along rows and down columns, or one Coons patch per cell, blended from its edges alone. |
| `pinWarpMap(source, pins)` (*pins*) | The as-rigid-as-possible map pins make of `source`'s fill. No pins, or none moved, is the identity; when no pin lands on the mesh, the shape moves with the first pin. |
| `pinWarpSolve(source, pins, opts?)` (*pins*) | The mesh and its solved vertices; `null` with no pins, or none on the mesh. |
| `pinWarpMesh(path, pins, opts?)` (*pins*) | The fill triangulated with the outline as edges, so parts of the shape share a triangle only where the fill joins them. `opts.vertices`, default 400. A pin off the fill takes the nearest point of the outline. |
| `unwarpPoint(map, target, guess = target, tolerance = 1e-3)` | The point `map` sends to `target`, by damped Newton steps; the best found when it does not converge. |

- **A pin warp's pull travels through the fill.** Two limbs that nearly touch share no triangle and move apart. A
  point is carried by a smooth interpolation of the deformed mesh, so a bend has no kink where triangles meet, save
  beside a pin pulled so hard that a smooth map would fold there. A point off the fill follows the outline edges near
  it, so the space between two pieces moves without a jump.
  The mesh and its factored solve are set up once per source and pin set, so moving pins only re-solves.
- The solver behind it (`createArapSolver`, `ArapSolveOptions`, `ARAP_ROUNDS`, `ARAP_INJECTIVE_ROUNDS`) is
  exported from `@weasel-js/geom/warp/pins` for tracing and bounding a solve, and is not covered here.

## Read from

In path-tools: `pathEffects/` (`actions.ts`, `params.ts`, `effectForms.ts`, `hiding.ts`, `retarget.ts`,
`spine.ts`, `settingsForm.ts`); `warp/` (`warpActions.ts`, `useWarpTool.ts`, `warpParams.ts`, `pathWarp.ts`,
`warpTargets.ts`, `warpSelection.ts`, `warpSettingsForm.ts`, and the head of `warpHandles.ts`);
`shared/outlineSession.ts`; `actionParamSchema.ts`; `toolSets.ts`; `featurePresets.ts`; `index.ts`; and the
effect line of `pathEdit/enterPathEdit.ts`. In core: `core/scene/pathEffects/` (`index.ts`, `effects.ts`,
`tween.ts`, `source.ts`, `textAlong.ts`, `textAlongBands.ts`); `domains/pathEffects/` (`index.ts`,
`readSource.ts`, `effectSources.ts`, `hiddenSources.ts`); `GEOMETRY_BOUND_DATA` in
`domains/paths/pathEditExtension.ts`; and `barrel/paths.ts`. In geom: `paths/bendAlongPath.ts`,
`paths/repeatAlongPath.ts`, `paths/roughenPath.ts`, `paths/zigzagPath.ts`, `paths/puckerBloatPath.ts`,
`paths/tweenPaths.ts`, `track/run.ts` for `TrackSide`; `warp/index.ts`, `warp/pins/index.ts`, `warp/pathWarp.ts`, `warp/warpPath.ts`,
`warp/pinWarp.ts`, `warp/pinWarpMesh.ts`, `warp/mesh.ts`, `warp/quad.ts`; and `package.json` for `earcut`. In
editing: `actions/delete/delete.ts`. In text-tools: `actions/editEffectText.ts`. In svg: `sceneMetaEffect.ts`,
`documentSvgNodes.ts`, `draftSpecs.ts`, and the effect lines of `sceneSvgWalk.ts` (2026-12-13).

Not yet covered here, and still to be read from the source: how the warp control layer draws and hit-tests
(`warpHandles.ts` past its head); what `readEffectSource` reads for a non-text source (`readSource.ts`'s
`readShape`); and the pin warp's solver (`arap*.ts`, `injective.ts`, `cloughTocher.ts`, `refine.ts`).
