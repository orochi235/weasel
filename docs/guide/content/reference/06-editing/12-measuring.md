---
packages: [measure, core, editing]
---

# 6.12 Measuring

A **measurement** is a line between two world points, read as a distance, an offset, and an angle. In weasel it is a
scene node on an **annotation layer**: it draws on the canvas, saves with the scene, and undoes with it, while export
and content picking pass it by. `@weasel-js/measure` ships the node's shape and readers, a contribution that paints
measurements and lets any tool pick and edit them, the measure tool that draws new ones, the commands that move or
rotate the selection by one, and a readout chip.

| Import | Carries | React |
|---|---|---|
| `@weasel-js/measure` | The measurement (`measureBetween`, `measurementOf`, `measureEndsOf`, `measureMagnification`, `measurePose`, `measureNode`, and their types); the state around it (`createMeasurements`, `measureIds`, `currentMeasureId`, `Measurements`, `MeasureCell`); hit testing and snapping (`measureHitAt`, `measureEndSource`); the canvas half (`createMeasurementsContribution`, `MEASURE_ACTION_IDS`, `MEASURE_LAYER_ID`, `MEASURE_AFFORDANCE_KIND`, `MEASURE_PAINTER`); the tool (`useMeasureTool`, `useMeasureTools`, `MEASURE_TOOLS`); and `<MeasureReadout>`. | A required peer (`>=18`, with `react-dom`), beside `@weasel-js/core` and `@weasel-js/geom`. `useMeasureTool`, `useMeasureTools`, and `<MeasureReadout>` need it; nothing else does. |
| `@weasel-js/measure/style.css` | The readout's stylesheet. Load it with `@weasel-js/ui/style.css`, whose components the readout draws with. | |

The package has one import path, its root. Its tier is `plugin`.

Nodes are [§3.2](../03-the-scene/02-nodes.md); annotation layers,
[§3.4](../03-the-scene/04-scene-layers.md#annotation-layers); unit scopes and `drawnAt`,
[§3.8](../03-the-scene/08-what-a-container-does-for-its-children.md#units); ops,
[§3.12](../03-the-scene/12-changing-a-scene.md); history, [§3.13](../03-the-scene/13-history-on-a-scene.md);
saving, [§3.19](../03-the-scene/19-saving-and-loading.md); painters and node shapes,
[§4.6](../04-drawing/06-painters.md). Actions are [§5.3](../05-input/03-actions.md); bindings,
[§5.5](../05-input/05-bindings.md); tools and tool sets, [§5.12](../05-input/12-tools.md); contributions and
`claimed` eligibility, [§5.13](../05-input/13-contributions.md); presets, [§5.14](../05-input/14-presets.md);
snapping, its modifier roles, and `SNAP_ANGLE_STEP`, [§5.18](../05-input/18-snapping.md). Moving and rotating in
general are [§6.2](02-transforming.md), with Transform Again; the distances shown while a box is dragged are
[§6.11](11-placement-aids.md); the last operation panel is [§6.16](16-the-last-operation.md).

## Wiring

One `Measurements` object is shared by the contribution, the tool, and the readout. The layer it names must be
declared with `annotation: true`.

| Piece | Install | Brings |
|---|---|---|
| `createMeasurementsContribution(scene, ms)` | `<SceneCanvas ambient={[…]}>` | The painter, the measurements layer, pick and drag under every tool, and the commands. |
| `useMeasureTool(options)` or `useMeasureTools(options).measure` | `<SceneCanvas tools>` | Drawing new measurements, and the tool's click and keys. |
| `measureEndSource(opts?)` | `<SceneCanvas snap={{ sources: […] }}>` | Measurement ends as snap targets. Optional. |
| `<MeasureReadout scene measurements>` | Inside a positioned element beside the canvas, under the same `<DepRegistryProvider>` and `<ActionsProvider>` | The chip and its command buttons. |

A render with no canvas, such as `renderSceneToPixels` with `annotations: true`, registers `MEASURE_PAINTER`
itself with `nodeShapesOf(scene).register(MEASURE_PAINTER)`.

## Measurements are nodes

A measurement node is a `mark` node whose `data` is a `MeasureData` and whose pose is a `RectPose`:

| `MeasureData` field | Shape | Meaning |
|---|---|---|
| `measure.start`, `measure.end` | `MeasurePoint` (`Point`) | The two ends, in world units. |
| `measure.frames` | `MeasureFrames`, optional | The unit-scope frames the ends landed in. Absent, it reads in world. |
| `label` | `string`, optional | Names the node in a layer list. |

The pose is the ends' bounding box (`measurePose`). Culling, area queries, and fitting the view read it; the
painter and every reader of the measurement read `data.measure`. Two ends at the same point are never kept: the
tool drops a zero-length drag, and an end drag that lands on the other end writes nothing.

| Function | Returns |
|---|---|
| `measureNode(id, layer, start, end, frames?)` | A `MarkNode<MeasureData, TLayer, RectPose>` with `parent: null`, ready to insert or to list in a scene's `initial` nodes. Copies the points. |
| `measurePose(start, end)` | `RectPose`: `rectBetween` of the two points. |
| `measureEndsOf(node)` | `MeasureData['measure']`, or `null` when `node` (or `undefined`) has no `data.measure` with both ends. |
| `measurementOf(node)` | `Measurement`, or `null` when it is not a measurement. |
| `measureBetween(start, end, frames?)` | `Measurement`, below. Copies the points and `frames`. |
| `measureMagnification(scene, frames)` | How large the frame the two ends share is drawn in world: `sceneMagnification(scene, [start, end], { inclusive: true })`. 1 without `frames` or when either frame is `null`. |

| `Measurement` field | Meaning |
|---|---|
| `start`, `end` | The ends, world units. |
| `dx`, `dy` | `end − start` on the world's axes, y growing downward. |
| `distance` | `Math.hypot(dx, dy)`. |
| `angle` | `atan2(-dy, dx)` in `(-π, π]`: counterclockwise-positive on screen, so a line rising to the right at 30° reads +30°. 0 for a zero-length measurement, and a negated zero `dy` never reads a leftward line as −π. |
| `frames` | As in `MeasureData`. |

**Signs.** The canvas's own rotations are clockwise-positive, so a rotate that follows a measured line turns by
`-angle`. Rotate by does that.

### Frames and units

`MeasureFrames` is `{ start: NodeId | null; end: NodeId | null }`: for each end, the node declaring a unit scope
whose drawn box held the point, or `null` for the top of the tree. Every drag that places or moves an end records
it through core's `createUnitFrameLookup(scene)`, built once per gesture (a `MeasureFrameAt` is what it answers).
The measurement reads in the scope chain its two frames share: ends in one frame, or in frames declaring equal
scopes, read that frame's modeled length; ends whose frames disagree read the innermost frame holding both, which
is world when only the root does. A modeled length is the world length divided by `measureMagnification`.

### The layer and the state around it

The pick, the measurement a drag is still drawing, and whether the tool is active are not the document's, so they
live beside it in `Measurements`:

| `Measurements` field | Type | Meaning |
|---|---|---|
| `layer` | `string` | The annotation layer new measurements go on. |
| `picked` | `MeasureCell<NodeId | null>` | The picked measurement. Separate from the content selection: picking one leaves the selection alone, so Move by can carry the selection by it. |
| `draft` | `MeasureCell<Measurement | null>` | The measurement a measure drag is drawing, before it is added. |
| `measuring` | `MeasureCell<boolean>` | Whether the measure tool is active. Under it, only the picked measurement's ends take a press, so a drag anywhere else starts a new measurement. |

`MeasureCell<T>` is registry's `ValueStore<T>`: `get`, `set`, and `subscribe`. `createMeasurements({ layer })`
answers one with nothing picked, no draft, and `measuring` false.

| Function | Answers |
|---|---|
| `measureIds(scene, ms)` | The measurement nodes on `ms.layer`, oldest first. Nodes there that are not measurements are skipped. |
| `currentMeasureId(scene, ms)` | The **current measurement**, which the commands act on: the picked one while it is still a measurement on `ms.layer` and not hidden, else the newest shown one, else `null`. |

A hidden measurement (`nodeGates`) is passed over by the current measurement, the hit test, the snap source,
Clear all, and the handles. A locked one is passed over by the hit test and gets no handles; Delete and Clear all
are disabled with `Locked` when they would reach one.

## Drawing

`MEASURE_PAINTER` is a node-shape entry (id `'measure:measurement'`) matching a node whose pose is absent or a
`RectPose` and whose `data.measure` reads. It draws the line and a tick across each end, in
`MEASURE_COLOR` (`#1f8fff`, whatever the theme: a measurement is document content) at 1 screen px; each tick runs 5 screen px either side of its end at any
zoom. A zero-length measurement draws its ticks upright and no line. It has no silhouette: a measurement is not
content to pick.

The **measurements layer** (`MEASURE_LAYER_ID`, `'weasel-measure'`, label `'Measurements'`) is a screen-space render
layer the contribution registers. It draws `ms.draft` the same way, and a white square handle, 7 px across with a
1 px measure-colored stroke, on each end of the picked measurement while it is shown and unlocked. It redraws when
`picked`, `draft`, or `measuring` changes.

## Picking and editing under any tool

The layer's hit test claims a press on a measurement, so it reaches the contribution's bindings rather than the
active tool. Its claim is `strength: 'exclusive'` over `'pointer'`, with the `MeasureHit` as the payload, and the
cursor `crosshair` on an end of the picked measurement or `move` elsewhere on one. While `measuring` is true it
claims only the picked measurement's ends. A press it claims routes under `MEASURE_AFFORDANCE_KIND`,
`'layer:weasel-measure'`.

`measureHitAt(scene, ms, p, tolerance, prefer?)` answers `MeasureHit | null`, `{ id, part }` with `part` one of
`'start'`, `'end'`, or `'line'`. `tolerance` is in world units; the layer passes 6 screen px through `pxReach`. It
reads the ends as shown, so a gesture's data override moves the hit with the preview. The order:

1. Ends, newest measurement first, with `prefer`'s ends ahead of every other's (the layer passes the pick), and a
   measurement's `end` tried before its `start`. A handle on the picked one stays grabbable under a newer
   measurement's coinciding end.
2. Lines, newest first, by point-to-segment distance.

The contribution, `createMeasurementsContribution(scene, ms)`, is a `SurfaceContribution` with id
`'weasel-measure'` and `eligibility: { claimed: true }`, so its bindings hear only presses on its own layer. Attaching
registers `MEASURE_PAINTER` with `nodeShapesOf(scene)` and the layer; detaching removes both.

| Binding id | Gesture | Action | What it does |
|---|---|---|---|
| `weasel-measure.click` | `click` on a measurement, any modifiers | `measure.pick` | Picks it. The content selection is untouched. |
| `weasel-measure.drag` | `drag` on a measurement, any modifiers | `measure.drag` | Below. |

`measure.drag` picks the measurement on press, then:

- **On an end of the picked measurement**, it moves that end, keeping the end's offset from the press. The end
  snaps through a `point` session of the `snap` dep (or a bare session without one) whose `ids` are the
  measurement, so its own ends offer nothing, and whose `origin` is the other end. While `snap.constrain` (Shift) is
  held, the end stays on the line through the other end at the nearest `angleStep`.
- **Anywhere else** (the line, or an end of a measurement that is not picked) it carries the whole measurement with
  the pointer, unsnapped.

Each moved end records the frame it lands in. The drag previews through `previewPose` and `previewData` and
commits one undo step on release, labeled `'Move Measurement End'` or `'Move Measurement'`. A release that leaves
the ends where they were, or puts one end on the other, commits nothing. It requires `scene`, `snap`, `applyOps`,
and `operands`, and declares `SNAP_ROLES`.

`measureEndSource(opts?)` (id `'measure-ends'`, role `'pointer'`) offers both ends of every shown measurement as
point targets, read through the scene's overrides and skipping the query's excluded ids. `reachPx` overrides the
canvas's reach for them, in screen px.

## The measure tool { .react }

`useMeasureTool(options)` answers a `Tool`; `useMeasureTools(options)` answers `{ measure }` for `<SceneCanvas
tools>`, and `MEASURE_TOOLS` is the `ToolSet` (id `'measure'`, label `'Measure'`) naming it for a palette.

| `UseMeasureToolOptions` field | Default | Meaning |
|---|---|---|
| `measurements` | required | The `Measurements` the contribution and readout are given. |
| `angleStep` | 15° (`SNAP_ANGLE_STEP`) | Radians. The step Shift holds a measurement to. Read on every pointer move, so a change mid-drag applies at once. |
| `keybinding` | `{ key: 'M' }` | The tool's activation key. `null` omits it. |

The tool has id `'measure'`, capability `'view.navigate'`, cursor `crosshair`, and presentation label `'Measure'`,
icon `core:measure`, group `'view'`. Activating it sets `measuring`; deactivating clears `measuring` and `draft`.
Measurements stay when the tool changes.

| Binding id | Gesture | Action |
|---|---|---|
| `measure.drag` | `drag`, with `SNAP_ROLE_MODS` held from the press allowed | `measure` (the tool's own) |
| `measure.pick` | `click` | `measure.pickAt` (the tool's own) |
| `measure.unpick` | `Escape` | `measure.unpick` (the contribution's) |
| `measure.delete`, `measure.backspace` | `Delete`, `Backspace` | `measure.delete` (the contribution's) |

The tool registers only its two actions; the key bindings reach commands the contribution registers, so the tool
goes on a canvas that has the contribution.

**`measure`** (requires `snap`, `scene`, `applyOps`, `operands`; declares `SNAP_ROLES`) snaps both ends through
core's `createSpanSnap`: the start where it is pressed, the end about the snapped start. While `snap.constrain`
(Shift) is held the end stays on the line through the start at the nearest step of the binding param `angleStep`
(default `SNAP_ANGLE_STEP`), and lands where that line meets a target. Each end records its frame. While it runs
the measurement shows in `ms.draft`. A committed release with the ends apart inserts one measurement node on
`ms.layer`, at the top, as one undo step labeled `'Measure'`, and picks it. A cancel, or a zero-length drag, adds
nothing; either way `draft` goes back to `null`.

**`measure.pickAt`** (requires `scene`, `view`) picks the measurement under the press, 6 screen px of reach, or
drops the pick on empty canvas.

### Params

The package merges these into routing's `ActionParamSchema`, so `<SceneCanvas tune>` types them:

| Action id | Params |
|---|---|
| `measure` | `{ angleStep?: number }` |
| `measure.pickAt` | `press`, from `ImmediateParams` |
| `measure.pick` | `affordance`, from `ImmediateParams` |

`measure.drag` reads `angleStep` from its binding params too, defaulting to `SNAP_ANGLE_STEP`.

## Move by and Rotate by

The contribution registers five commands over the current measurement. `MEASURE_ACTION_IDS` names every action
the package defines:

| Key | Id | Label |
|---|---|---|
| `measure` | `'measure'` | Measure |
| `pickAt` | `'measure.pickAt'` | Pick Measurement |
| `pick` | `'measure.pick'` | Pick Measurement |
| `drag` | `'measure.drag'` | Drag Measurement |
| `moveBy` | `'measure.moveBy'` | Move by Measurement |
| `rotateBy` | `'measure.rotateBy'` | Rotate by Measurement |
| `delete` | `'measure.delete'` | Delete Measurement |
| `clear` | `'measure.clear'` | Clear Measurements |
| `unpick` | `'measure.unpick'` | Deselect Measurement |

| Command | Does | Enabled |
|---|---|---|
| `measure.moveBy` | Moves the content selection by `(dx, dy)`. | A current measurement with nonzero `distance`, `operands`, and the selection answer below. |
| `measure.rotateBy` | Turns the selection by `-angle` about the center of its union (`pivot: 'union'`). | As above, with a nonzero `angle` too: a horizontal measurement turns nothing. |
| `measure.delete` | Deletes the current measurement and drops the pick if it was that one. | A current measurement that is not locked. Declining leaves the `Delete` key to the canvas's own delete. |
| `measure.clear` | Deletes every shown measurement on the layer, one undo step, and drops the pick. | At least one, none locked. |
| `measure.unpick` | Drops the pick. | The pick is the current measurement. Declining leaves `Escape` to the canvas's own escape. |

Move by and Rotate by go through editing's `transformSelection`: one undo entry, finished by the
`transformFollowers` dep as a drag's transform is, and recorded for Transform Again
([§6.2](02-transforming.md#transform-again)). Their `enabled` is editing's `selectionTransformAnswer`: not applicable
when the batch changes nothing, `Locked` when it would rewrite a locked node. Both have `eligible: { capability:
'selection.transform' }`. Move by requires `operands`, `scene`, `applyOps`, `geometryProjection`,
`poseDescriptor`, and `transformFollowers`; Rotate by requires `operands`, `scene`, `applyOps`, `poseDescriptor`,
`view`, `boundsIncludeStroke`, `drawnBoxes`, and `transformFollowers`. Every command but `measure.unpick` is in the
`measure` group.

Both read world offsets, not modeled ones: Move by carries the selection by the measured world `dx` and `dy`,
whatever frame the ends landed in.

## The readout { .react }

`<MeasureReadout scene measurements className?>` is a chip pinned to the bottom center of its nearest positioned
ancestor. It shows `ms.draft` while a measure drag runs, else the current measurement as shown (a drag's override
included), and renders nothing when there is neither. It re-renders on the scene's version, its overrides, the
pick, and the draft.

| Cell | Value |
|---|---|
| Distance | `distance / measureMagnification(scene, frames)` |
| ΔX | `dx` divided the same way |
| ΔY | `dy` divided the same way |
| Angle | `angle` in degrees, counterclockwise-positive |

Values print to two places with no grouping, each in a cell at least 9 characters wide with tabular figures, so a
live value does not shift its neighbors.

Its buttons, Move by, Rotate by, Delete, and Clear all, trigger `measure.moveBy`, `measure.rotateBy`,
`measure.delete`, and `measure.clear` from the actions registry (`useActionsRegistry`), so the readout and the
canvas share one `<DepRegistryProvider>` and `<ActionsProvider>`. A command that is not registered gets no button;
one that is disabled says why in its tooltip. The root is `role="group"` labeled `Measurement`, its buttons a
`role="toolbar"` labeled `Measurement commands`.

## Read from

`packages/measure/package.json` and `README.md`; `packages/measure/src/`: `index.ts`, `measurement.ts`,
`measurements.ts`, `measureContribution.ts`, `actionIds.ts`, `actionParamSchema.ts`, `measureActions.ts`,
`measureCommands.ts`, `measureEdits.ts`, `measureHit.ts`, `measureLayer.ts`, `measurePainter.ts`,
`useMeasureTool.ts`, `toolSets.ts`, and `MeasureReadout/` (`MeasureReadout.tsx` and
`MeasureReadout.module.css`); in core, `core/scene/layers/annotation.ts`, `core/scene/layers/layerTypes.ts`,
`core/scene/nodeFields/unitScopes.ts` (`sceneMagnification`), `interactions/actions/transforms/magnification.ts`
(`createUnitFrameLookup`), `domains/snap/roles.ts`, and `domains/snap/spanSnap.ts`; in editing,
`actions/transformAgain/transformSelection.ts` (2026-12-13).
