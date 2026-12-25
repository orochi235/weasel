---
packages: [guides, ui-canvas, core]
---

# 6.11 Placement aids

**Placement aids** are what a person places things against: a **grid** drawn on the canvas, the **rulers** along
its top and left edges, the **guides** dragged off them, and the lines and gaps a box's siblings offer while it
moves. `@weasel-js/guides` draws them, stores the guides, and turns each into snap targets; how those targets are
ranked and applied is the snapper's ([§5.18](../05-input/18-snapping.md)). It also ships the layout strategies a
container arranges its children with.

| Import | Carries | React |
|---|---|---|
| `@weasel-js/guides` | The grid (`createGridPreset`, `createGridLayer`, `createCellHighlightLayer`, `useGridCellHover`, `pointToGridCell`, `sceneGridRegions`, and the line readers); the rulers (`createRulers`, `rulerTicks`, `rulersLayout`, `rulersSchema`); guides (`useGuides`, `createGuidesLayer`, the guide ops); alignment and spacing (`deriveAlignmentGuides`, `matchSpacing`, `measureGaps`, the scene box readers); the snap sources; spacing hints (`createSpacingHintsPreset`, `createDistanceReadoutContribution`, `measureDistances`); and the layout strategies. | A required peer (`>=18`), beside `@weasel-js/core` and `@weasel-js/geom`. `useGridCellHover` and `useGuides` need it; nothing else does. |
| `@weasel-js/ui-canvas` | `<Rulers>`, the chrome that draws what `createRulers` lays out. | Yes. |

The package has one import path, its root. It depends on `@weasel-js/quantity` (units and the ruler's step),
`@weasel-js/prefs-schema` (`rulersSchema`), and `@weasel-js/registry`, installed with it.

The snap sources (`gridSnapSource`, `guideSnapSource`, `alignmentSnapSource`, `spacingSnapSource`), their options,
and the readout that marks what a snap met are [§5.18](../05-input/18-snapping.md#shipped-sources). Render layers
and the `grid` slot are [§4.5](../04-drawing/05-render-layers-and-slots.md); the view,
[§4.7](../04-drawing/07-the-view.md); unit scopes and `drawnAt`,
[§3.8](../03-the-scene/08-what-a-container-does-for-its-children.md#units); ops and undo,
[§3.12](../03-the-scene/12-changing-a-scene.md); actions, [§5.3](../05-input/03-actions.md); contributions,
[§5.13](../05-input/13-contributions.md); presets, [§5.14](../05-input/14-presets.md); chrome,
[§5.15](../05-input/15-affordances-and-chrome.md). Align and distribute commands are
[§6.3](03-arranging.md); measuring, [§6.12](12-measuring.md); symmetry,
[§6.13](13-symmetry.md).

## Grids

`createGridPreset(opts)` is a grid as one `<SceneCanvas features>` preset: `createGridLayer` in the `grid` slot,
and a `gridSnapSource` on the same lines, both running from one `origin`. The grid snap is a fallback with
unlimited reach, so it holds any axis no target in reach claims and never displaces one.

| `GridPresetOptions` field | Default | Meaning |
|---|---|---|
| every `GridLayerOptions` field | | The drawn grid, below. `spacing`, `unitSystem`, and `scopes` also go to the snap source. |
| `id` | `'grid'` | The preset's id, and its snap source's. The layer's id stays `'grid'`. |
| `snap` | `{}` | `false` draws without snapping. Otherwise `origin` and `gridOf` for the source; `origin` stands in for the layer's when that is absent. |

Both halves run from the layer's `origin`, else the snap's, else world `(0, 0)`. `gridOf` gives containers grids
of their own (below); pair it with `regions` from `sceneGridRegions` called with the same `gridOf`, so what is
drawn is what snaps.

| `GridLayerOptions` field | Default | Meaning |
|---|---|---|
| `spacing` | required | The lines: a `GridSpacing`, below. |
| `unitSystem` | none | `PlaneUnits` to read tagged lengths in. A tagged length without it, or `scopes`, is a configuration error. |
| `scopes` | none | `GridScopes`: read `spacing` in the root's unit scope outside every region and in each region's own scope inside it, in place of `unitSystem`. |
| `regions` | none | `() => readonly GridRegion[]`, read every paint: containers drawing a lattice of their own. |
| `bounds` | the visible world rect | `(view, dims) => Rect`, read every paint: the area to cover. Only the part the canvas shows is drawn. |
| `origin` | the bounds' corner, else world `(0, 0)` | A point the root's lattice, and every region's with no frame, passes through. Give it the snap source's `origin`. |
| `accentEvery` | none | Every Nth cell line takes the accent style. 0 or absent for none. |
| `subdivisions` | none | Sub-lines per cell; drawn when above 1. |
| `style` | gray at 0.25, 0.45, and 0.12 alpha, 1 px | `{ line, accent, sub }`, each a `CommandStroke`. |

- **World space.** The layer (id `'grid'`, label `'Grid'`) draws in world space, so it pans and zooms with the
  content. Stroke widths are screen pixels at any zoom, in a turned frame too.
- **Thinning.** A family of lines (sub-lines, cell lines, accents) is left out on an axis once it would sit closer
  than 4 CSS px on screen, so zooming out thins the grid to accents and then to nothing. Explicit lines are
  thinned one by one to the same gap.
- **Paint order.** Sub-lines, then cell lines, then accents. A cell line that an accent covers is not drawn twice.

### Per-axis spacing

| Type | Shape | Meaning |
|---|---|---|
| `GridLength` | `number` or `{ value, unit }` | A bare number is world (base) units; a tagged one needs `unitSystem` or `scopes`. |
| `GridSpacing` | `GridLength` or `{ x?: GridAxis; y?: GridAxis }` | One rule for both axes, or one per axis. An axis left out has no lines: it draws none and nothing snaps on it. |
| `GridAxis` | `GridLength` | A pitch from zero. |
| | `{ pitch, offset?, from?, to? }` | A pitch whose lines pass through `offset` (default 0), limited to `from`..`to` inclusive (default unbounded). |
| | `{ at: readonly GridLength[] }` | Lines at explicit positions, for uneven bays. Duplicates and non-finite values are dropped; the rest are sorted. |

Positions are measured from the grid's origin: a container's corner, or the root's `origin`. A pitch of 0 gives the
axis no lines, deliberately. A negative, `NaN`, or infinite pitch, a non-finite `offset`, or `from` past `to` also
gives none, with a development warning (at most 32 distinct warnings a session). A length whose unit cannot be
read throws, its message prefixed with the axis.

### A container's own grid

A container can run a lattice of its own, which its children snap to in its frame: from its corner, turned and
scaled as it is.

| `GridOwners` field | Meaning |
|---|---|
| `root` | The scene's outermost `UnitScope`. Given, every container declaring a scope (`GroupNode.units`) runs that scope's lattice. |
| `gridOf` | `(id) => GridSpacing | null | undefined`: a container's own grid; `undefined` leaves it to the parent, `null` means no grid inside it at all. |

| `GridRegion` field | Meaning |
|---|---|
| `outline` | The container's world outline, a closed polygon. |
| `chain` | Its unit scopes, outermost first, its own last. Absent without `root`. |
| `spacing` | Its own grid from `gridOf`, `null` for none. Absent, it runs the grid's `spacing`, or its scope's. |
| `regions` | Containers inside it running their own. |
| `frame` | Its box frame, own coordinates to world (`sceneBoxFrames`). Its lattice runs from the frame's origin along its axes. Absent, the lattice is world-aligned through the grid's origin. |

| Function | Answers |
|---|---|
| `sceneGridRegions(scene, owners, outlineOf?)` | Every container owning a grid, as `GridRegion`s nested the way the containers are. `outlineOf(id)` gives a world outline, or `null` to leave that container and everything inside it out; by default a box pose's drawn outline, and none for any other pose. |
| `gridOwner(scene, id, owners, inclusive?)` | The nearest container above `id` owning a grid, or `null` for the root's: whose lattice `id` sits on. `inclusive` counts `id` itself. |
| `regionAt(regions, point)` | The region whose lattice paints on top at `point`: the innermost holding it, the later of overlapping siblings. `null` outside them all. |

**Which lattice a container runs** (`containerLines`): its `gridOf` grid when one is given (`null` for none); else
`scopes.spacing(scope)` for its innermost scope when `GridScopes` has `spacing`; else the grid's own `spacing`,
read in its scope chain. In that last case a tag the container's system does not name is read in the nearest
scope around it that does, as the root's spacing was written there. A spacing is a length, so a scope's offset
never moves a line.

The layer draws the root lattice with every region cut out, then each region's lattice clipped to its outline with
its own inner regions cut out. A region whose frame has no inverse draws nothing.

`GridScopes` is `{ root, spacing? }`: `root` is the scene's outermost scope, as `sceneUnitScopes` is handed it, and
the grid's `spacing` is read in its system; `spacing(scope)` is the grid inside a container's scope, in that
scope's units.

### Cells and cell highlight

A **cell** is the gap between two adjacent lines on each axis, numbered from the line through each axis's offset
(or its first explicit line). An axis with no lines is one cell, 0, spanning the region, or without end at the root.

| Name | Shape | Meaning |
|---|---|---|
| `GridCell` | `{ col, row, box, frame?, outline?, holes? }` | `box` is in the grid's space: world, or `frame`'s, cut to the region's box. `outline` is its region's and `holes` those of the regions painting over part of it, all in world units: the cell shows inside the one and outside the others. |
| `pointToGridCell(point, spacing, unitSystem?, origin?, scoped?)` | `GridCell | null` | The cell holding `point` on the lattice of the innermost region holding it, else the root's through `origin` (default `(0, 0)`). `scoped` is `GridScoping`, `{ scopes?, regions? }`. `null` outside the lines (past `from`..`to`, past the explicit lines), in a region with no grid, or where a pitch is too fine to count out to the point. |
| `createCellHighlightLayer(opts)` | `RenderLayer` | Fills one cell (id `'cell-highlight'`). `getCell` is read every paint and may answer `null`; `fill` defaults to a soft green (`rgba(127,176,105,0.15)`). A root cell without end is filled where the canvas shows it. |
| `roundToCell(value, cellSize)` | `number` | `value` rounded to the nearest multiple of `cellSize`, never `-0`. A non-finite value, a cell size that is not positive and finite, or an overflowing result returns `value`. |
| `gridFit(points, lines, tolerance?)` | `{ fits, misses }` | Whether every point sits within `tolerance` (default `1e-6`) of a line on each axis `lines` has: a hanger's holes on a pegboard. Points are in the grid's own space. Each miss is a `GridMiss`, `{ index, axis, distance }`. |

### `useGridCellHover` { .react }

`useGridCellHover(opts)` tracks the cell under the pointer and answers `{ cell, getCell }`. `getCell` is stable and
goes straight into `createCellHighlightLayer({ getCell })`; each call reads the cell again from the pointer's last
point, so a pan or zoom under a still pointer moves it, and
`cell` is `null` while that point is off the element. With several pointers over it, the latest to move counts. State
changes only when the cell does.

| Option | Default | Meaning |
|---|---|---|
| `ref` | required | The element to listen on, usually the canvas. Followed as it stands after each render. |
| `view` | required | `() => ViewTransform`, read on every move and every `getCell()`. |
| `spacing`, `unitSystem`, `scopes` | | As the layer's. |
| `origin` | `(0, 0)` | The root lattice's anchor. |
| `regions` | none | Read on every move. |
| `onChange` | none | `(cell) => void` on each change, to `null` included: repaint here. |
| `enabled` | `true` | `false` drops the listeners and the cell without unmounting. |

The cell goes to `null` on `pointerleave`, `pointercancel`, and when the listeners are dropped.

### Reading a grid's lines

The readers every grid consumer shares, for a host building its own. `AxisLines` is `{ pitch, offset, from, to }`
or `{ at }`, in numbers.

| Function | Answers |
|---|---|
| `resolveGridLines(spacing, read)` | `GridLines`, `{ x, y }` of `AxisLines | null`, each length read by `read(v, axis)`. |
| `gridLines(spacing, unitSystem, scopes, chain?)` | The lines in world units: in `chain` (default the root alone) when `scopes` is given, else against `unitSystem`. |
| `containerLines(own, spacing, unitSystem, scopes, chain)` | A container's lines in its own coordinates, by the rule above; `null` for none. |
| `linesNear(a, v)` | The line at or before `v` and the one after, nearer first, the upper on a tie; at an end, the two nearest. Empty for a non-finite `v`. |
| `nearestLine(a, v)` | The nearest line, or `null`. |
| `linesIn(a, lo, hi)` | Every line from `lo` to `hi`, in order. The caller bounds how many a pitch gives. |
| `cellOf(a, v)` | `{ index, lo, hi }`, or `null` outside the lines. `a` of `null` is one endless cell, 0. |
| `mapLines(a, scale, shift)` | `a` with every position `p` moved to `p * scale + shift`. |

## Rulers

`createRulers(opts)` builds rulers along a 2D canvas's top and left edges. Its contribution, for
`<SceneCanvas ambient>`, follows the view and the pointer, claims presses on the strips the rulers cover, and turns
a drag into a guide. The rulers themselves are chrome: `<Rulers rulers={…}>` from `@weasel-js/ui-canvas` draws
them over the canvas from the same object. Labels read in the unit scopes of the frame under the pointer, falling
back to `root`.

| `RulersOptions` field | Default | Meaning |
|---|---|---|
| `guides` | required | The `GuideStore` a drag adds to, moves in, and removes from. `useGuides()` is one. |
| `root` | required | The document's `UnitScope`: what labels read in outside every frame declaring its own. |
| `origin` | world zero | The world point the document reads 0 at. |
| `size` | 20 | Each ruler's thickness, CSS px. |
| `majorPx` | 100 | The most screen px between labeled ticks. |
| `minorPx` | 6 | The least screen px between unlabeled ticks. |
| `lengths` | `scaleBar`'s | The `UnitValue`s a labeled step chooses among. |
| `yAxis` | `'down'` | `'up'` labels the left ruler with world y negated, for a document whose y runs up the screen. |
| `guideColor` | the guides layer's | The color of the guide a drag is placing. |
| `id` | `'rulers'` | The contribution's id, and the prefix of its layers', actions', and bindings'. |
| `newGuideId` | `<id>-<time>-<n>` | Mints a placed guide's id. |

| `Rulers` member | Meaning |
|---|---|
| `contribution` | The `SurfaceContribution`: always eligible, with the pointer and guide actions, hover and drag bindings, the draft layer, and the hit layer. |
| `size` | Each ruler's thickness. |
| `get()`, `subscribe(listener)` | The `RulersState`, and hearing it change. |
| `follow(view, size)` | Report the view and the canvas's CSS size, for a host that is not a `<SceneCanvas>`; there the contribution reads both every paint. Such a host still installs the actions, bindings, and hit layer on its dispatcher. |
| `layout()` | Both rulers' ticks (`RulersLayout`), or `null` before the first paint. |
| `settled(guides)` | `guides` less the one a drag is moving, which the rulers draw where it is going: what a guides layer's `getGuides` should draw. |

**One instance serves one canvas.** Attaching it to a second while the first is mounted throws. Detaching resets
the state, so chrome stops drawing a canvas that has gone.

### Dragging guides

The hit layer (`<id>-hit`, screen space, draws nothing) claims every press on the rulers, exclusively. A press
off them within 4 screen px of a placed guide (along its `span`, for one with a span) claims that guide, the
nearest winning. The drag action, `<id>.guide` (label `'Place Guide'`, requiring `view`, `snap`, `applyOps`, and
`scene`), then runs:

| Press on | The drag | Release |
|---|---|---|
| The top ruler | Places a guide across the canvas, `axis: 'y'`, at a world y. Cursor `row-resize`. | Adds it, unless released back over the top ruler. |
| The left ruler | Places a guide down the canvas, `axis: 'x'`, at a world x. Cursor `col-resize`. | Adds it, unless released back over the left ruler. |
| A placed guide | Moves it, keeping its id and other fields. | Moves it; over either ruler, removes it; at its old offset, nothing. |
| The corner box | Swallowed. | Nothing. |

The guide's point goes through a `point` session of the `snap` dep ([§5.18](../05-input/18-snapping.md)), with a
moved guide's id excluded, so it lands on whatever the canvas snaps to, under the snap modifier roles. While
the drag runs, the guide is the state's `draft`, drawn by the `<id>-draft` layer across the canvas. Release commits
one undo step through `commitOps`, labeled with the op's label; on a canvas with neither `applyOps` nor a scene the
op is applied straight to the store. A cancel commits nothing.

The hover action, `<id>.pointer`, moves each ruler's marker and reads the frame under the pointer; off the canvas
the labels go back to the document's frame.

### Ticks and frames

| Function | Answers |
|---|---|
| `rulersLayout(state, spacing?, yAxis?)` | `RulersLayout`, `{ top, left, pointer }`, or `null` before the canvas has a view. `pointer` is in CSS px from the canvas's top-left. |
| `rulerTicks(opts)` | One ruler's `RulerTicks`, below. |
| `documentRulerFrame(root, origin?)` | `RulerFrame` for the document: `{ id: null, scopes: [root], origin }`. |
| `createRulerFrameLookup(scene, root, origin?)` | `(p) => RulerFrame`, built over the scene as it stands: the topmost node declaring a unit scope whose drawn box holds `p`, with its scope chain and its box's own origin. The rulers' action rebuilds it when the scene's version changes. |
| `rulerPartAt(x, y, size, canvas?)` | `'top'`, `'left'`, `'corner'`, or `null`, for a canvas point in CSS px. Given the canvas's `{ width, height }`, a point past its right or bottom edge is on no ruler; without it, or while it has no width or height, the strips run on. |
| `guideAxisOf(part)` | The axis a drag off `'top'` or `'left'` places: `'y'` and `'x'`. |

| `RulerTicksOptions` field | Default | Meaning |
|---|---|---|
| `pxPerUnit` | required | Screen px per world unit along the ruler (`view.scale.x` or `.y`); negative on a flipped axis. |
| `start` | required | The world coordinate at the ruler's screen 0. |
| `length` | required | The ruler's length on screen, px. |
| `scopes` | required | The frame's unit scopes, outermost first. |
| `origin` | 0 | The world coordinate that reads 0. |
| `majorPx`, `minorPx`, `lengths` | 100, 6, `scaleBar`'s | As `createRulers`'s. |

The labeled step is the one `scaleBar` picks for `majorPx`, so a ruler and a scale bar at one zoom agree, and
inside a frame drawn at a declared magnification the labels read its true lengths. Each step is cut into the first
of 10, 5, or 2 parts whose ticks stay `minorPx` apart, else none. `RulerTicks` is `{ ticks, step, unit,
subdivisions, magnification }`; each `RulerTick` is `{ at, major, label? }`, labels formatted to the scale bar's
`places` with no suffix: 3, or as many as a caller-given length is written with. A ruler gives no ticks when labeled ones would sit under a pixel apart or when ticks a step apart would be
one number.

`rulersSchema` is the rulers' setting as a prefs group, `'Rulers'`, holding `visible` (`'Show rulers'`, default
`false`); `RulersSettings` is its values.

## Guides

A `Guide` is a horizontal or vertical world-space line, used as a snap target and drawn as an overlay. Ruler
guides and the derived alignment lines share the type and the layer.

| `Guide` field | Meaning |
|---|---|
| `id` | Stable, caller-supplied. The store's key and the render key. |
| `axis` | `'x'`: a vertical line at world `x = offset`, snapping x. `'y'`: a horizontal line at world `y = offset`. |
| `offset` | World position on `axis`. |
| `span` | `{ min, max }` on the other axis: the stretch worth drawing. Absent, the line runs across the canvas. |

Every field is read-only, as are the lists `useGuides` hands out: change a guide by adding its replacement.

**Guides are not scene objects.** They live in a `GuideStore` outside the scene, which keeps no history and
persists nothing. The ops make a change an undo step on the canvas's history; they write to the store they close
over, leave the commit adapter alone, and are `sessionOnly`, so a serialized history leaves them out and keeps
the steps around them.

| `GuideStore` member | Meaning |
|---|---|
| `addGuide(guide, index?)` | Add, at `index` when given, else at the end; over the same id, replace it where it stands. |
| `removeGuide(id)` | Remove by id. |
| `getGuides()` | The list now. |

| Op builder | Label | Applied | Inverse |
|---|---|---|---|
| `createAddGuideOp(store, guide, index?)` | `'Add Guide'` | Adds, or replaces the guide with its id; a no-op over an equal one. | Puts back the guide it replaced, else removes it. |
| `createReplaceGuideOp(store, from, to)` | `'Move Guide'` | Puts `to` in place of `from`: over the guide with its id, or, where the ids differ, where `from`'s guide stood, which is removed. A no-op when that changes nothing. | Puts back what the store held, which may differ from `from` if the store changed; removes `to` where it held none. Before apply, puts `from` back. |
| `createRemoveGuideOp(store, guide)` | `'Remove Guide'` | Removes the guide with `guide`'s id; a no-op when there is none. | Adds back the removed guide where it stood. Before apply, adds `guide`. |

Guides are compared field by field (`span` by its ends, a field set to `undefined` counting as absent).

### `useGuides` { .react }

`useGuides(initial = [])` is an in-memory `GuideStore` in React state. Of two guides in `initial` with one id, the
later stands, in the first one's place.

| Member | Meaning |
|---|---|
| `guides` | The list as state: re-renders on change. For a guide list in the UI. |
| `getGuides()` | Stable; reads the latest list, a change included as soon as it is made, ahead of the render. Pass this, not `guides`, to anything built once and run per frame. |
| `addGuide(guide, index?)` | As the store's; an equal guide changes nothing. |
| `removeGuide(id)` | No-op when missing. |
| `clearGuides()` | Drop every guide. |
| `subscribe(listener)` | Hear each change once `getGuides` returns it: pass to `createGuidesLayer`. |

### The guides layer

`createGuidesLayer(opts)` draws guides and equal-spacing gaps in screen space, projecting each world offset through
the view. A guide off the canvas is skipped.

| `GuidesLayerOptions` field | Default | Meaning |
|---|---|---|
| `getGuides` | required | Stable getter for the list: `useGuides().getGuides`, or `rulers.settled(getGuides())`. |
| `subscribe` | none | Where it hears the guides change, to repaint. |
| `getGaps` | none | Gaps to draw, `SpacingGap[]`. |
| `subscribeGaps` | none | Where it hears the gaps change, so cleared gaps stop drawing. |
| `extent` | `'span'` | `'span'` draws a guide with a `span` as a segment over it; `'full'` draws every guide across the canvas. |
| `ticks` | 6 | CSS px of the tick across each end of a segment; 0 for none. |
| `gapLabels` | `true` | `true` labels a gap with its size rounded to a whole world unit; a function formats it; `false` omits it. |
| `lineWidth` | 1 | CSS px. |
| `color` | `'#3aa0ff'` | Guide lines, and gaps without `gapColor`. |
| `gapColor` | `color` | Gap markers and their labels. |
| `dash` | solid | Dash pattern for guide lines, CSS px. Gaps stay solid. |
| `id`, `label` | `'guides'`, `'Guides'` | For a second guides layer on one canvas. |

A `SpacingGap` is `{ axis, min, max, at }`: for `'x'`, a horizontal gap from `x = min` to `x = max`, drawn at
`y = at`.

## Alignment and spacing

While a box moves, its siblings offer lines (their edges and centers) and gaps (the spacing already between them).
`alignmentSnapSource` and `spacingSnapSource` snap to both and mark what they met
([§5.18](../05-input/18-snapping.md#shipped-sources)); the functions here are the geometry they read, for a host
of its own.

| Function | Answers |
|---|---|
| `deriveAlignmentGuides(targets, opts?)` | Candidate `Guide`s: each box's two edges and center on each axis, and the page box's. Offsets that coincide, equal up to float noise at any scale, merge into one guide, placed and named by the first found, its `span` covering every box that produced it. Ids are `align:<axis>:<offset to 3 places>`, with `~2`, `~3` on a clash. x guides first, then y, each in the order found. A box with a non-finite coordinate offers none. |
| `matchSpacing(bounds, targets, worldTolerance, moving?)` | `SpacingMatchResult`, `{ dx, dy, gapsX, gapsY }`: the nearest move within `worldTolerance` (`{ x, y }`, world units) on each axis that gives `bounds` a gap to a neighbor equal to one already between two other boxes, or centers it between its two neighbors; and every gap equal to the one snapped to, its own included, ready for `getGaps`. |
| `measureGaps(targets, axis)` | The visible gaps on `axis`: between two boxes sharing some of their cross range, where either is the other's nearest on that side (every one tied for nearest) and no third box stands in the strip between. A box that touches its nearest has no gap there. Each gap once; a layout's mirror image has its gaps mirrored. |
| `worldBoundsOf(scene, ids, opts?)` | Each id's world drawn box, stroke and rotation included; ids the scene no longer holds are skipped. |
| `worldUnionOf(scene, ids, opts?)` | The union of those, or `null`. |
| `siblingBounds(scene, ids, opts?)` | The boxes of the nodes sharing a parent with one of `ids`, less the set, the subtrees it moves, the containers holding any of it, and hidden nodes: what equal spacing measures while `ids` move. |

| `DeriveAlignmentGuidesOptions` field | Default | Meaning |
|---|---|---|
| `page` | none | A page box whose edges and center are candidates too. |
| `planeOf` | none | `(target, index) => PlaneMap`: the parallax plane a target's pose is in, so its box is carried to the camera's world. |
| `edges`, `centers` | `true`, `true` | Which lines to emit. |
| `poseDescriptor` | `AUTO_POSE_DESCRIPTOR` | How a target is read, so a rotated sibling offers its ink edges. |

| `SceneBoundsOptions` field | Default | Meaning |
|---|---|---|
| `poseDescriptor` | `AUTO_POSE_DESCRIPTOR` | Pass the canvas's, so the boxes agree with what it draws. |
| `planeOf` | none | `(id) => PlaneMap` for a node on a parallax layer. |
| `includeStroke` | `true` | `false` measures the pose box alone. |
| `scale` | 1 | The camera's scale, which a screen-pixel stroke width resolves at; on a plane, at the scale the camera draws that plane at. |

Rules of `matchSpacing`:

- **`moving` says which edges move**, per axis: `'both'` for a translate (the default on each axis), `'min'` or
  `'max'` for a resize dragging that edge (`SpacingEdge`), `null` to leave the axis alone. A resized edge can also
  match the box's own gap on the side that stays put, and snaps only for a gap on the side that moves.
- **Every gap marked is one the box has.** A reference gap the box stands inside does not count, no placement is
  offered across a gap another box blocks or runs the box into a target, and a snap on one axis that the other's move carries off its gap is
  dropped.
- **Targets exclude the box.** A target with a non-finite coordinate counts for nothing. Measuring is quadratic in
  the targets, so the last call's gaps are kept while the targets stand still.

## Spacing hints

`createSpacingHintsPreset(opts?)` is spacing hints as one `<SceneCanvas features>` preset: a `spacingSnapSource`,
an `alignmentSnapSource` if asked, and the Alt-hover distance readout, which its `build` makes once for each canvas
it runs on. The canvas's snap readout draws the marks.

| `SpacingHintsOptions` field | Default | Meaning |
|---|---|---|
| `id` | `'spacingHints'` | The preset's id. Given, its sources are `<id>.spacing` and `<id>.alignment` and its readout `<id>.readout`, so two presets can share a canvas; otherwise each keeps its own default id. |
| `spacing` | `true` | Snap a move to a gap already between its siblings, and mark the equal gaps. |
| `align` | `false` | Snap to the siblings' edges and centers too, and mark the line met. |
| `reachPx` | the canvas's reach | Snap distance, screen px. |
| `filter` | every node | `TargetFilter`, `(node) => boolean`: which nodes the sources line up and space against and the readout measures to. |
| `readout` | on | `DistanceReadoutOptions` less `color`, or `false` for none. |
| `color` | the readout layer's | The marks' and the readout's color. |

`createDistanceReadoutContribution(opts?)` is the readout on its own, for `<SceneCanvas ambient>`: while the
modifier is held over a shape, the distances from the selection's box to that shape's, on each axis where they
separate. It runs on `hover` bindings, so it claims no input; a press hides it, and so does leaving the canvas with
the key still held. It measures through the canvas's `drawnBoxes` dep, the boxes its spacing snap measures, and
writes `distance` marks (each value divided by the magnification its ends are drawn at, `sceneMagnification`) and
`line` marks for leaders to the canvas's `snapReadout` store. One instance serves one canvas: attaching it to a
second while the first holds it throws.

| `DistanceReadoutOptions` field | Default | Meaning |
|---|---|---|
| `modifier` | `'alt'` | The key held: `'alt'`, `'ctrl'`, `'meta'`, or `'shift'`. |
| `color` | the readout layer's | The marks' color. |
| `id` | `'distanceReadout'` | The contribution's id; its action is `<id>.measure`. |
| `filter` | every node | Over a node this refuses, it shows nothing. |

The result is a `DistanceReadoutContribution`: the contribution plus `read()`, the `DistanceReadout` on screen now,
empty while hidden. The action requires `selection`, `scene`, `nodeAtPoint`, `poseDescriptor`, `drawnBoxes`,
`boundsIncludeStroke`, `view`, and `snapReadout`; the pick under the pointer skips the selection and everything
under it.

`measureDistances(from, to)` answers `DistanceReadout`, `{ gaps, leaders }`, ready for a guides layer's
`getGaps` and `getGuides`. On each axis where the boxes separate, the gap from one's near edge to the other's,
drawn through the range they share on the other axis, or through `from`'s center with a leader along `to`'s edge
when they share none. Where one box holds the other on an axis and they overlap on the other, the inner box's
distances to the outer's two edges. An axis where they partly overlap or meet flush has no distance.

## Layout strategies

guides ships the strategies a container arranges its children with; the contract they implement and each one's
options and behavior are [§3.9](../03-the-scene/09-layout.md#strategies-in-guides).

| Names | What they are |
|---|---|
| `freeform`, `tileGrid`, `snapPoint`, `slots`, `pack`, `quadtree`, `sequenceLayout` | The strategies, and the sequencer `slots` and `pack` run on. |
| `rowSlots`, `gridSlots`, `ringSlots` | The `Arrangement`s `slots` takes. |
| `createPerContainerStrategy(factory, opts)` | A strategy that keeps state: `factory` runs once per container, and up to `max` (default 256) are kept, the one used longest ago dropped first. `forget(containerId)` drops one. |
| `noSnap`, `nearestSnap`, `nearestWithin`, `containedThenNearest`, `cellThenNearest` | The drop-target pickers, each a `LayoutSnap`. |

## Read from

`packages/guides/package.json`, `README.md`, and `src/index.ts`; `packages/guides/src/grid/`: `README.md`,
`index.ts`, `preset.ts`, `axes.ts`, `clip.ts`, `lattice.ts`, `layer.ts`, `reading.ts`, `regions.ts`, `cellHighlight.ts`,
`pointToGridCell.ts`, `useGridCellHover.ts`, `roundToCell.ts`, and `fit.ts`; `src/rulers/`: `index.ts`,
`createRulers.ts`, `actions.ts`, `hit.ts`, `layout.ts`, `ticks.ts`, `reading.ts`, and `settings.ts`;
`src/guides/`: `README.md`, `index.ts`, `types.ts`, `ops.ts`, `sameGuide.ts`, `useGuides.ts`, and `layer.ts`;
`src/guides/alignment/`: `index.ts`, `types.ts`, `derive.ts`, `match.ts`, `spacing.ts`, and `sceneBounds.ts`;
`src/spacingHints/`: `index.ts`, `preset.ts`, `distance.ts`, and `distanceReadout.ts`; `src/sources/`: `index.ts`,
`grid.ts`, `guides.ts`, `alignment.ts`, `spacing.ts`, `targets.ts`, and `lines.ts`; `src/layout/perContainer.ts`,
`src/layout/snaps.ts`, `src/layout/strategies/index.ts`, and `src/strategies/onPlane.ts`;
`packages/ui-canvas/src/components/Rulers/Rulers.tsx` (2026-12-13).

Not yet covered here, and still to be read from the source: how `<Rulers>` draws the strips, the corner unit box,
and the pointer marker (`packages/ui-canvas/src/components/Rulers/`); and how the alignment and spacing sources
build their marks and pick their probes on a resize (`sources/alignment.ts` and `sources/spacing.ts`, beyond their
options).
