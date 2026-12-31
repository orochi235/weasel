---
packages: [editing, core, ui, ui-canvas]
---

# 6.4 Style

**Style** is how input changes what the selected nodes are painted with: their fill, their stroke, the opacity of
each, a stroke's width, and a path's per-anchor colors. Beside those edits sit the **active paints**, the fill and
stroke the next shape takes, the eyedropper, which samples a color, the opacity scrub, which fades a selection
with the wheel, and the controls that edit a whole paint.

`@weasel-js/editing`'s root carries the paint actions (`setFillAction`, `setStrokeAction`, `setFillOpacityAction`,
`setStrokeOpacityAction`, `setStrokeWidthAction`, `setVertexColorAction`), the active paints
(`createActivePaints`, `ActivePaintsProvider`, `useActivePaints`, `DEFAULT_ACTIVE_PAINTS`), the color actions
(`COLOR_ACTIONS` and its members, `createActivePaintsContribution`), `paintSelectionThrough` and
`usePaintSelection`, and the tools `useEyedropperTool` and `useOpacityScrubTool`.
`@weasel-js/editing/presets` carries the `style` preset. React is a required peer of editing (`>=18`); the
actions and `createActivePaints` do not call it, and the provider, the `use…` hooks, and both tools do.

The paint controls come from `@weasel-js/ui`, at its root or one component at a time under
`@weasel-js/ui/components/<Name>` (`PaintInput`, `PaintField`, `GradientEditor`, `MeshEditor`, `PatternPicker`,
`FillStrokeSwatch`). `SceneGradientHandles`, which puts a node's gradient handles on the canvas, comes from
`@weasel-js/ui-canvas` or `@weasel-js/ui-canvas/components/SceneGradientHandles`; ui-canvas takes core, editing,
guides, React, and React DOM as peers. Every component here is React. From core come the `colorAt` dep's type,
`ColorAtDep`, `<SceneCanvas sampleLayers>`, and `paintInheritors`.

Paint and stroke as values (kinds, `'inherit'`, `paintWithColor`, `paintWithAlpha`, per-vertex widths) are
[§2.2](../02-foundations/02-paint-and-stroke.md); the painters that draw them, [§4.6](../04-drawing/06-painters.md);
images, shaders, and effects on nodes, [§4.9](../04-drawing/09-images-shaders-and-effects-on-nodes.md). Ops
and batches are [§3.12](../03-the-scene/12-changing-a-scene.md); tools, [§5.12](../05-input/12-tools.md);
presets, [§5.14](../05-input/14-presets.md); `useOngoingAction`, which drives an action from a control,
[§5.7](../05-input/07-ongoing-actions.md#driving-one-from-a-control). The shape tools' `fill` and `stroke`
options are [§6.6](06-making-shapes.md), brushes and tool options shared between tools
[§6.15](15-brushes-and-tool-options.md), and the last operation panel
[§6.16](16-the-last-operation.md). The UI kit in full is
[§11.1](../11-app-chrome/01-the-ui-kit.md), and components bound to a scene
[§11.7](../11-app-chrome/07-components-bound-to-a-scene.md). Arranging is [§6.3](03-arranging.md).

## The `style` preset

`stylePreset` (`style` under `@weasel-js/editing/presets`) installs the six paint actions and includes
`selection`. `edit` includes it, and `draw` includes `edit`. `KIT_STANDARD_ACTIONS`, which `useStandardActions`
registers by default, carries the six too.
`ENGINE_STANDARD_ACTIONS`, a host of another dimension's set, does not. None of the six has a default binding:
a control drives them through `useOngoingAction`, or a menu or palette runs them.

The color actions, the eyedropper, and the opacity scrub are in no preset. The color actions arrive through
`createActivePaintsContribution` ([below](#the-color-actions)), and the two tools are hooks a canvas mounts.

## Fill and stroke actions

Each is an ongoing action ([§5.7](../05-input/07-ongoing-actions.md)) built on one shared body, so all six behave
alike apart from the field they own and how they read their params.

| Action (`id`) | Export | Label | Writes | Params |
|---|---|---|---|---|
| `setFill` | `setFillAction` | `Set fill` | `data.fill` | `PaintParams` |
| `setStroke` | `setStrokeAction` | `Set stroke` | `data.stroke` | `PaintParams` |
| `setFillOpacity` | `setFillOpacityAction` | `Set fill opacity` | `data.fill` | `OpacityParams` |
| `setStrokeOpacity` | `setStrokeOpacityAction` | `Set stroke opacity` | `data.stroke` | `OpacityParams` |
| `setStrokeWidth` | `setStrokeWidthAction` | `Set stroke width` | `data.stroke` | `{ width?, vertexWidths? }` |
| `setVertexColor` | `setVertexColorAction` | `Set vertex color` | `data.vertexColors` | `{ index?, rgba? }` |

Every one is `eligible` under the capability `fill.apply` (the default mode allows it,
[§5.19](../05-input/19-modes-and-capabilities.md)), `requires` `operands`, `scene`, and `applyOps`, and belongs
to no action group. The param types are core's (`PaintParams`, `OpacityParams`) and are declared on
`ActionParamSchema`, so `begin` and `useOngoingAction` type them by id.

### What they edit

- **Targets.** The params' `ids`, when given, less any page structure and any id the scene does not hold; else
  the selection's content. An invocation's `ids` wins over the binding's.
- **`enabled`.** With no `ids`, fewer than one content node answers `SelectionRequired`. No target left answers
  `NotApplicable`, and a locked target answers `Locked`. `setVertexColor` also answers `NotApplicable` while no
  target holds vertex colors.
- **`start` refuses** (returns an empty handle) with no `operands` or `scene` dep, no targets, or a locked one.

### The gesture

- **Params are read in layers.** The binding's params give the starting state; the invocation's are read over
  it as a move tick's would be; each `onMove` reads its tick's params over the state so far. A tick carrying
  nothing the action reads leaves the preview as it stands.
- **The preview touches no scene data.** `previewIds` and `previewData` answer each target's merged value over the
  data it holds when asked, so an edit made to another field meanwhile shows. A
  node that would end up equal to what it holds is left out of both. Descendants that inherit the fill or stroke
  being changed (`paintInheritors`) are listed in `previewIds` too, so they redraw with it.
- **Commit re-reads the scene.** At `onEnd('commit')` each target's data is read again and the gesture's state
  merged into it, so an edit made during the gesture survives, both to other fields and to the parts of this
  paint the gesture leaves alone. One `ops.setData` per changed node goes into one batch through `commitOps`,
  labeled with the action's label: one undo entry. Cancel discards the preview and writes nothing.
- **A target can change under the gesture.** One that is removed, or replaced by another node under its id, drops out
  of the preview and the commit. While one that remains is locked, the run previews and writes nothing.
- **An `'inherit'` fill or stroke is edited as the paint it inherits.** The merge starts from the
  record its source stores, so a color pick replaces it with a concrete paint, and a source's stroke with no paint
  still gives its width and dash. A node whose result would equal what it inherits, or whose source is a target too,
  is left alone and goes on inheriting.

### `setFill` and `setStroke`

`PaintParams` is `{ color?: string; paint?: Paint | null; ids?: readonly string[] }`. A value of the wrong type
is ignored as if absent.

| Param | Effect |
|---|---|
| `color` | A 6- or 8-digit hex. A 6-digit color keeps the alpha of the paint already there (`paintWithColor`); an 8-digit one states its own. |
| `paint` | A whole `Paint`, written verbatim; wins over `color` in the same params. `null` is None. |
| neither | The starting color is `DEFAULT_FILL_COLOR` (`'#ffffffff'`) or `DEFAULT_STROKE_COLOR` (`'#000000ff'`). |

- **A later color supersedes an earlier paint.** A tick carrying only `color` after one carrying a gradient
  writes the color: a picker drag after a gradient pick is not a no-op.
- **Only the paint changes.** `setFill` keeps the rest of the `Fill` record; `setStroke` keeps width, cap,
  join, dash, and align.
- **None** removes the record's `paint` and keeps the rest, so the next paint lands on the same stroke. A node
  with no fill or stroke stays `null`.
- **A node with no stroke** (or one with neither paint nor width) gets a hairline: `width: 1`.

### The opacity actions

`OpacityParams` is `{ alpha01?: number }`, 0 to 1, ignored unless a finite number; the starting state is `1`.
The value becomes the paint's `opacity` through `paintWithAlpha`, and the color, stops, or pattern are left
alone: `opacity` is the one alpha slot every kind has.

- **No fill yet** takes a solid `DEFAULT_FILL_COLOR` at that opacity; **no stroke yet** a hairline in
  `DEFAULT_STROKE_COLOR`.
- **None stays None**: `null`, or a record with no `paint`, is written back unchanged.

### `setStrokeWidth`

| Param | Accepted | Effect |
|---|---|---|
| `width` | a finite number, `0` or more | The stroke's `width`. |
| `vertexWidths` | an array whose every entry is such a width or `{ left, right }` of such widths; or `null` | The per-anchor widths ([§2.2](../02-foundations/02-paint-and-stroke.md#per-vertex-widths-and-the-nib)). `null` removes them. |

Each param counts only when given and valid; a tick with neither moves nothing. Paint, cap, join, and dash are
kept. A node with no stroke gets `solidStroke(DEFAULT_STROKE_COLOR)` with the width; a stroke set to `null`
takes the width and stays unpainted.

### `setVertexColor`

`index` names an anchor (default `0`), and `rgba` its color as four finite numbers, each clamped to 0..1; any
other `rgba` is ignored. It writes those four into `data.vertexColors`, one RGBA run per anchor of the path, at
`index * 4`. A node with no vertex colors, a non-integer or negative `index`, or one past the node's anchors is
left as it is.

## Active paints

The **active paints** are the fill and stroke a new shape takes, and a **focus** naming which of the two a color
pick, the None toggle, or an alpha slider edits. The paints are not stored here: they are the shared `fill` and
`stroke` tool options in a `ToolOptionValues` ([§6.15](15-brushes-and-tool-options.md)), so a
swatch pick is what every shape tool draws with next. Only the focus is held beside them.

An `ActivePaint` is `Paint | null`, `null` being None. Every paint written is first put in the tool options'
spelling by `toolOptionPaint`: a solid becomes six hex digits with any alpha moved to `opacity`, so `#000` and
`#000000ff` are one value.

### `createActivePaints(options?)`

| `CreateActivePaintsOptions` field | Default | Meaning |
|---|---|---|
| `values` | a store of its own | The `ToolOptionValues` holding the shared `fill` and `stroke`. |
| `initial` | `defaults` | What a slot `values` holds nothing for starts at. It is written into `values`, so the first shape draws with what the swatch shows. |
| `defaults` | `DEFAULT_ACTIVE_PAINTS` | What `reset` sets, and what the None toggle restores where it took no paint. |
| `focus` | `'fill'` | The slot focused at start. |

`DEFAULT_ACTIVE_PAINTS` is a white solid fill and a black solid stroke, frozen.

| `ActivePaints` member | Does |
|---|---|
| `get()` | `ActivePaintsState`: `fill`, `stroke`, `focused`, and `focusedAlpha` (the focused paint's alpha, `1` for None). The same object until one of them changes. |
| `subscribe(listener)` | Hears paint and focus changes. A write of both paints is heard once. Returns the unsubscribe. |
| `setFill(paint)`, `setStroke(paint)`, `setFocused(paint)` | Sets that slot's paint. |
| `setFocus(slot)` | Moves focus. |
| `setFillColor(color)`, `setStrokeColor(color)`, `setFocusedColor(color)` | Recolors the slot: a 6-digit color keeps the paint's alpha, an 8-digit one states its own. Returns the paint set. |
| `setFocusedAlpha(alpha01)` | Sets the focused paint's alpha. None stays None. |
| `swap()` | Exchanges fill and stroke; returns the new pair. |
| `swapFocus()` | Focuses the other slot. |
| `toggleNone(slot, restore?)` | A painted slot becomes None and its paint is remembered, until anything else writes the slot. A None slot becomes `restore`, else the remembered paint, else its default. Returns the paint set. |
| `toggleFocusedNone(restore?)` | `toggleNone` on the focused slot; returns `{ slot, paint }`. |
| `reset(to?)` | Sets each slot `to` names, and each it omits to its default. Returns the pair. |
| `seed()` | Writes the starting paints into each slot `values` holds none of. `createActivePaints` does it when made unless `seed: false`. |

### In React { .react }

`<ActivePaintsProvider>` shares one `ActivePaints` with everything below it. Its props are `paints` (use this
one; default, one built from the rest), `values`, `initialFill`, `initialStroke`, `initialFocus`, `defaults`, and
`children`; the rest map to `createActivePaints`' options. Only a new `paints` or `values` builds a new store.
The three `initial…` props are read once, on mount; `defaults` is read each time a reset or the none toggle uses
it. The provider writes its starting paints into `values` once it commits (`seed: false`, then `seed()` in a layout
effect), so a render React throws away writes nothing.

`useActivePaints()` answers `ActivePaintsValue`, the store's methods spread with its current state, and
re-renders on every change. It throws outside a provider.

### Painting the selection

The active paints change what comes next; painting the selection is a separate step, so an app decides whether a
swatch pick does both.

- `paintSelectionThrough(actions, next)` runs `setFill` with `{ paint: next.fill ?? null }` when `next` has a
  `fill` key, and `setStroke` likewise, each opened and committed at once through the registry's `begin`. A `null`
  registry does nothing.
- `usePaintSelection(scene)` returns a `PaintSelection`, `(next, label) => void`, that runs
  `paintSelectionThrough` against the `<ActionsProvider>` in scope inside `scene.batch(label, …)`, so a fill and
  a stroke land as one undo entry named `label`.

### The color actions

Each reads the `activePaints` dep and, except the two focus actions, paints the selection with what it set
through the `paintSelection` dep, as a swatch button does. Both deps are declared on `DepSchema`. All are
immediate, and every default binding is a `key` spec with `phase: BETWEEN_GESTURES`.

| Action (`id`) | Export | Key | Does | Selection label |
|---|---|---|---|---|
| `color.reset` | `colorResetAction` | D | `reset`, to `params.fill` and `params.stroke` where given | `Reset colors` |
| `color.swap` | `colorSwapAction` | X | `swap` | `Swap fill and stroke` |
| `color.swapFocus` | `colorSwapFocusAction` | Shift+X | `swapFocus`; paints nothing | |
| `color.toggleNone` | `colorToggleNoneAction` | `/` | `toggleNone` on `params.slot` (`'fill'`, `'stroke'`, or `'focused'`, the default) | `Set fill` or `Set stroke` |
| `color.focus` | `colorFocusAction` | none | `setFocus(params.slot)`, default `'fill'`; paints nothing | |

`COLOR_ACTIONS` lists all five. Their params as forms, for the last operation panel, are `COLOR_RESET_PARAMS`,
`COLOR_TOGGLE_NONE_PARAMS`, and `COLOR_FOCUS_PARAMS`, with the types `ColorResetParams`,
`ColorToggleNoneParams`, and `ColorFocusParams`. `createActivePaintsContribution(read, paint)` packs the five
actions with the two deps as one contribution with id `'color'`, always eligible, for `<SceneCanvas ambient>`:
`read` returns the live `ActivePaints`, and `paint` the `PaintSelection`.

## The eyedropper { .react }

`useEyedropperTool(opts)` returns a tool (`id` `'eyedropper'`, capability `color.sample`) that samples a color on
a click and hands it to `onPick`. It never writes to the scene: where the color goes is the caller's.

| `UseEyedropperToolOptions` field | Default | Meaning |
|---|---|---|
| `onPick(color)` | required | Receives the sample. `null` only when `colorOf` answers `null` for a hit node; a click on nothing reports nothing. |
| `colorOf(id)` | none | Sample a node's declared color instead of pixels: the topmost node under the press, from the `nodeAtPoint` dep, mapped to its color or `null`. |
| `keybinding` | `{ key: 'I' }` | The key that makes it the active tool. `null` gives it none. |
| `hotkey` | none | A modifier that engages it while held (`'alt'`). None by default, since a held Alt would shadow every other tool's Alt-click. |

- **One binding**: a `click` on any target, chrome included (`THROUGH_CHROME`), to its own action
  `eyedropper.pick`, eligible under `color.sample` too, which `requires` `nodeAtPoint`, `colorAt`, and `view`. No
  drag is bound.
- **It samples at the press**, not the release, so a few pixels of drift cannot land on another node.
- **Without `colorOf`, it reads pixels** through the `colorAt` dep at the press's screen point: the `view` dep
  maps the world press there, or, where no view is sourced (a 3D host), the press is taken as a screen point
  already.
- **A late answer is dropped** when another press came since or the tool unmounted. A dep that answers a promise
  from another realm (a same-origin iframe's) is still awaited.
- **No dep, no sample.** A consumer that never registered `nodeAtPoint` or `colorAt` gets nothing.

### The `colorAt` dep

`ColorAtDep` is `(point: { x, y }) => string | null | Promise<string | null>`: the color a viewer sees at a screen
point, in CSS pixels from the top-left of the element input lands on, as `#rrggbb`, or `null` where nothing is
drawn. A screen point rather than a world one, so a 3D host answers it from its own camera.

`<SceneCanvas>` sources one. It draws the sampled layers again, offscreen, into the device pixels around the point
at the canvas's view and pixel ratio, and reads the middle pixel; chrome, overlays, and ambient contributions never
reach the answer. Its `sampleLayers` prop names those layers, bottom first; the default is the scene's own layers
as the canvas shows them (after layer visibility and order), annotation layers left out. A `colorAt` dep of your
own replaces the whole answer.

## The opacity scrub { .react }

`useOpacityScrubTool({ scene, selection, hotkey? })` returns `OpacityScrub`: `tool`, and `percent`, the opacity a
hold is scrubbing to as a whole percent, or `null` while none is. Holding the hotkey (default `'o'`) engages the
tool, a spring-loaded one; turning the wheel then scales the fill and stroke opacity of the selection and
everything inside it. `selection` is a ref (`{ current: ReadonlyArray<string> }`), read as the hold engages.

| Binding id | Spec | Action | `step` |
|---|---|---|---|
| `opacityScrub.wheel.coarse` | `wheel` | `OPACITY_SCRUB_NUDGE` (`'opacityScrub.nudge'`) | `OPACITY_SCRUB_STEPS.coarse`, `0.05` |
| `opacityScrub.wheel.fine` | `wheel` with Shift | the same | `OPACITY_SCRUB_STEPS.fine`, `0.01` |

- **One ratio for every node.** Engaging snapshots each painted node under the selection, groups' contents
  included, and takes the brightest alpha among them as the base. Each tick scales every fill and stroke
  opacity by `target / base`, so the brightest lands on the readout and the rest keep their proportions. With a
  base of `0` each paint takes the target itself. Results are clamped to 0..1.
- **Direction and travel.** A positive `deltaY` lowers the opacity. Steps are counted by `createWheelSteps`
  ([§5.12](../05-input/12-tools.md#step-actions)), so a trackpad's stream of small turns steps once per
  `WHEEL_STEP_PX` of travel. `deltaX` stands in when `deltaY` is `0`, since a held Shift turns some browsers'
  wheel horizontal.
- **Left out:** locked and hidden nodes, and nodes whose fill and stroke paint nothing (a stroke carrying only
  markers paints nothing). A fill or stroke with no paint passes through unchanged. The nodes a hold takes in are
  fixed as it engages: one added mid-hold is never scrubbed, and one locked, hidden or removed mid-hold leaves
  the scrub and the base at once, the rest keeping their scale.
- **Inherited paint.** A node whose fill or stroke is `'inherit'` is scrubbed at the paint it draws with: the
  scaled paint is set on the node itself, never on the container it inherits from, which unselected siblings may
  share. Undo puts the `'inherit'` back.
- **One undo entry per run.** Ticks are written live as `ops.setData` in `scene.batch` under the label
  `'Adjust opacity'` with one coalesce key per hold, so a run of turns coalesces. An edit to a node's paint made
  in between ends the run and stays: the next tick starts again from the paints as they now are. A turn past 0 or
  1 changes nothing and writes nothing. Coalesce keys are unique across hook instances, so a canvas remounted over
  the same history keeps two holds apart.
- **Nothing paintable, nothing taken.** With nothing to scrub no session opens, the nudge answers
  `SelectionRequired`, and the wheel falls through to the viewport. A hold ends, its `percent` back to `null`,
  the moment the host replaces its scene or nothing it holds paints any more, and the wheel falls through
  again.

## Paint editors

Every editor follows the kit's edit protocol: `onInput` on every tick of a gesture, `onChange` once at its end,
and `onCancel` when Escape or a lost pointer abandons it. None of them writes to a scene; the bound one,
`SceneGradientHandles`, writes through `setFill` and `setStroke`. The panel editors leave a gradient's geometry
out on purpose: on a canvas it is dragged on the artwork.

| Component | Package | Edits | Props that bind it |
|---|---|---|---|
| `PaintInput` | ui | A whole `Paint` or None: a kind bar over the body that kind's registry entry supplies. Kinds sharing a family are one segment. | `value` (`Paint`, `'inherit'`, `null`, or `undefined`), `onChange`, `onInput?`, `onCancel?`, `inherit?` (a `PaintInherit`: `paint`, `onInherit`), `mixed?`, `unset?`, `kinds?` (default every registered kind), `allowNone?` (default `true`), `alpha?` (default `true`: offers an opacity control), `subject?` |
| `PaintField` | ui | The same paint in a narrow slot: a swatch naming the kind it holds, opening `PaintInput` in a popover. | `PaintInput`'s; plus `portalContainer` and the hold props |
| `PaintEditorPopover` | ui | `PaintInput` in a popover; what `PaintField` and each `FillStrokeSwatch` chip open. | `PaintInput`'s, less `className`; plus `triggerRef?`, `open?`, `onOpenChange?` |
| `GradientEditor` | ui | A gradient's kind and colors: stops on a track, one selected and edited in a row beneath, or a kind's own `Editor` such as the mesh's. | `value`, `onChange`, `onInput?`, `onCancel?`, `kindSwitch?` (`true`), `spaceSwitch?` (`true`, writes `interpolate`), `svg?` (`false`), `selectedStop?`, `onSelectionChange?` |
| `GradientHandles` | ui | A linear, radial, or conic gradient's geometry as an SVG overlay: endpoints, center and radius, or center and an angle arm. | `value` (a `GradientPaint` in a resolved, isotropic frame), `toScreen`, `toLocal`, `width`, `height`, `onChange`, `onInput?`, `onCancel?` |
| `MeshEditor` | ui | A mesh gradient's corner colors and blend space. | `value` (`MeshGradientPaint`), `onChange`, `onInput?`, `onCancel?`, `spaceSwitch?` (`true`) |
| `MeshHandles` | ui | A mesh's geometry as an SVG overlay: corners, edge controls, and a tensor patch's interior points. | `value`, `toScreen`, `toLocal`, `width`, `height`, `onChange`, `onInput?`, `onCancel?` |
| `PatternPicker` | ui | A pattern: a grid of tile swatches, a size switch, a rotation field, and an image upload. | `value` (`PatternPaint`), `color` (what new tiles are seeded with), `onChange`, `readImage?`, `kinds?` |
| `FillStrokeSwatch` | ui | The active fill and stroke as one overlapping pair, each chip opening the whole paint editor. | `fill`, `stroke`, `target`, `subject?`, `onTargetChange`, `onChange(slot, paint)`, `onInput?(slot, paint)`, `onToggleNone?`, `onSwap?`, `onReset?`, `shortcuts?` |
| `SceneGradientHandles` | ui-canvas | One node's fill or stroke gradient or mesh, on the canvas. | `scene`, `containerRef`, `nodeId`, `slot`, `view?` |

Rules that bite:

- **`onChange` may answer.** `PaintInput`, `PaintField`, and `FillStrokeSwatch` let `onChange` return the paint
  actually applied when it differs; a solid's recent color then records that paint's color.
- **`subject` scopes the kind memory.** `PaintInput` brings back the paint last seen for a kind when you switch
  back to it (linear, solid, linear returns the stops); the memory is dropped when `subject` changes, so one node
  is never offered another's paints.
- **Handles want an isotropic frame.** `GradientHandles` and `MeshHandles` take the paint in a frame where a
  right angle is a right angle; a `units: 'bounds'` paint is resolved first with `paintToLocalUnits(fill, box)` and
  each edit converted back with `paintToBoundsUnits(next, box)`. Both overlays ignore pointer events except on
  their handles, so they sit over live canvas content without taking tool input.
- **`GradientEditor` addresses stops by index** into `value.stops`, which it never reorders, so a dragged stop can
  cross a neighbor. Omit `selectedStop` and it keeps its own selection across new values, an undo included; pass a
  `key` per document when one editor serves several.
- **A stop added to a gradient can change the rest of it.** `hue` belongs to the whole gradient, so under
  `hue: 'longer'` each half of the span a stop is added in goes the longer way around between its own two colors.
  An `ease` leads into one stop, so in an eased span it starts over at the new stop, and the way into that stop has
  none.
- **`svg` narrows the offer** to linear and radial gradients blended in sRGB, what every SVG renderer honors; a
  value already outside that set keeps its own kind and space on offer.
- **`PatternPicker` has no `onInput`**: a tile pick, an upload, a size change, and a rotation are each one
  commit. A new tile keeps the old paint's `units`, `origin`, `transform`, and `opacity`; rotation rewrites only the
  rotation part of `transform`. `seedPattern(tile, from, size = 8)` and `seedImagePattern(image, longest = 128)`
  build the paints its swatches write; `readImageFile(file)` is the default `readImage`, which embeds the file as a
  `data:` URI and re-encodes a raster longer than `MAX_STORED_IMAGE_SIDE` (`1024`) pixels; an SVG is kept as it is.
- **`FillStrokeSwatch` holds no state.** The paints and the target are props; `onToggleNone`, `onSwap`, and
  `onReset` each add their button only when given, and `shortcuts` only labels tooltips. Wire it to
  `useActivePaints` and, to paint the selection too, `usePaintSelection` or `useOngoingAction`.

### `SceneGradientHandles` { .react }

`SceneGradientHandles` reads `nodeId`'s `fill` or `stroke` (as `slot` says), resolved, and renders
`GradientHandles` for a linear, radial, or conic gradient and `MeshHandles` for a mesh, or nothing. It needs a
`RectPose` scene; `PaintedNodeData` is the data shape it reads (`fill?`, `stroke?`).

- **It writes through the action**, `setFill` or `setStroke`, by `useActionEdit`, with `ids: [nodeId]`, so it
  edits that node whatever the selection holds. A drag is one undo entry.
- **A drag keeps the paint's units.** A `units: 'bounds'` paint is resolved onto the node's box and every edit
  converted back to fractions of it; `'local'` paint is placed in the box's frame and turns with the node;
  `'world'` paint goes through the view alone; `'screen'` paint, as one with no `units` is, sits in the surface's
  own pixels. Each edit is sent in the units the paint had.
- **A new scene or actions registry is a new target**, even under the same node id: a held drag is canceled.
- **An inherited paint shows no handles**: it is the container's, and is edited there.
- **A mesh whose kind has not loaded shows nothing**, rather than handles in fractions of the box. The component
  imports `@weasel-js/paint-kinds/mesh`, which registers it.
- **Cancel and unmount.** A canceled drag cancels the action, and so does unmounting while a handle is held.
- **`containerRef` must be the canvas's own box**, or the handles land away from the paint. `view` may be a
  thunk, re-read on every projection (`useNodeOverlayFrame`).

## Read from

`packages/editing/src/actions/edit/` (`createPaintAction.ts`, `setFill.ts`, `setStroke.ts`, `setFillOpacity.ts`,
`setStrokeOpacity.ts`, `setStrokeWidth.ts`, `setVertexColor.ts`, `colorPaintState.ts`, `paintInheritance.ts`);
`packages/editing/src/activePaints/` (`activePaints.ts`, `actions.ts`, `paintSelection.ts`,
`ActivePaintsProvider.tsx`, `index.ts`); `packages/editing/src/tools/eyedropper/useEyedropperTool.ts`;
`packages/editing/src/tools/opacityScrub/` (`useOpacityScrubTool.ts`, `scrubPaints.ts`, `scrubbedPaints.ts`);
`packages/editing/src/tools/shared/styleOptions.ts` (`toolOptionPaint`); `packages/editing/src/presets/edit.ts`,
`presets/composites.ts`, `presets.ts`, `namedPresets.ts`, `engineStandardActions.ts`, and `index.ts`;
`packages/editing/package.json`; `packages/core/src/interactions/actions/params/actionParamSchema.ts`,
`regionSelectDeps.ts`, `defaultCommitAdapter.ts`, and `defaults/requiresOperands.ts`;
`packages/core/src/canvas/deps/colorAt.ts`; `packages/core/src/canvas/SceneCanvas/SceneCanvas/useSceneColorAt.ts` and
`sampleProps.ts`; `packages/core/src/core/scene/nodeFields/inheritedPaint.ts`; `packages/modes/src/presets/default.ts`;
`packages/paint/src/paintDefaults.ts`; `packages/ui/src/components/PaintInput/` (`PaintInput.tsx`,
`paintKindEditor.tsx`); `packages/ui/src/components/GradientEditor/` (`GradientEditor.tsx`, `GradientHandles.tsx`,
`handleOverlay.tsx`); `packages/ui/src/components/MeshEditor/` (`MeshEditor.tsx`, `MeshHandles.tsx`);
`packages/ui/src/components/PatternPicker/` (`PatternPicker.tsx`, `readImageFile.ts`);
`packages/ui/src/components/PaintField/` (`PaintField.tsx`, `PaintEditorPopover.tsx`);
`packages/ui/src/components/FillStrokeSwatch/FillStrokeSwatch.tsx`; `packages/ui/package.json`;
`packages/ui-canvas/src/components/SceneGradientHandles/SceneGradientHandles.tsx`; `packages/ui-canvas/package.json`
(2026-12-12).

Not yet covered here, and still to be read from the source: `GradientStops`, `StopEditor`, and the stop track
inside `GradientEditor`; how `PaintInput` seeds a new kind from the current color (each kind entry's `colorOf`
and `withPaintKind`); the shape tools' style options (`shapeToolOptions`, `styleOptionLeaves`,
`DEFAULT_SHAPE_PAINT`); and the hold props (`HoldProps`) every editor takes.
