---
packages: [core, editing, modes]
---

# 5.15 Affordances and chrome

An **affordance** is a piece of interactive chrome declared once as a list of regions: each region has a shape,
an optional paint, and the `hitKind` a press on it reports, so what is painted and what is grabbed come from one
declaration. **Chrome** is everything a canvas draws over its document that is not the document: the selection
outline, the handles, a marquee, snap guides. Each piece of chrome has a **chrome id**, and one rules table,
**chrome-caps**, decides from that id whether the piece is painted and whether it can be hit.

`@weasel-js/core`'s root carries all of core's part: the affordance types (`Affordance`, `AffordanceRegion`,
`AffordanceBinding`, `CommonAffordanceScratch`, `CustomPaintContext`, `LayerHit`, `ChromeState`),
`composeAffordanceLayer`, `hitAffordanceRegions` and its helpers, the path-anchor affordances, `layerAffordance`,
the chrome-caps rules and conditions, `useHoverTracking`, the `chromeRules` dep's types, the `SelectionChrome`
contract and the selection layers' option types, `gateLayer`, and `createModeDecorationLayer`. React is a required
peer of core (`>=18`); of these names only `useHoverTracking` is React, and `<SceneCanvas>` sources the
`chromeRules` dep.

`@weasel-js/editing`'s root carries the shipped selection chrome: `SELECTION_CHROME`, the selection overlay layers,
`createCornerResizeAffordance`, `createRotationAffordance`, and the rotation-handle geometry.
`@weasel-js/editing/presets` carries the `selectionChrome` preset. `@weasel-js/modes`' root carries
`createModeDecorations`; React is an optional peer of modes and nothing here needs it.

The binding predicates that match a hit's kind (`isResizeHandle`, `isRotateHandle`, `isAnchor`,
`isControlHandle`, `isAnchorOrControl`, `isSegment`) come from `@weasel-js/routing`. How a claim bars bindings,
and how a winner is chosen, is [§5.6](06-the-dispatcher.md#claims); contributions and `claimed` eligibility,
[§5.13](13-contributions.md); presets and their `chrome` and `chromeRules` roles, [§5.14](14-presets.md); cursors
over handles, [§5.17](17-cursors.md); what is under the pointer, [§5.16](16-picking.md); modes
and capabilities, [§5.19](19-modes-and-capabilities.md); render layers, the
`selectionOverlay` slot, and a registered layer's hit-test, [§4.5](../04-drawing/05-render-layers-and-slots.md);
selection as state, [§3.16](../03-the-scene/16-selection.md). The resize and rotate actions the handles start are
[§6.2](../06-editing/02-transforming.md); anchor editing is
[§6.8](../06-editing/08-paths.md). The guide teaches this in
[Chapter 18](../../18-picking-affordances-and-cursors.md).

## `Affordance`

| Field | Shape | Role |
|---|---|---|
| `id` | `string` | Required. Its chrome id: chrome-caps gates every region it returns by it. |
| `regions` | `(state: ChromeState, view: View) => readonly AffordanceRegion[]` | Required. Its regions for this state; `[]` draws nothing. `view` is the one being painted or pressed, for regions left out by their distance on screen. |
| `regionsAt` | `(state, wx, wy, view) => readonly AffordanceRegion[]` | Optional. The regions a press at world `(wx, wy)` can hit, in `regions`' order; a hit test reads these in place of `regions`. For an affordance with many regions, narrowed by an index. |
| `decorate` | `(state, view) => DrawCommand[]` | Optional. Paint only, run after the affordance's regions; for a decoration outside any one target's frame. |

A region lives in the frame of its `targetId`: the bounds `state.boundsOf(targetId)` returns, with their
`rotation` and `transform` composed about the box center. The framework applies that frame for paint and for
hit-test, so an affordance never handles rotation, zoom, or world-to-screen math. `targetId: null` is the world
frame. A target whose bounds are null is drawn in the world frame too.

## `AffordanceRegion<TScratch>`

| Field | Shape | Default | Role |
|---|---|---|---|
| `id` | `string` | required | Stable region id (`corner-min-min`), for debug overlays. |
| `chromeId` | `string` | none | A chrome id gating this region on top of its affordance's. |
| `targetId` | `string | null` | required | Whose bounds give the local frame; `null` for world. |
| `shape` | see "Shapes" | required | Where it is, in the local frame. |
| `paint` | see "Paints" | none | How it is drawn. Omitted, the region is hit-only. |
| `hitKind` | `string` | `` `${affordanceId}:${regionId}` `` | What a press reports as `AffordanceHit.kind`: `'handle:top-left'`, `'rotate-handle'`, `'anchor:3'`. Inside a layer an app registers, the default is `layer:<layerId>`. |
| `cursor` | `CursorSpec | ((at, view) => CursorSpec)` | none | The hover cursor: one spec, or one worked out from the world point `at`. |
| `strength` | `'exclusive' | 'shared'` | `'shared'` | Applies in canvas chrome and registered layers. |
| `claimedKinds` | `readonly ClaimableGesture[]` | all | Which gestures an exclusive claim bars. |
| `bind` | `() => AffordanceBinding<TScratch>` | required | Called once, when the region is hit. Snapshot state here, not in `regions`. |

`AffordanceBinding<TScratch>` is `{ initialScratch?: TScratch }`: what the region already knows, handed on to the
action. `CommonAffordanceScratch` names the scratch fields that mean the same to every affordance:

| Field | Shape | Lifted onto the hit as |
|---|---|---|
| `targetId` | `string` | `targetIds: [targetId]` |
| `anchor` | `{ x: 'min' | 'max' | 'free'; y: 'min' | 'max' | 'free' }` | `anchor`: which corner or edge stays fixed in a resize. |
| `fixedPoint` | `{ x, y }`, world | `fixedPoint`: the resize's fixed corner, the rotation's pivot. |

### Shapes

Hit sizes are in screen pixels; positions are target-local.

| `kind` | Fields | Hit |
|---|---|---|
| `'point'` | `x`, `y`, `hitRadiusPx`, `standoff?`, `turned?`, `cornerOf?`, `edgeOf?` | A square of half-extent `hitRadiusPx` on screen, square to the screen unless `turned`. |
| `'rect'` | `x`, `y`, `width`, `height` | The rect in the local frame, so it turns with the target. |
| `'annulus'` | `cx`, `cy`, `rx`, `ry`, `innerX`, `innerY`, `innerWidth`, `innerHeight`, `minBandPx?` | Inside the outer ellipse and outside the inner rect. |
| `'outline'` | `path: PolygonPath`, `hitRadiusPx` | Within `hitRadiusPx` of the path's outline, either side. It has no built-in paint. |

| Point option | Effect |
|---|---|
| `standoff: { px, normal }` | Pushes the anchor `px` screen pixels off the edge whose target-local outward normal is `normal`, along that normal as it lands on screen. |
| `turned: true` | Turns the square to the angle the target's x axis lands at on screen. |
| `cornerOf: { width, height, outward }` | A corner of a body that size. On an axis where the body spans under four `hitRadiusPx` on screen, the square is cut along the body's edge as it lands on screen, and only the part outside takes a press, so a small body can still be grabbed. |
| `edgeOf: { width, height }` | An edge midpoint. While either side spans under `EDGE_HANDLE_MIN_RADII` (6) hit radii on screen, it is neither hit nor painted. |

`minBandPx` widens the annulus's `rx` and `ry` so the band reaches at least that many screen pixels past the inner
rect's farthest edge from the center. Paint and hit-test both widen it through `annulusSemiAxes`, so the ring you
see is the ring you grab. The floor is in screen pixels because `ChromeState` carries no view scale.

### Paints

| `kind` | Fields | Valid over |
|---|---|---|
| `'square'` | `sizePx`, `fill?: CommandFill`, `stroke?: CommandStroke` | A `point` shape. Sized in screen pixels, turned with the hit square, and cut where `cornerOf` cuts it. |
| `'annulus'` | `fill?`, `stroke?`, `insetPx?` | An `annulus` shape. The ring, its outer edge pulled in by `insetPx` screen pixels (default 0). |
| `'custom'` | `draw: (ctx: CustomPaintContext) => DrawCommand[]` | Any shape. The only paint a `rect` or an `outline` takes. |

The types refuse any other pairing. `PointRegionPaint`, `AnnulusRegionPaint`, and `CustomRegionPaint` name what each
shape takes, for a helper that returns a paint.

`CustomPaintContext` is `{ world, local, view, state }`. `local` is the region's `shape` object itself. `world` is
`{ x, y }` for a point (its standoff applied), and for the other shapes the world-axis box around the shape: under
a turned target, the box of the turned rect, not the rect.

## `ChromeState`

Read-only state every affordance reads on every paint and hit-test. It is held across renders, so an affordance
must not cache what it reads from it.

| Field | Shape | Meaning |
|---|---|---|
| `selection` | `readonly NodeId[]` | The selected ids, less any on a scene layer this view does not paint. |
| `multiActive` | `boolean` | The canvas is in multi-mode and at least two ids are selected, still two after that filter. |
| `boundsOf(id)` | `Bounds | null` | A member's bounds, as a live move, resize, or rotate preview shows them, else as committed. Null for an unknown id. |
| `unionBounds` | `Bounds | null` | The union box while `multiActive`, recomputed from `boundsOf` on each read, with turned members expanded to their ink; null otherwise. |
| `modifiers` | `ModifierState` | `alt`, `shift`, `meta`, `ctrl` as of the call. |
| `canRotate?(id)` | `boolean` | Whether the node's pose can carry a rotation. Absent, treat as `true`. |
| `layerIsPainted?(layerId)` | `boolean` | Whether a scene layer reaches the screen in this view. |

`Bounds` is a framed rect: `x`, `y`, `width`, `height`, and optional `rotation` and `transform`. `paintsLayer(gate,
layer)` answers whether chrome goes on something painted on `layer`: true with no layer or no gate.

## Chrome colors

A canvas paint is a plain color and has no cascade, so each color the kit's chrome is painted in is a **role**:
`ChromeColorRole`, `{ token, fallback }`, a theme token's name and the color it is under no theme. `CHROME_COLORS`
holds core's, and a package with chrome of its own exports a table beside it: `GRID_COLORS`, `PATH_TOOL_COLORS`,
`DIAGRAM_COLORS`, `SYMMETRY_COLORS`, `BONE_COLOR`, and `AXIS_COLORS`.

`chromeColorFrom(source, role)` answers a role's color in the view drawing. `source` is what a layer's `draw` is
handed, or an affordance's `ChromeState`, whose `chromeColor(role)` it calls; plain data answers the fallback. Ask
at each draw. A layer with `deps` lists the colors it reads there, or a theme change shows its cached commands.

The canvas resolves a role in this order, reading each color at most once per paint:

1. A style option naming a color, where the layer or affordance takes one.
2. The `chromeColors` prop of `<SceneCanvas>` or `<Canvas>`: a `ChromeColors` record of colors by token name
   (`'--wzl-canvas-selection'`). A theme's resolved record is one.
3. The token's value on the canvas element, from the cascade.
4. The role's `fallback`, also where the value found is not a color a paint can hold (`color-mix()`, say).

The canvas repaints when the theme over it changes, and when the prop does. A host drawing with no `<Canvas>` calls
`resolveChromeColor(role, colors)` on a record of its own.

## Hit-testing

```ts
function hitAffordanceRegions(
  affordances: readonly Affordance[], wx: number, wy: number,
  state: ChromeState, view: View, isVisible?: (id: string) => boolean,
): AffordanceRegionHit | null
```

- **Across affordances, layering wins.** Affordances paint first to last, bottom to top, so the walk runs last to
  first and stops at the first affordance with a region under the point. A nearer region on a lower affordance
  does not beat a farther one on a higher.
- **Within one, the nearest wins.** Regions overlap (the four corners of a small selection all contain one
  press), so among the regions under the point the one whose center is nearest on screen wins, ties going to the
  later-declared region. An `outline` region is as near as the nearest point of its path.
- **Visible is hittable.** With `isVisible`, an affordance whose `id`, or a region whose `chromeId`, it answers
  `false` for is skipped, the same test paint makes.
- **`bind` runs once**, on the winning region.

`AffordanceRegionHit` is `{ affordanceId, regionId, region, cursor?, binding }`, with `cursor` already resolved at
the point. The helpers it shares with paint:

| Function | Returns |
|---|---|
| `annulusSemiAxes(shape, view, xf?)` | `{ rx, ry }` in local units, `minBandPx` applied. `xf` defaults to the identity frame. |
| `pointRegionFrame(shape, xf, view, half?)` | `{ x, y, angle, half, area }`: the square's world center, its turn on screen, its half-extent (`hitRadiusPx` unless given), and the convex part of it that takes a press, as screen offsets from the center. |
| `transformOf(state, targetId)` | The `TargetTransform` (`{ identity, toWorld, toLocal }`) a target's regions are drawn in. |
| `localToWorld(xf, x, y)` | A local point in world coordinates. |

`PointRegionShape` is the `point` arm of `AffordanceRegion['shape']`.

## `composeAffordanceLayer`

```ts
function composeAffordanceLayer(id: string, label: string, affordances: readonly Affordance[]):
  RenderLayer<unknown> & { hitTest(wx, wy, state, view, dims, isVisible?): LayerHit | null }
```

A list of affordances as one screen-space render layer, registered as it is with `registerLayer` or a `layers`
slot. It reads the chrome state, the chrome-caps predicate, and the debug sink off the canvas's draw envelope;
handed a bare `ChromeState` instead, it paints every affordance.

- **Paint** follows the list's order, each affordance's regions then its `decorate`. A region that is gated off,
  or an edge point with no room, is skipped. With a debug sink, each region's hit box is recorded.
- **`hitTest`** runs `hitAffordanceRegions` and returns the winner's binding as a `LayerHit`, with the region's
  `hitKind` (as `kind`), `cursor`, `strength`, and `claimedKinds` lifted on.

## Hits and claims

A press asks the canvas's `affordanceAt` what is under it, whatever tool is active, and the answer rides on the
event as an `AffordanceHit` for bindings to match on. `<SceneCanvas>` asks in this order and takes the first
answer:

1. **Registered layers**, topmost first. A `LayerHit` becomes an `AffordanceHit` through `layerAffordance(layerId,
   hit)`, with the hit's `kind`, else `` `layer:${layerId}` `` ([§4.5](../04-drawing/05-render-layers-and-slots.md#hit-testing-a-layer)).
2. **View markers.**
3. **The kit's chrome**: the selection chrome's affordances, then the path anchors and their controls above them,
   walked with `hitAffordanceRegions` under the canvas's chrome-caps predicate.

A kit chrome hit becomes this `AffordanceHit`. Registered-layer hits also lift the common scratch fields and carry the whole scratch as `payload`.

| Field | Value |
|---|---|
| `kind` | The region's `hitKind`, else `` `${affordanceId}:${regionId}` ``. |
| `owner` | The affordance's `id`, so a contribution's `claimed` eligibility can name it. |
| `strength` | The region's claim, defaulting to `'shared'`. |
| `targetIds`, `anchor`, `fixedPoint` | Lifted from `CommonAffordanceScratch`, where the scratch sets them. |
| `cursor` | The region's cursor at the point. |
| `payload` | The whole `initialScratch`. |

The action that picks up the drag reads the hit as `InvocationCtx.drag.affordance`. A binding consults it through
a predicate on the hit's kind:

| Predicate | Matches `kind` |
|---|---|
| `isResizeHandle` | Starting `handle:` |
| `isRotateHandle` | `'rotate-handle'` |
| `isAnchor` | `anchor:N` |
| `isControlHandle` | `controlIn:N`, `controlOut:N` |
| `isAnchorOrControl` | Either of the two above |
| `isSegment` | `'segment'` |

Editing's `resize` and `rotate` presets bind a drag on `isResizeHandle` and `isRotateHandle` as ambient bindings,
live under any tool that does not claim the drag itself ([§5.14](14-presets.md)). A tool that lists chrome ids in
`ToolDef.hides` turns those pieces off, for paint and hit-test, while it is active.

## Shipped affordances

| Affordance | Package | `id` | Regions and `hitKind` |
|---|---|---|---|
| `createCornerResizeAffordance(opts?)` | editing | `'selection.resize-handles'` | A point at each corner, `handle:top-left` and the rest, and at each edge midpoint, `handle:top` and the rest. |
| `createRotationAffordance(opts?)` | editing | `'selection.rotation-handle'` | The rotate ring, an annulus, and with `handle` the badge, a point; both `'rotate-handle'`. |
| `createPathAnchorAffordances(getAnchorState, opts?)` | core | `PATH_ANCHOR_CHROME_ID` (`'path-edit.anchors'`) | Segments, extension parts, anchors (`anchor:N`), and controls (`controlIn:N`, `controlOut:N`), as four affordances. |

### Resize handles

The target is the one selected node, or `MULTI_RESIZE_TARGET_ID` on the union box while `multiActive`; with
neither, no regions. Every handle is `turned`; a corner carries `cornerOf` and an edge midpoint `edgeOf`. The
scratch is a `CornerResizeScratch`: `anchor` (the opposite corner or edge, which stays fixed), `targetId`, and
`fixedPoint` in world coordinates with the target's frame applied, because the resize action has no access to the
frame. The cursor is the `resize` glyph turned along the axis the handle drags as it lands on screen, falling back
to `ew-resize`, `ns-resize`, `nwse-resize`, or `nesw-resize`.

| `CornerResizeAffordanceOptions` | Default | Meaning |
|---|---|---|
| `handleHitRadius` | `HANDLE_BASE_PX` (8) | Hit radius, screen pixels. |
| `handleSize` | `HANDLE_BASE_PX` (8) | Painted square, screen pixels. |
| `fill` | `CHROME_COLORS.handle` | Fill color string. |
| `stroke` | `CHROME_COLORS.handleEdge` | Outline color string, width 1. |
| `edges` | `true` | Handles at the edge midpoints too. |

### The rotation handle

The ring is the smallest ellipse around the target box (semi-axes `√2` times the half-width and half-height),
less the box, widened to `bandPx` by `minBandPx`; it turns with the target. The target is the one selected node,
or the union box while `multiActive`, and only where `targetCanRotate(state, id)` holds: for the multi id, every
member must be able to rotate. The scratch is a `RotationScratch`: `targetId`, and `fixedPoint`, the box center in
world coordinates.

| `RotationAffordanceOptions` | Default | Meaning |
|---|---|---|
| `bandPx` | `24` | Minimum band thickness outside the box, screen pixels. |
| `paint` | a fill of `CHROME_COLORS.rotateBand`, `insetPx: 10` | A `CommandStroke`, or `{ fill?, stroke?, insetPx? }`; `null` or `false` paints nothing. |
| `cursor` | the `rotate` glyph turned from the pivot toward the pointer, falling back to `'grab'` | Hover cursor. |
| `handle` | none | `{ distancePx, hitRadiusPx }`: a badge region off the top edge's midpoint, placed by `standoff`. |

`rotationHandle(pose, distance?, scale?)` places the painted badge: `{ cx, cy, angle }`, `distance` pixels off the
top edge's midpoint along its outward normal on screen. `distance` defaults to `DEFAULT_ROTATION_HANDLE_DISTANCE`
(`ROTATION_HANDLE_BASE_PX`, 24); with no `scale`, a pixel is a world unit. `hitRotationHandle(handle, px, py,
radius)` is a square test about its center.

### Path anchors

`getAnchorState` is called on every pointer event and must be cheap. Its `AnchorState` gives `editingId` (the path
in anchor edit, or `null`), `getPose(id)` (the editable path; anything but a polygon path is ignored), and
optionally `getOutline(id)`, `getNode(id)`, and `extensions`. The four affordances, bottom to top:

| Layer | When it has regions |
|---|---|
| Segments | While a path is edited: one `outline` region on its outline, `hitKind: 'segment'`. |
| Extension parts | While a path is edited and an extension in `extensions` declares `parts`. Without `getNode`, it warns once and offers none. |
| Anchors | On every selected polygon path, or only the edited one while one is. |
| Controls | On the edited path only. |

So a control beats an anchor whichever is nearer, and both beat the segment under them. All four share the chrome
id `'path-edit.anchors'`, so chrome-caps shows or hides anchor editing as one piece; an extension part may name a
`chromeId` of its own. Anchor coordinates are already world, so every region has `targetId: null`. The scratch is
an `AnchorScratch`: `targetId`, `anchorIndex`, and `part` (`'anchor'`, `'controlIn'`, or `'controlOut'`).

| `PathAnchorAffordanceOptions` | Default | Meaning |
|---|---|---|
| `hitRadius` | `ANCHOR_HIT_BASE_PX` (8) | Hit radius for anchors and controls, in screen pixels. |
| `segmentHitRadius` | `SEGMENT_HIT_PX` (8) | Segment reach in screen pixels. SceneCanvas reads Segment reach from kit settings without device scaling. |
| `cursor` | `'pointer'` | Hover cursor over an extension's part. Anchors and controls carry none. |

## The selection chrome

`SelectionChrome` is what a canvas draws in its `selectionOverlay` slot and grabs where it is drawn. One per canvas,
given by a preset's `selectionChrome` role; with none, the slot paints nothing and a press grabs no handle.

| Member | Shape | Role |
|---|---|---|
| `overlay` | `(options: SelectionOverlayLayerOptions<TPose>) => RenderLayer<unknown>` | The slot's layer, from its resolved options. |
| `rotationBadgeOf` | `(options) => { distancePx, sizePx } | null` | Where that layer paints its rotate badge, so the badge is grabbed where drawn. |
| `affordances` | `(sizes: SelectionChromeSizes) => Affordance[]` | What a press grabs, bottom to top. |

`SelectionChromeSizes` is `{ handleHitRadius, rotateBandPx, rotationBadge, edgeHandles }`. The canvas defaults the
first two to the base pixel sizes (8 and 24) times the device profile's target scale, `rotationBadge` to `null`,
and `edgeHandles` to `true`.

`SELECTION_CHROME` is editing's: `createSelectionOverlayLayer` as the overlay, and as affordances
`createRotationAffordance` (with `paint: null`, so the ring changes the cursor and paints nothing, plus the badge
region when the overlay paints one) beneath `createCornerResizeAffordance`. The `selectionChrome` preset carries it
and includes `selection`; `outline`, `resize`, and `rotate` include it, each turning on its own chrome id.

### The overlay layers

| Factory | Layer id | Draws |
|---|---|---|
| `createSelectionOverlayLayer(opts)` | `'selection-overlay'` | Outlines, then handles and the badge. |
| `createSelectionOutlineLayer(opts)` | `'selection-outline'` | Outlines only. |
| `createSelectionHandlesLayer(opts)` | `'selection-handles'` | Handles and the badge only. |

All three run one body and paint in screen space. Each pass is gated by its chrome id: outlines by
`'selection.outline'`, handles by `'selection.resize-handles'`, the badge by `'selection.rotation-handle'`. Taking
its ids from the chrome state, a layer outlines each selected node but, while `multiActive`, puts the handles on
`MULTI_RESIZE_TARGET_ID`, whose bounds are `unionBounds`, the same box the resize affordance hits.

| `SelectionOverlayLayerOptions` | Default | Meaning |
|---|---|---|
| `getSelection` | the chrome state's | Which ids to draw. |
| `getPose` | the chrome state's bounds | The pose to draw around; null skips an id. |
| `outline` | `#f0e0a8`, width 2, `pad: 1`, `follow: 'box'`, `mask: false` | A `CommandStroke`, width in screen pixels, plus `pad`, `follow: 'box' | 'shape'`, and `mask`. |
| `shapes` | `scene` | The nodes `follow: 'shape'` traces. |
| `handles` | size 8, fill `CHROME_COLORS.handle`, outline `CHROME_COLORS.handleEdge` width 1 | `{ size?, fill?, outline? }`, or `false` for outlines only. |
| `handlesOf` | the kit's layout | `(bounds) => points` in the bounds' frame, replacing it. |
| `resizeHandles` | edges on, default hit radius | The layout the resize affordance hits by; its `hitRadiusPx` decides which edge handles are painted. |
| `rotationHandle` | off | `true`, or `{ distance? }` in screen pixels: paint the badge. |
| `getOutlineIds` | the handle pass's ids | Ids for the outline pass alone. |
| `getSuppressedIds` | none | Ids to skip in both passes. |
| `poseDescriptor`, `getChildren`, `isContainer`, `scene` | | How poses are read; a container draws around the union of its leaves; with `scene`, a stroked node's chrome sits on its stroke. |

`follow: 'shape'` traces each node's silhouette and needs `shapes` or `scene`; `mask` needs `follow: 'shape'` and
a scene answering `renderOrderNodes` and `getVersion`, or the layer throws. The badge is painted only where the
ring can be grabbed (`targetCanRotate`); `rotationBadgeOf` is null when `rotationHandle` is off or `handles` is
`false`.

`composeSelectionPose(opts)` builds the pose resolver a selection layer draws from: per id, the move preview's
pose, then the resize preview's, then `getStoredPose`. A container resolves to the union box of its leaves (each
under the same precedence), and a container with no leaves to null.

An outline-only selection overlay leaves the rotate ring active and removes resize handles and the rotate badge.
Selection suppression applies to the target the overlay would draw handles for. For a multi-selection, suppress
the synthetic union ID to remove those affordances. Suppressing a single member still leaves the union handles active.

## Chrome visibility

`ChromeId` is an open string union. The kit's ids:

| Id | Kit default rule |
|---|---|
| `'selection.outline'` | At least one selected, and the mode does not allow `'anchors.edit'`. |
| `'selection.resize-handles'` | At least one selected, not gesturing, `'selection.transform'` allowed, and the selection resizable. |
| `'selection.rotation-handle'` | At least one selected, the canvas focused, not gesturing, and `'selection.transform'` allowed. |
| `'selection.axis-handles'` | `'selection.transform'` allowed. kernel3d's axis move draws and hits its handles under it. |
| `'action.marquee'`, `'action.lasso'`, `'action.move-ghosts'` | While the action in flight is `marquee`, `lasso`, `move`. |
| `'path-edit.anchors'` | While a path is in anchor edit. |
| `'snap.guides'` | While gesturing. |
| `'action.insert-preview'`, `'action.polyline'`, `'action.brush'`, `'snap.targets'`, `'grid'` | None: shown. |

`defaultVisibilityRules` holds the table. One id gates paint and hit-test alike, so a handle cannot be visible and
ungrabbable or the reverse.

### Where a rule comes from

From lowest to highest, each layer replacing the one below for the ids it names; a key whose value is `undefined`
falls through.

1. `defaultVisibilityRules`.
2. The enabled presets' `chromeRules`, settled by refinement, then `never` for every id in `PRESET_OWNED_CHROME`
   that no enabled preset lists in `chrome`. An unselectable canvas sets `'action.marquee'` and `'action.lasso'` to
   `never` here.
3. `<SceneCanvas chromeVisibility>`.
4. Rules set at run time through the `chromeRules` dep.

An id the active tool lists in `ToolDef.hides` is hidden over all four. An id with no rule anywhere is shown.
`resolveVisibility(consumer, ruleCtx)` merges `consumer` over the defaults and returns `(id) => boolean`.
`mergeVisibilityRules(...layers)` merges rule tables, each over the last, passing over an `undefined` rule.

`chromeVisibility?: VisibilityRules` takes a `Condition` or a raw `Rule` per id; `never` turns a piece off and out
of hit-testing, and `always` forces it on. The canvas hands the resulting predicate to its layers on the draw
envelope as `getIsVisible`, which `isVisibleFrom(data)` reads.

The **`chromeRules` dep** is `ChromeRulesDep`, `{ get(id), set(id, rule) }`, sourced by `<SceneCanvas>`. `get`
answers the rule in force, or `undefined` where none is set; `set` lays a rule over the presets' and
`chromeVisibility`'s until the canvas unmounts. `VisibilityRule` is one id's value. An app keeping these as
preferences sources its own.

### Conditions

A `Condition` is a callable predicate over a `RuleCtx` carrying its `Rule` tree at `.rule`. **Chains run strictly
left to right, with no precedence:** `a.or(b).and(c)` is `(a || b) && c`. Group with the top-level `and`, `or`, and
`not`. Same-kind chains flatten, so `a.and(b).and(c)` is one `{ all: [a, b, c] }`.

| Name | Shape | True when |
|---|---|---|
| `cond(rule)` | `Rule => Condition` | The rule holds. |
| `.and`, `.or`, `.andNot`, `.orNot` | methods | `this && o`, `this || o`, `this && !o`, `this || !o`. |
| `and(...)`, `or(...)`, `not(c)` | functions | All, any, not. |
| `when(fn)` | `(ctx => boolean) => Condition` | `fn` says so. Opaque to inspection. |
| `always`, `never` | constants | Always, never. |
| `focused` | constant | The canvas surface has focus. |
| `gesturing` | constant | The newest in-flight handle has a `kind`. |
| `editingAnchors` | constant | A path is in anchor edit. |
| `resizable` | constant | Every selected node passes the resizable predicate; absent predicate, true. |
| `actionIs(kind)` | function | The active action's kind is `kind`. |
| `selectionEmpty`, `selectionIs(n)`, `selectionAtLeast(n)` | | Nothing, exactly `n`, at least `n` selected. |
| `multiActive` | constant | Multi-mode handles are active. |
| `hovering`, `hoveringSelected` | constants | The pointer is over a node; over a selected one. |
| `modifierHeld(m)` | function | Modifier `m` is held. |
| `zoomAtLeast(z)` | function | The view's scale (geometric mean if non-uniform) is at least `z`. |
| `modeIs(m)`, `modeIn(ms)`, `modeNot(m)` | functions | The active mode is, is one of, is not. |
| `capabilityIs(c)`, `capabilityIn(cs)`, `capabilityAll(cs)`, `capabilityNot(c)` | functions | The mode allows `c`, any of `cs`, all of `cs`, not `c`. |
| `coarsePointer`, `canHover` | constants | From the device profile; absent profile, false and true. |

`evaluate`, `describeRule`, `ALWAYS`, `NEVER`, `buildRuleCtx`, and `DEFAULT_ALLOWED_CAPABILITIES` come from
`@weasel-js/routing`, re-exported; the rule grammar and `RuleCtx` are documented with eligibility in
[§5.13](13-contributions.md). A canvas with no mode registry reports mode `'normal'` and
`DEFAULT_ALLOWED_CAPABILITIES`, never an empty set, which would hide every capability-gated piece.

### `gateLayer`

`gateLayer({ layer, visible })` wraps a layer so it draws, and is hit, only while `visible()` holds. It is for
layers outside the chrome-caps vocabulary; a rule chrome-caps can express belongs there
([§4.5](../04-drawing/05-render-layers-and-slots.md#gatelayer)).

### Hover tracking { .react }

```ts
function useHoverTracking(args: UseHoverTrackingArgs): HoverTracking
```

`UseHoverTrackingArgs` is `{ nodeAtClientPoint, enabled?, onChange? }`: `nodeAtClientPoint(clientX, clientY)`
answers `{ id } | null` for the topmost node, `enabled` defaults to `true`, and `onChange` hears each new hovered
id, `null` once over no node or gone. It returns `{ getHover, canvasRef }`, both stable. `canvasRef` is a callback ref: hand it the element to track, or
`null` to stop. `getHover()` picks again at the last pointer position when called, so a pointer move re-renders
nothing; the hover clears on `pointerleave`. `<SceneCanvas>` keeps one always on, feeding the `hovering` and
`hoveringSelected` conditions.

## Mode decorations

A mode decoration is a painter that belongs to a mode rather than to a tool, drawn for as long as that mode is
active ([§5.19](19-modes-and-capabilities.md)).

```ts
function createModeDecorations(opts: { registry: ReadonlyModeRegistry }): ModeDecorations
type ModeDecorationPainter = () => ModeDrawCommand[];
```

| `ModeDecorations` member | Behavior |
|---|---|
| `register(modeId, painter)` | Adds a painter for a mode, which must be in the registry or it throws. The newest registration paints. Returns a release: releasing the live one brings back the one beneath, releasing a buried one removes only it. |
| `paint()` | The active mode's newest painter's commands, or `[]`. |
| `getVersion()` | The registry's version plus the registrations and releases. |
| `subscribe(listener)` | Notified on a mode change, registration, or release; returns the unsubscribe. |

`ModeDrawCommand` is `unknown`, so modes takes no renderer dependency; core's `createModeDecorationLayer(decorations,
{ id?, label? })` is the layer that draws them, as `DrawCommand`s, id `'mode-decorations'` by default, repainting
on every notification.

## Read from

`packages/core/src/affordances/`: `types.ts`, `composeAffordanceLayer.ts`, `hitAffordanceRegions.ts`,
`pathAnchors.ts`, `annulusPaint.ts`, and `index.ts`; `packages/core/src/core/selection/chromeState.ts`;
`packages/core/src/core/device/targets.ts`; `packages/core/src/interactions/gestures/resizeHandles.ts`;
`packages/core/src/canvas/hitTargets/affordanceAt.ts` and `selectionChrome.ts`; `packages/core/src/canvas/SceneCanvas/`:
`useSceneGestureDispatcher.ts` (`useAffordanceAt`), `useSceneChrome.ts`, `features.ts` (`chromeRules`,
`presetChromeRules`), `props.ts` (`chromeVisibility`), and `presets/chrome.ts`;
`packages/core/src/canvas/deps/chromeRules.ts`; `packages/core/src/domains/chrome-caps/`: `types.ts`,
`conditions.ts`, `defaults.ts`, `resolve.ts`, `useChromeCaps.ts`, `useHoverTracking.ts`, `index.ts`, and
`README.md`; `packages/core/src/core/layers/gateLayer.ts`; `packages/core/src/domains/modes/modeLayers.ts`;
`packages/core/src/barrel/chrome.ts`, `canvas.ts`, `editingSeams.ts`, `renderer.ts`, and `viewport.ts`;
`packages/routing/src/interactions/actions/invoker.ts` (`AffordanceHit`) and
`interactions/dispatcher/routes/predicates.ts`; `packages/routing/src/tools/routeTypes.ts` (`hides`);
`packages/editing/src/chrome/`: `selectionChrome.ts`, `overlay.ts`, `handleCommands.ts`,
`rotationHandleGeometry.ts`, `selectionPose.ts`, and `affordances/` (`cornerResize.ts`, `rotationHandle.ts`,
`rotateCursor.ts`); `packages/editing/src/presets/selectionChrome.ts` and `transform.ts`;
`packages/editing/src/tools/select/selectionContributions.ts`; `packages/editing/src/index.ts`;
`packages/modes/src/decorations.ts`, `registry.ts`, `index.ts`, and `package.json` (2026-12-12).

Not yet covered here, and still to be read from the source: the outline tracing and masking behind `follow:
'shape'` and `mask` (`shapeOutline.ts`, `shapeOutlinePass.ts`, `shapeHighlight.ts`, `outlineMask.ts`,
`edgeCarry.ts`); `useChromeCaps` and `surfaceRuleCtx`, which build the rule context per view; the
`selectionOverlay` slot's own config (`SelectionOverlaySlotConfig`); and the path-edit overlay that draws the
anchors the anchor affordances hit.

Declare `strength: 'exclusive'` when supplying `claimedKinds` on a region or a layer hit.
