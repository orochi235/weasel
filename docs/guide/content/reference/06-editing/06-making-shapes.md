---
packages: [editing, core, routing, text-tools]
---

# 6.6 Making shapes

A new node is made by one action and one dep. The `insert` action owns a drag: it shapes the drag's two points,
draws the live preview, and on release hands the box and a per-kind `extras` payload to the `insert` dep, which
mints the node and applies it as one undoable batch. `place` does the same for a click. A **shape tool** is a
declarative shell over them: it binds a `drag` to `insert` with the kind it makes, and does nothing itself. What
node a kind becomes is the dep's to decide, so a custom node is a **node factory** for that kind, never a
different tool.

| Import | Carries | React |
|---|---|---|
| `@weasel-js/editing` | The actions (`insertAction`, `placeAction`, `insertRotateAction`, `insertRepositionAction`), `INSERT_DRAG_MODS`, `INSERT_REPOSITION_BINDING`, the last-operation forms (`insertParams`, `POLYGON_INSERT_PARAMS`, `STAR_INSERT_PARAMS`), the style keys (`STYLE_OPTION_KEYS`, `insertStyleOf`, `DEFAULT_STROKE_WIDTH`, `InsertStyle`), the dep (`useInsertDepSource`, `KIT_INSERT_KINDS`), the shape tools and their options, the style-option builders, `SHAPE_TOOLS`, and `createPointerFollower`. | A required peer (`>=18`). The `use…` tool hooks and `useInsertDepSource` call it; the `create…` tool builders, the actions, and the option builders do not. |
| `@weasel-js/editing/presets` | `insert`, `shapeToolsOffered`, and `shapeTools`. | As above. |
| `@weasel-js/editing/engine` | `insertAction`, and `ENGINE_STANDARD_ACTIONS`, which holds all four insert actions. | As above. |
| `@weasel-js/core` | The node-factory types (`InsertNodeFactory`, `InsertNodeFactories`, `InsertedNode`, `InsertedGroup`, `KitInsertKind`), `createNodeKindPreset`, `nodeTraitsOf`, the dep types (`InsertDep`, `InsertExtras`, `InsertExtrasByKind`, `InsertExtrasCommon`, `InsertStyle`, `InsertEnds`, `InsertIntoDep`, `InsertLive`, `InsertBehavior`), `InsertParams` and `PlaceParams`, `insertParent`, `insertSite`, `minSizeOf`, `SHAPE_DEFAULTS`, `SHAPE_COUNT_RANGE`, `STAR_RATIO_RANGE`, and the shape-kind table (`SHAPE_KINDS`, `KIT_SHAPE_KINDS`, `kitShapeKindsOf`). `@weasel-js/core/engine` carries the dep types, `insertPreviewExtent`, and the shape-kind table too. | A required peer; none of these names needs it. |

Tools in general (`ToolDef`, bindings, tool options and how they tune an action) are
[§5.12](../05-input/12-tools.md); ongoing actions, [§5.7](../05-input/07-ongoing-actions.md); deps,
[§5.4](../05-input/04-deps-dependencies.md); snapping while inserting, [§5.18](../05-input/18-snapping.md);
presets, [§5.14](../05-input/14-presets.md); images arriving by drop or paste,
[§5.20](../05-input/20-content-arriving.md). The paints a shape is made with and the active paints are
[§6.4](04-style.md); rotating a shape after it is made, [§6.2](02-transforming.md); the pen and pencil,
[§6.8](08-paths.md); text and stickies, [§6.10](10-text-on-a-canvas.md);
shared tool options and brushes, [§6.15](15-brushes-and-tool-options.md); the last
operation panel, [§6.16](16-the-last-operation.md). Nodes are [§3.2](../03-the-scene/02-nodes.md),
ops and batches [§3.12](../03-the-scene/12-changing-a-scene.md), and an image on a node
[§4.9](../04-drawing/09-images-shaders-and-effects-on-nodes.md).

## Presets and actions

| Preset (subpath name) | Includes | Brings |
|---|---|---|
| `insert` (`insert`) | `selection` | The `insert` and `insertLive` deps (`useInsertDepSource` over the canvas's scene, adapter, and insert factories), `insertKinds: KIT_INSERT_KINDS`, and the four insert actions as tool actions: each registers once a tool on the canvas binds it. |
| `toolkit:shape` (`shapeToolsOffered`) | `insert` | The rect, ellipse, line, polygon, and star tools, offered by id and mounted where something names them (`defaultTools={['rect']}`). `<SceneCanvas toolOptions={{ insert }}>` reaches every one. |
| `tools:shape` (`shapeTools`) | `toolkit:shape` | Mounts `SHAPE_TOOLS`. |

`draw` includes `toolkit:shape`, so the shape tools are offered but not mounted. `clipboard` and `ingest` include
`insert`, since a paste mints through the same dep.

| Action (`id`) | Label | Timing | Requires |
|---|---|---|---|
| `insert` | `Insert` | ongoing | `insert`, `insertLive`, `insertInto`, `canDropInto`, `operands`, `snap`, `scene`, `applyOps`, `view`, `kitSettings`, `poseDescriptor` |
| `place` | `Place` | immediate | `insert`, `insertInto`, `canDropInto`, `operands`, `snap`, `scene` |
| `insert.rotate` | `Insert — rotate` | immediate | `insertLive` |
| `insert.reposition` | `Insert — reposition` | ongoing | `insertLive` |

All four sit in the action group `insert`, are eligible under the `shape.create` capability, and are always
`enabled`: none needs a selection. `insert` and `place` take the snap roles (`snap.suspend`, Ctrl;
`snap.constrain`, Shift) as modifier roles, and are wrapped with `inPlane(…, insertLayer)`, so on a layer with
`parallax` their points are carried into the plane of the layer the `insert` dep's `layer(at)` names for the press
(in the camera's world; in a paged scene the page under it decides, each page tested where it shows from the
camera). The commit's `ends.plane` says which plane the gesture was measured in, so a shape carried onto a page of
another plane is stored in that page's. A covering insert dep's layer also guides inserts it delegates
at the root. A missing or locked named layer declines the insert. An insert into a page or another container
follows its parent's layer rules.

## The `insert` action

`insertAction` reads everything from the binding's `params`, an `InsertParams`
(`{ kind?, samples?, [param]: unknown }`). They are resolved on every preview frame and again at commit, so a
thunk or a tool option changed mid-drag reaches both.

| Param | Default | Meaning |
|---|---|---|
| `kind` | `'rect'` | The node kind. The built-in kinds read the fields below; any other kind gets the params passed through as its extras. |
| `originMode` | `'corner'` | `'corner'`: the press is a corner of the box. `'center'`: the press is its center. Alt held inverts it, live. |
| `minSize` | none | `{ width, height }` in world units: the end is pushed out until the box is no smaller, along the way the drag went (right and down when it went neither way). A side that is not a positive number holds nothing. A polygon or star is held to it by its own extent, as turned: its radius grows, and its box with it, until the shape is no smaller. Not applied to `line` or `pencil`. Carried onto `extras.minSize`. |
| `fill`, `stroke`, `strokeWidth`, `fillRule` | none | The style keys (`STYLE_OPTION_KEYS`): those present and not `undefined` become `extras.style`. `null` paints none of it. |
| `sides` | `SHAPE_DEFAULTS.sides` (6) | Polygon. |
| `points`, `innerRadiusRatio` | `SHAPE_DEFAULTS` (5, 0.5) | Star. |
| `rotation` | the drag's direction, 0 for no drag | Polygon and star: the first vertex's angle, radians. |
| `center`, `radius` / `outerRadius` | none | Polygon and star in corner mode: geometry given outright. |
| `samples` | the dispatcher's pointer trail | Pencil. |
| `src`, `opacity`, `preview` | | Image ([below](#image)). |

### A drag, start to end

1. **No `insert` dep, no insert.** `start` answers an empty handle, which hands the drag to the next candidate.
   The drag starts only past 8 CSS pixels (the action's `dragThresholdPx`), so a press that drifts draws nothing.
2. **The press clears the selection.** What was selected is put back on cancel and on any release that commits
   nothing; on a commit the clear rides the same undo entry, from the prior selection to nothing. The new node
   is left unselected.
3. **The press picks the container, and it is picked again each time it is read**, with `insertSite`: the node
   the `insertInto` dep names when it exists and admits the insert, else in a paged scene the page for the press
   (or the nearest page that admits it), else the top of the tree. So when `insertInto` changes, or the container
   is deleted or stops taking children mid-drag, the snapping and the preview move to the container the node will
   land in. A start already placed stays where it was put.
4. **Both ends snap** through the `snap` dep's `point` sessions, scoped to that container; a pencil trail is
   never snapped. For `kind: 'line'`, `snap.constrain` (Shift) holds the end to the 15° line through the
   snapped start nearest the pointer (`SNAP_ANGLE_STEP`).
5. **Behaviors run after the snap.** `opts.behaviors` (`InsertBehavior[]`) see `{ start, current, bounds, pose }`
   in turn, `bounds` and `pose` being the box of the shape those points make, as the commit would store it, and each
   `onMove` may answer a new `start` or `current` (`InsertMoveResult`). An end a snap target
   holds is not moved by a behavior. Their `onStart` runs at the press, and may move the start unless a snap
   target holds it. `ctx.start` holds the start before the `onMove` answers on every move, and at the release the
   start the shape is drawn from, those answers included. Behaviors are [§5.8](../05-input/08-behaviors.md).
6. **Each move is a frame.** A frame with a non-finite point is dropped, and a move that is dropped or throws
   leaves the drag at the last accepted frame. A release past the last move gets a frame of its own, so the shape
   lands where it let go, and so does one after the container, the turn (`insert.rotate`, which also shapes the
   last move again for the preview and the behaviors), or the resolved params changed with the pointer still. The
   view auto-pans at the edge.
7. **Release commits** through the dep, which judges whether the shape is worth a node. The kit's 2D dep declines
   a gesture's insert with nothing to draw (`isInsertPreviewDrawn`, the rule the preview paints by): a pencil
   needs two samples, a line some length, and every other kind width and height, measured on the shape it would
   make (`insertPreviewExtent`), not the drag box. A 3D host's dep sizes its footprint from the ends instead, so a
   level drag across the ground commits there. The dep's `commit` answering `null` is a commit of nothing.
8. **With behaviors, the release is theirs first.** The first answer wins: `null` aborts, and an `Op[]` is
   committed in place of the insert, with the selection clear prepended, through the scene (or through
   `applyOps` when there is no scene). An empty `Op[]` commits nothing.

**Corner and center.** In corner mode the box spans the two points. In center mode the box is centered on the
press and reaches the pointer; a polygon or star takes the press as `center` and the drag's length as its
radius. A line has no area, so for it center mode mirrors the pointer through the press, and the line runs
from that mirror to the pointer.

### The extras each kind gets

`InsertExtras` is what `commit` receives beside the box: one of the variants `InsertExtrasByKind` declares, so an
undeclared kind, or a kit kind missing its geometry, is a type error. Any kind may also carry `minSize` and `style`
(`InsertExtrasCommon`).

| `kind` | Fields |
|---|---|
| `'rect'`, `'ellipse'` | none |
| `'line'` | `a`, `b`: the drag's ends, so the line keeps its direction rather than the box's diagonal. |
| `'polygon'` | `sides`, `rotation`; `center` and `radius` in center mode or when given. |
| `'star'` | `points`, `innerRadiusRatio`, `rotation`; `center` and `outerRadius` in center mode or when given. |
| `'pencil'` | `samples`: `params.samples`, else the pointer trail, else `[]`. |
| `'text'` | `text?` |
| `'path'` | `path` (`PolygonPath`, world), `closed`, and `data?`, laid under the path and paint on the node's data. Committed by the pen, with no gesture ends. |
| `'image'` | `src?`, `opacity?`, `preview?` (`'bitmap'` or `'outline'`, read by the preview alone). |
| `'group'` | `members`: the ids the Group action is grouping, in paint order, with the box their ink covers. Asked through `peek` alone, for the new group's `data` ([§3.3](../03-the-scene/03-the-tree.md#group-and-ungroup)); no insert makes one. |
| any other | The params as they stand, with `kind`. The kind is declared in `InsertExtrasByKind`, below. |

A kind of your own is declared by augmenting `InsertExtrasByKind`, keyed by its `kind`:

```ts
declare module '@weasel-js/core' {
  interface InsertExtrasByKind {
    box: { kind: 'box'; label?: string } & InsertExtrasCommon;
  }
}
```

A polygon or star with no `center` is inscribed in the box: centered on it, its radius half the shorter side.

`InsertEnds` is the gesture the box came from, in the same coordinates, for a host whose box loses information
on the way (a 3D host casting it onto a plane):

| `InsertEnds` field | Meaning |
|---|---|
| `start`, `end` | The drag's ends. With `fromCenter`, `start` is the center. |
| `fromCenter` | The shape grew out from `start`. |
| `site` | The point that picked the container: the press, carried when the shape is moved mid-draw. A dep picks its container here, or at `start` without it. |
| `landings` | The host's own reading of an end a snap placed (`SnapOutcome.landing`). Absent for an end no snap placed, or one a behavior or the kind's geometry moved after. |

### The preview

While the gesture is open, `overlay()` answers `{ kind: 'insertPreview', shape, bounds, extras, anchorPoint }`,
built by the same function the commit uses, so the two cannot disagree. `anchorPoint` is the press, a dot for a
radial shape (no vertex sits there) and for center mode. `lands` is added when the node would land elsewhere than
the shape the drag made: the dep's `peek` is asked for the whole node, the scene's quantize rule run over it, its
pose taken to world through its parent as shown, and measured by the descriptor its kind picks; the preview is
fitted to where it lands, and each behavior is handed that box. It is asked only when something can move the node:
a stored grid, or a page with the pasteboard off;
`copies`, when the container it lands in draws its content again under other transforms. A kind whose
`SHAPE_KINDS` entry has `insertPreview: false` (the pen) previews nothing; a kind outside the table previews as
the outline of its box.

### Replaying from the last operation

A polygon's or star's insert is the last operation once it commits. `insertParams(params)` answers the form the
panel shows: `POLYGON_INSERT_PARAMS` (`sides`, 3 to 32, step 1) or `STAR_INSERT_PARAMS` (`points`, 3 to 32;
`innerRadiusRatio`, 0.01 to 1, step 0.01, shown as a percentage), and `null` for any other kind. A change there
replays the drag with the new params. An insert that had behaviors does not replay.

## Clicking to place

`placeAction` makes a node at a click: a box of `params.size` centered on the press, snapped through one `point`
session unless the click held `snap.suspend`, committed through the same `insert` dep. Its params are a
`PlaceParams`: an insert's, plus `size`. A binding with no `size`, or a size that is not positive and finite,
places nothing, since a click has no extent of its own; a line may be 0 on one side (an axis-aligned line), never
on both and never negative. The size is judged as asked, before `minSize` floors it. `minSize` floors `size` and
goes on to the node, except for a `line` or `pencil`, which it neither floors nor stays on, as for a drag. The
extras are the ones a center-mode drag from the press to the size's corner makes, except that a polygon or star
is fitted inside the size, its radius half the shorter side, turned to `rotation` or 0, then grown about the
press past `size` where its own extent is short of `minSize`. The selection is
cleared and restored as a drag's is.

No shape tool in editing binds `place`; the sticky tool in `@weasel-js/text-tools` does.

## Rotating and moving while inserting

Both reach the gesture in flight through the `insertLive` dep, an `InsertLive` (`{ gesture }`): `insert`'s own
state while a drag is open, `null` between drags. Its source must answer the same object on every read. Both are
no-ops with no insert in flight.

- **`insert.rotate`** adds the wheel's `deltaY` (or `deltaX` when `deltaY` is 0, as Shift+wheel arrives on some
  platforms) times π/720 radians to the shape's rotation: about 25° per mouse-wheel notch of 100. Only polygon
  and star carry a rotation, so only they turn. The polygon and star tools bind it to Shift+wheel while engaged.
- **`insert.reposition`**, while held, carries the shape with the pointer instead of resizing it: the start
  moves by the pointer's step, unsnapped, and snaps where it lands, and the container is picked again under the
  carried site. The shape is the last accepted one carried with its start, so it keeps its size: the end does not
  snap, Alt keeps the state it had, a behavior's `start` answer moves the whole shape (unless a target holds the
  start), and its `current` answer is ignored. An explicit `center` param moves with it. The end's snap landing
  stays while a carry leaves the shape where it was, and is dropped once it moves. Letting go resumes resizing from
  the carried end: the end keeps its offset from the pointer, so a resume with no pointer motion changes nothing. `INSERT_REPOSITION_BINDING` binds it to Space held
  while engaged (id `insert.reposition.held`), so Space between drags is left to the hand tool. Every shape
  tool carries it.

`INSERT_DRAG_MODS` is the modifier spec every shape tool's drag binding uses: Alt optional, and the snap roles'
keys, so any of them may be down at the press.

## The `insert` dep

| `InsertDep` member | Does |
|---|---|
| `commit(bounds, extras, ends?, select?)` | Makes the node and applies it as one undo entry, with the selection change `select` names. Answers the new id, or `null` when it declines. `ends` is absent when no gesture made the box (a pen path, ingested content). |
| `build?(bounds, extras, ends?)` | What `commit` would apply, unapplied: `{ id, ops, batch?, inserted? }`, for a caller with more to put in the same undo step. The caller applies the ops inside `scene.batch(label, apply, batch)` when `batch` is set, then calls `inserted`. Without it, such a caller declines. |
| `peek?(bounds, extras, ends?)` | The node `build` would insert less its id (`InsertPeek`: `kind`, `parent`, `layer`, `pose`, `data`), minting no id and counting nothing. `null` when `build` would decline or the insert makes more than one node. |
| `layer?()` | The scene layer `commit` puts the node on. |

The `insertInto` dep (`InsertIntoDep`, `{ get(): string | null }`) names the container new nodes go into, read
at each insert; a node goes onto that container's layer, its pose made local to it when the scene composes
frames, and an id naming no container is `null`.

### The kit's dep

`useInsertDepSource(scene, adapter, factories?)` publishes `insert` and `insertLive`; the `insert` preset calls it
with the canvas's scene, adapter, and insert factories. For each insert it:

1. **Places the node** with `insertSite`, at `ends.site`, else `ends.start`, else the box's corner: the
   container `insertInto` names if it admits the node, else the page for the point, else the top of the tree.
   A node landing on a page with the pasteboard off is moved so part of it is on the page.
2. **Takes the pose** from `insertPreviewExtent`: the box of the shape the extras describe, which for a line,
   polygon, star, or pencil is not the drag box. The pose is made local to the container.
3. **Asks the factory** for the kind, if one is given ([below](#node-factories)). Otherwise builds the kit's
   data. A kind with neither logs a `console.warn` naming the prop to give and declines.
4. **Mints** an id with `scene.mintId()` and emits one `ops.insert` of `{ id, kind: 'mark', parent, layer, pose,
   data }`, labeled `Insert <kind>`, followed by the selection op `select` names. A factory's `batch` wraps the
   apply in `scene.batch`; its `inserted` runs after, with the dep registry.

| Kind (`KIT_INSERT_KINDS`) | The kit's `data` |
|---|---|
| `rect` | `path`: a rect path at the origin, the box's size; the pose places it. |
| `ellipse` | `path`: an ellipse path over the box. |
| `line` | `path`: a line from `a` to `b`; `fill: null`. |
| `polygon` | `path`: the regular polygon, and `generator: { kind: 'polygon', sides, rotation }`. |
| `star` | `path`: the star, and `generator: { kind: 'star', points, innerRadiusRatio, rotation }`. |
| `pencil` | `path`: a curve fitted to the samples (four or more), a polyline (two or three), else a rect. |
| `path` | `extras.data`, then `path`, then the paint; `fill: null` when open. |
| `image` | `image: { src, opacity? }`, `src` stored verbatim. No paint. |

**Paint.** With `extras.style`, only the keys it carries go on the node: `fill` as `{ paint }`, `stroke` with
`strokeWidth` (default `DEFAULT_STROKE_WIDTH`, 2 world units), `null` as `null`. With no style (a tool declaring
no style options), the next kit palette color, counting this canvas's inserts from 1: a stroke alone on a line
or pencil, a fill and a stroke on a path, a fill on anything else. Then `style.fillRule`, when set, goes onto a
path that has a `fillRule`, and `extras.minSize` onto `data.minSize`, which a resize holds to.

## Node factories

An `InsertNodeFactory` is `(bounds, extras) => InsertedNode | null` for one kind. `null` rejects the insert. A `group` factory returns an `InsertedGroup`, which is `data` alone, and cannot reject.
`bounds` is the drag box; the dep still supplies id, layer, parent, and the op.

| `InsertedNode` field | Meaning |
|---|---|
| `data` | The node's data, in the canvas's own shape. |
| `pose` | Optional. Default: the extent's box, as the kit's own nodes take. Made local to the container either way. |
| `batch(id)` | Options for the batch the commit applies: a node to be filled in at once (an empty text box) opens a run its first edit joins, so one undo takes both. |
| `inserted(id, deps)` | Runs once the commit has applied: to open the node for editing, say. |

- **A factory replaces the kit for its kind**, data and all: the dep adds no paint, fill rule, or `minSize` to
  what it answers. A factory for a new kind adds a kind the kit does not build.
- **It is also asked on preview frames**, through `peek`, so it must not count or mint anything.
- **`InsertNodeFactories`** maps kind to factory; a kit kind's entry is typed for that kind's extras
  (`KitInsertKind`: `rect`, `line`, `pencil`, and the rest of the kit's kinds), and any other kind's entry is
  typed for the extras its `InsertExtrasByKind` declaration gives it.

**Where factories come from.** `<SceneCanvas insertNodeFactories>`, and the presets' own
(`FeaturePreset.insertNodeFactories`, or `insert` on `createNodeKindPreset`). They merge by kind, the prop's
winning; two presets giving one kind the same factory count once, and different ones throw. `nodeTraitsOf`
answers the same merge for a panel or a 3D host ([§5.14](../05-input/14-presets.md#node-kind-traits)).

**A tool that could insert nothing is left off.** A preset's `insertKinds` lists kinds its dep builds with no
factory (`insert` lists `KIT_INSERT_KINDS`). A tool whose every `insert` binding names a kind no factory and no
preset builds is not mounted; a binding whose params are a thunk, or name no kind, keeps its tool.

**Replacing the dep.** A dep published under the canvas with `useDepSource('insert', …)` replaces the kit's
whole, for an app whose own document owns its nodes. It answers `InsertDep`; `build` and `peek` are optional, and
without `peek` the preview shows no quantized landing. One that hands the kinds it does not make to `below()` hands
`peek` down too, or the Group action never reaches a `group` factory.

## Shape tools

| Tool | `id`, key | Built by | `params` on the drag | Options | Also binds |
|---|---|---|---|---|---|
| Rectangle | `rect`, R | `createRectTool`, `useRectTool` | `{ kind: 'rect' }` | `RECT_TOOL_OPTIONS`: fill, stroke, stroke width | |
| Ellipse | `ellipse`, E | `createEllipseTool`, `useEllipseTool` | `{ kind: 'ellipse' }` | `ELLIPSE_TOOL_OPTIONS`: as the rectangle's | |
| Line | `line`, `\` | `createLineTool`, `useLineTool` | `{ kind: 'line' }` | `LINE_TOOL_OPTIONS`: stroke, stroke width | |
| Polygon | `polygon`, G | `createPolygonTool`, `usePolygonTool` | `{ kind: 'polygon' }` | `POLYGON_TOOL_OPTIONS`: fill, stroke, stroke width, fill rule, `sides` | wheel and ArrowUp/Down step `sides`; Shift+wheel, `insert.rotate` |
| Star | `star`, none | `createStarTool`, `useStarTool` | `{ kind: 'star' }` | `STAR_TOOL_OPTIONS`: as the polygon's, with `points` and `innerRadiusRatio` | wheel and ArrowUp/Down step `points`; Shift+wheel, `insert.rotate` |
| Image | `image`, none | `useImageTool` | `{ kind: 'image', src, preview }` | none | |

Every one has `capabilities: ['shape.create']`, `presentation.group: 'shape'`, a crosshair cursor (marked with
its kind, but for the image), a `drag` binding with `mods: INSERT_DRAG_MODS` to `insert` (id `<tool>.drag`),
and `INSERT_REPOSITION_BINDING`. A drag binding's params name only the kind: the style and counts reach `insert`
as tool options, which tune the action while the tool is live ([§5.12](../05-input/12-tools.md#tool-options)).

**Options every builder takes**, `InsertToolOptions`:

| Field | Meaning |
|---|---|
| `behaviors` | `InsertBehavior[]` run over the drag's points after the snap, in order, put on the drag binding's `opts.behaviors` (`insertBindingBehaviors`). |
| `share` | Laid over the tool's option shares: `{ fill: null }` keeps this tool's fill its own. |

Keep both stable across renders: a new array or object rebuilds the tool. The image tool takes `behaviors` and
not `share`, having no options.

**Polygon and star** take `label` (default `'Polygon'`, `'Star'`) and a starting count, `sides` or `points`,
which becomes the option's default (3 to 32). The star also takes `innerRatio`, the `innerRadiusRatio` option's
default (0.5). Their own actions, `polygon.adjustSides` and `star.adjustPoints`, are on the tool's `actions`.
ArrowUp and ArrowDown (`polygon.moreSides`, `polygon.fewerSides`, `star.morePoints`, `star.fewerPoints`) step by
`delta` 1; a wheel while engaged (`polygon.wheelSides`, `star.wheelPoints`) steps by the travel `createWheelSteps`
counts, one per mouse-wheel notch or per `WHEEL_STEP_PX` of a trackpad's stream, up adding. Every one of these
admits Alt, held to draw from the center (`countStepBindings` builds them). A step is held to the option's bounds. The `create…` builders take `onCountChange`, called after
a step so the preview repaints; the `use…` hooks re-render their caller then, and `toolkit:shape` requests a
redraw.

### Image

`useImageTool({ src, label?, preview?, behaviors? })` drags out an image node. `src` (a URL, a `blob:` URL, or a
`data:` URI) is stored on each new node's `data.image.src`. `preview` is `'bitmap'` (default: the decoded image
inside the box, the outline until it decodes) or `'outline'`. It has no `create…` builder and no keybinding, and
is in no tool set or preset, since it needs a `src`.

### Style options

A shape tool's style is declared as its tool options, each shared under its own name, so every shape tool reads
one fill until a tool or its user keeps its own.

| Name | Signature or value | Does |
|---|---|---|
| `shapeToolOptions(spec)` | `(ShapeToolOptionsSpec) => ToolOptionsSpec` | A shape tool's options: the style leaves `spec.keys` names, each shared under its own key, and `spec.own` beside them, kept per tool. Its prefs group is shown `as: 'bar'`. |
| `ShapeToolOptionsSpec` | `{ actionId, name, style: InsertStyle, keys, own? }` | `style` gives the style leaves' defaults. |
| `styleOptionLeaves(defaults, keys)` | `(InsertStyle, StyleOptionKey[]) => Record<string, PrefLeaf>` | The leaves: `fill` and `stroke`, paint leaves with alpha; `strokeWidth`, a number from 0 to 200, step 0.5, default `DEFAULT_STROKE_WIDTH`; `fillRule`, `'nonzero'` (default) or `'evenodd'`. |
| `toolOptionPaint(paint)` | `(Paint | null) => Paint | null` | A solid paint in the one spelling every color default takes: six hex digits, any alpha moved to `opacity`. Any other paint unchanged. |
| `DEFAULT_SHAPE_PAINT` | `solid(paletteColorAt(0))` | The kit's color for a new shape. |
| `STYLE_OPTION_KEYS` | `['fill', 'stroke', 'strokeWidth', 'fillRule']` | The style params `insert` reads. |
| `insertStyleOf(params)` | `(params) => InsertStyle | undefined` | The style `params` carry, or `undefined` for none. |

The rectangle, ellipse, polygon, and star default to `fill: DEFAULT_SHAPE_PAINT, stroke: null`; the line to
`stroke: DEFAULT_SHAPE_PAINT`.

### Tool sets

`SHAPE_TOOLS` is the `ToolSet` `'shape'` (label `Shapes`): the kit shape kinds of the `shape` family,
`kitShapeKindsOf('shape')`, which is rect, ellipse, line, polygon, and star in `SHAPE_KINDS` order. It is the
last of `KIT_TOOL_GROUPS`, after the selection and view sets ([§5.12](../05-input/12-tools.md#tool-sets)).

`createPointerFollower(onMove)` is a tool's subscription to the `pointer` dep, held only while something trails
the pointer: `follow(store)` switches to `store` (a no-op for the one followed, and `unfollow` for none),
`unfollow()` lets go, and `pointer()` answers the store followed or `null`. The pen and spiro tools use it.

## Read from

`packages/editing/src/actions/insert/` (`action.ts`, `session.ts`, `params.ts`, `shape.ts`, `geometry.ts`,
`frame.ts`, `live.ts`, `commit.ts`, `lands.ts`, `style.ts`, `extras.ts`, `placeAction.ts`,
`repositionAction.ts`, `rotateAction.ts`); `packages/editing/src/deps/insert.ts` and `presetDeps.tsx`;
`packages/editing/src/tools/` (`rect/`, `ellipse/`, `line/`, `polygon/`, `star/`, `image/`, `shared/`,
`toolOptions.ts`, `toolSets.ts`); `packages/editing/src/presets/insert.ts`, `tools.ts`, `composites.ts`, and
`edit.ts`; `packages/editing/src/namedPresets.ts`, `engineStandardActions.ts`, `engine.ts`, `presets.ts`,
`actionGroups.ts`, and `index.ts`; `packages/core/src/interactions/actions/depTypes/insertDeps.ts`,
`actionParamSchema.ts`, `defaultCommitAdapter.ts`, and `planeInput.ts`; `packages/core/src/interactions/gestures/types.ts`;
`packages/core/src/canvas/deps/insertFactories.ts`, `insertParent.ts`, and `insertSite.ts`;
`packages/core/src/canvas/previews/insertPreviewExtent.ts`; `packages/core/src/canvas/SceneCanvas/props.ts`,
`presetBuild.ts`, `features.ts`, `nodeTraits.ts`, and `toolRegistry.ts`; `packages/core/src/core/shapeKinds.ts`
and `scene/posing/minSize.ts`; `packages/core/src/domains/paths/shapeGenerator.ts`; `packages/core/src/domains/snap/roles.ts`;
`packages/routing/src/interactions/actions/overlay.ts`; `packages/text-tools/src/tools/sticky/useStickyTool.ts`
(2026-12-12).

Not yet covered here, and still to be read from the source: how the dispatcher's overlay layer paints each
preview kind (`packages/core/src/canvas/SceneCanvas/insertPreviewCommands.ts`); the span snap in full
(`createSpanSnap`, `packages/core/src/domains/snap/spanSnap.ts`); how `insertLanding` measures a quantized
landing; and the `copyLevels` that place content under each copying container, outermost first (`copiesWithin`).
