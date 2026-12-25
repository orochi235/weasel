---
packages: [ui-canvas]
---

# 11.7 Components bound to a scene

`@weasel-js/ui-canvas` holds the `@weasel-js/ui` components that read something of a weasel canvas: a core `Scene`,
a canvas's tool or page model, or a plugin's data. They are the selection inspector and its anchor and character
fields, the props that put a scene in a layer list, a node's gradient handles, the rulers' chrome, the last
operation's form, the data editor for a chart, and every kit icon table at once. Whatever stays generic over the
consumer's data lives in `@weasel-js/ui` instead.

| Import | Carries |
|---|---|
| `@weasel-js/ui-canvas` | Everything below but `kitIcons`. |
| `@weasel-js/ui-canvas/components/inspector/SelectionPanel` | `SelectionPanel`, `SelectionPanelProps`, `nodeValueAt`, `sharedNodeValue`, the type `AnyNode`. |
| `@weasel-js/ui-canvas/components/inspector/AnchorFields` | `AnchorFields`, `AnchorFieldsProps`, `HandleCoords`. |
| `@weasel-js/ui-canvas/components/inspector/CharacterOptions` | `CharacterOptions`, `CharacterOptionsProps`, `isCharacterChrome`, `CHARACTER_OPTIONS`. |
| `@weasel-js/ui-canvas/components/LastOperationPanel` | `LastOperationPanel`, `LastOperationPanelProps`. |
| `@weasel-js/ui-canvas/components/SceneLayerList` | `useSceneLayerList`, `ANNOTATION_LAYER_ROW`, and the types `UseSceneLayerListOptions`, `SceneLayerListProps`, `SceneLayerListAnnotations`. |
| `@weasel-js/ui-canvas/components/SceneGradientHandles` | `SceneGradientHandles`, `SceneGradientHandlesProps`, `PaintedNodeData`. |
| `@weasel-js/ui-canvas/components/Rulers` | `Rulers`, `RulersProps`. |
| `@weasel-js/ui-canvas/components/PlotDataPanel` | `PlotDataPanel`, `PlotDataPanelProps`, `PlotTableView`, `PlotTableViewProps`. |
| `@weasel-js/ui-canvas/kit-icons` | `kitIcons`. Not in the root barrel. |
| `@weasel-js/ui-canvas/style.css` | The package's one stylesheet. |

The package is tier `plugin`. Its required peers are `@weasel-js/core`, `@weasel-js/editing`, `@weasel-js/guides`,
`react` (`>=18`), and `react-dom` (`>=18`); `@weasel-js/ui`, `@weasel-js/plot`, `@weasel-js/prefs`,
`@weasel-js/quantity`, `@weasel-js/routing`, `@weasel-js/text`, `@weasel-js/icons`, `@weasel-js/paint`,
`@weasel-js/paint-kinds`, and `@weasel-js/renderer` come as dependencies. Every component entry point needs React
and a DOM, as §1.2's map says. `useSceneLayerList` imports nothing from React but answers `LayerList` props, so it
is used from a component. `./kit-icons` imports only the five packages' icon tables and loads no React of its own.

An app imports `@weasel-js/ui-canvas/style.css` beside `@weasel-js/ui/style.css` and the theme's tokens. The
package's CSS modules (`SelectionPanel`, `LastOperationPanel`, `Rulers`, `PlotDataPanel`) build into that one file;
the other components draw only `@weasel-js/ui`'s controls and need ui's sheet.

Neighbors: the UI kit these are built from, its holds, and its settings surfaces are [§11.1](01-the-ui-kit.md);
icons and registries, [§11.4](04-icons.md). The last operation's model is
[§6.16](../06-editing/16-the-last-operation.md); paints and the fill and stroke actions,
[§6.4](../06-editing/04-style.md); rulers and guides, [§6.11](../06-editing/11-placement-aids.md#rulers); path edit
and `setAnchorField`, [§6.8](../06-editing/08-paths.md#path-edit). Selection is
[§3.16](../03-the-scene/16-selection.md); scene layers, annotation layers, and node flags,
[§3.4](../03-the-scene/04-scene-layers.md); pages and the page run, [§3.10](../03-the-scene/10-pages.md). Unit scopes
are [§2.5](../02-foundations/05-numbers-with-units.md#scopes). A chart's schema, which the plot data panel edits, is
[§10.2](../10-other-spaces/02-scales-and-charts.md#edits-as-data). Text editing in the DOM, which
`CharacterOptions` styles, is [§7.5](../07-text/05-editing-text-in-the-dom.md).

## `SelectionPanel` { .react }

The inspector over the selection: a header naming what is selected, then the properties schema of the selected
nodes' kind, drawn by ui's panel engine (`@weasel-js/ui/components/PanelCells`) with the scene's nodes as its
records. It subscribes to the scene itself, so it rerenders on every scene change whatever its parent does.

| Prop | Type | Default | Meaning |
|---|---|---|---|
| `scene` | `Scene<TData, TLayer, TPose>` | required | The scene whose nodes it reads and writes. |
| `selection` | `Pick<SelectionApi, 'current'>` | required | The nodes it edits. Only `current` is read. |
| `features` | `readonly FeaturePreset[]` | none | The canvas's presets. Their routing and properties entries go ahead of `routing` and `properties`, merged by `nodeTraitsOf`. |
| `properties` | `readonly NodePropertiesEntry[]` | `inferredNodeProperties` | Each kind's schema and `settle`. A later entry of a name replaces an earlier one. Memoize or hoist. |
| `routing` | `readonly NodeRoutingEntry[]` | `inferredNodeRouting` | How a node's kind is derived; pass what the canvas's `routing` takes. Memoize or hoist. |
| `renderers` | `Record<string, LeafRenderer>` | none | Control overrides by leaf path (`data.fill`, checked first) or leaf kind (`color`). A renderer answering `null` collapses its leaf, and its row once every leaf in it collapses. |
| `over` | `PrefGroup | PrefSection` | each kind's own schema | The schema `alias` leaves point into. An alias row draws that schema's leaf at the alias's path, reads and writes that path, and takes that leaf's conditions as well as its own. |
| `units` | `UnitScope` | none | The scene's outermost unit scope. Given, length fields read in the scopes the selected nodes share. |
| `kindLabel` | `(kind: string) => string` | the kind capitalized | The header's label for one node. |
| `emptyState` | `ReactNode` | `null` | Drawn when the selection is empty. |
| `marked` | `readonly string[]` | none | Rows to mark, by leaf key (`data.fill`), object field (`data.stroke.width`), or a top-level section's key. A change to the last one scrolls it into view, opening its tab. A path with no row of its own marks the row it lies in. |
| `onMark` | `(path: string, how: PrefSelectHow) => void` | none | A press or focus on a row, reported as `marked` names it. `how.toggle` is true with Cmd or Ctrl held. |
| `markHidden` | `boolean` | `false` | Draw what a `showIf` hides, dimmed under a `hidden` badge, rather than leaving it out. |
| `disabled`, `disabledReason`, `readOnly`, `readOnlyReason` | `HoldProps` | none | Holds for every control in the panel ([§11.1](01-the-ui-kit.md#holds-disabled-and-read-only)). |
| `className` | `string` | none | Added to the root's class. |

### What it shows

- **The header.** One node shows `kindLabel(kind)`. Several show `N selected` and a breakdown of their kinds in
  first-seen order with counts (`rect ×2 · text`, from ui's `kindBreakdown`).
- **The kind** of each node is `routeKind(routing, node.data, node)`; its schema is the properties entry of that
  name. Ids the scene does not hold are dropped from the selection before anything is read.
- **Several kinds show their intersection** by path and leaf kind, laid out as the first kind's sections and rows,
  keeping only leaves every kind gives the same meaning: they may be drawn differently, but never differ in a
  default, a bound, an option, or a field. A kind with no registered schema empties the intersection.
- **Conditions across nodes.** A `showIf` holds while it holds for any selected node; an `enableIf`, only while it
  holds for every one.
- **Mixed values.** A field reads one value when every node holds the same one, and `MIXED` otherwise
  (`sharedValue`); a node holding nothing and one holding `undefined` agree. A node holding nothing at a leaf's
  path reads as the leaf's `default` only where the leaf is `absentIsDefault`, else as unset.
- **A selection of locked nodes** (every node `scene.isLocked`) draws read-only, with the reason `Locked` unless
  `readOnlyReason` gives another.
- **Inherited paint.** A node with a parent is read with what an `'inherit'` paint on it takes from above
  (`paintAbove`).

### Unit scopes

Given `units`, every leaf is read through `prefLeafInUnitScopes` with the scopes `sceneSharedUnitScopes(scene,
ids, units)` answers: the run of unit scopes, outermost first, that every selected node sits in. A number leaf
whose `measure` is `'length'` and that names no `unit` of its own then shows and accepts that scope's unit. What is
typed is still stored in world units. Without `units`, or with nothing selected, leaves are drawn as written.

### What it writes

A leaf's key is a whole dotted node path. Only three kinds of path can be written; any other leaf that holds a
value is drawn but cannot save, and the panel warns once per kind and path in development.

| Path | Written through |
|---|---|
| `pose.…` | `scene.setPose`. |
| `data.…` | `scene.update(id, { data })`. Containers the path names are created on a node that holds no data. |
| `clip`, `clip.…`, `units`, `units.…` | `scene.setClip` or `scene.setUnits`: fields a node declares for its children. An edit to one field of a declared field the node does not hold is skipped, with a warning in development, since a part is no whole record. Key the whole field, or give the node one first. |

- **One batch per commit.** A committed edit writes every selected node in one `scene.batch` labeled
  `Edit <leaf name>`, so it is one undo entry. A locked node is passed over.
- **Each node from its own value.** The new value is derived per node from what that node holds at the path,
  bounded by the leaf (`minAt`, `maxAt`), so an offset or a bound applies to each node separately.
- **`settle`.** A node whose properties entry has a `settle` stores what `settle(next, prev)` answers for its
  `pose` and `data`, after a write to a declared field too.
- **Drafts.** A live control's in-between values are written untracked and remembered per leaf, with the nodes
  the first draft targeted; later drafts and the commit keep to those nodes whatever the selection does meanwhile.
  Before the commit's batch, the drafts are put back, so the batch records the change from what the document held.
  A part changed by something else since the last draft keeps that change.
- **Cancel and unmount.** Canceling a leaf's edit puts back what its drafts wrote over, on a node locked since as
  well. The panel unmounting cancels every edit in flight. A node deleted mid-edit is forgotten.
- **Reset** writes each leaf's stored reset value into every selected node, in one batch labeled `Reset <label>`.
  A leaf bounded by another is reset against that one as it stands, so the pass repeats until it changes nothing.
- **When a live control writes** (on every change, or only the value an edit settles on) and how long a typed
  field waits are the `params.panel` kit settings, read through ui's `useParamsPolicy('panel')`.

### Reading node values

| Name | Signature | Answers |
|---|---|---|
| `nodeValueAt` | `(node: AnyNode, path: string) => unknown` | The value at a dotted path of any depth (`pose.x`, `data.style.fill.paint.color`), or at a declared field (`clip`, `units.unit`). `undefined` for a bare `pose` or `data`, or where any step is missing or not an object; only own keys are followed. |
| `sharedNodeValue` | `(nodes: readonly AnyNode[], path: string, absent?: unknown) => unknown | Mixed` | The value every node holds at `path`, or `MIXED`. A node holding nothing there reads as `absent`. |
| `AnyNode` | type | A scene node of any data, layer, and pose; re-exported from `@weasel-js/core`. |

## `AnchorFields` { .react }

The anchors selected in path edit as numbers to read and type: their X and Y, and for a lone anchor each handle's
X and Y, or its angle and length. It reads and writes through core's `useAnchorFields()`, the canvas in scope's
(the one last pressed in, from chrome above several canvases), unless `fields` is given.

| Prop | Type | Default | Meaning |
|---|---|---|---|
| `accepts` | `Readonly<UnitTable>` | none | Units a person may type, each with its factor to document units: `{ pt: 1, in: 72, mm: 72 / 25.4 }`. Positions and lengths only. |
| `unit` | `ReactNode` | none | The suffix after each position and length. Angles show `°`. |
| `handleCoords` | `HandleCoords` | held by the panel | `'xy'` or `'polar'`. Given, the caller holds it. |
| `onHandleCoordsChange` | `(next: HandleCoords) => void` | none | The Handles toggle asking to change it. |
| `defaultHandleCoords` | `HandleCoords` | `'xy'` | The first value when the panel holds it. |
| `emptyState` | `ReactNode` | `null` | Drawn while no anchor is selected in path edit. |
| `fields` | `AnchorFieldsApi` | `useAnchorFields()` | The values and the writer, in place of the canvas in scope's. |
| `className` | `string` | none | Class on the `PropertyList`. |

- **Rows.** `X` and `Y`; then, when either handle applies, a Handles toggle (`X / Y` or `Angle / length`) and
  `In X`, `In Y`, `Out X`, `Out Y` or `In angle`, `In length`, `Out angle`, `Out length`. A field with no value
  key is left out.
- **Mixed.** `AnchorFieldsApi.values` holds `null` where the selected anchors differ; that field reads Mixed.
- **Writing.** Typing a number calls `write(field, { to })` and moves every selected anchor to it; `+=` or `-=`
  with an amount calls `write(field, { by })` and moves each by that much. `useAnchorFields` triggers the
  `setAnchorField` action, one undo step per entry; outside any canvas it answers `{}` and writes nothing.

## `CharacterOptions` { .react }

The strip of character controls for a text edit in progress: a `ToolOptionsBar` drawn from `CHARACTER_OPTIONS`,
taking a `RangeStyle` in and handing a `RunStylePatch` out. Whether a patch lands on the runs under a selection or
is armed for the next character typed is the caller's.

| Prop | Type | Meaning |
|---|---|---|
| `value` | `RangeStyle | null` | The styling shown; `MIXED` at a key where the range disagrees. Absent or `null` draws no controls, only `children`. |
| `onChange` | `(patch: RunStylePatch) => void` | Required. One call per completed edit. |
| `children` | `ReactNode` | Other tenants of the bar, such as loupe controls. |
| `className` | `string` | Added after `wzl-character-options`. |

Wire it to `useTextEdit`: `value` takes `effectiveStyle`, `onChange` takes `applyStyleToSelection`, and
`isCharacterChrome` goes in as `isEditorChrome`, so using the bar does not end the edit it styles.
`isCharacterChrome(el)` is true for an element inside a `wzl-character-options` bar or inside a kit popover one
of its controls or its `children` opened, which renders in a portal outside the bar and carries the bar's
`OverlayOwner` mark. An unrelated menu or dialog is not the bar's; a host that keeps the edit open through one adds
its own condition to `isEditorChrome`.

`CHARACTER_OPTIONS` is a `PrefGroup` named `Text`, keyed by `StyledRun` field so a host maps nothing:

| Key | Control | Default |
|---|---|---|
| `bold`, `italic`, `underline`, `strikethrough`, `overline` | Toggles in one row, `Character style` | `false` |
| `script` | Toggle of `super` and `sub`, clearable | none |
| `textTransform` | Toggle: `none`, `uppercase`, `lowercase`, `capitalize` | `'none'` |
| `fontVariantCaps` | Toggle: `normal`, `small-caps` | `'normal'` |
| `fontFamily` | `font-family` | none |
| `fontWeight` | `font-weight`, listed from the faces the family has | none |
| `fontSize` | Number, `min` 1, `step` 1 | 16 |
| `letterSpacing` | Number, `step` 0.1, short label `VA` | 0 |
| `baselineShift` | Number in percent, `step` 0.001, in ems of the inherited size | 0 |
| `fontScale` | Number in percent, `min` 0.01, `step` 0.001 | 1 |
| `fill` | Color with alpha | `'#000000'` |
| `noFill` | Toggle | `false` |

- **Not here:** a range's `stroke`, `rotate`, and `lang`. A host that edits them adds its own controls.
- **`noFill`** is the one key that is no run field: on, it patches `fill: null`; off, a solid fill of
  `CHARACTER_OPTIONS.children.fill.default`. Editing `fill` keeps the range's solid paint and changes its color.
- **A fill with no single color** (a gradient, a pattern, or a mixed range) marks `fill` mixed rather than showing
  a swatch; a mixed fill marks `noFill` mixed too. A solid paint's `opacity` is folded into the swatch's alpha.
- **Sizes.** `fontSize` and `letterSpacing` are `ScreenLength`s on a run; a `{ px }` size shows its pixel count
  and commits back as a plain number.
- **`script` is a preset** over `baselineShift` and `fontScale`. A range naming `script` and not them shows the
  preset's shift and scale, from `scriptMetricsFor` of its family and weight, or `SCRIPT_METRICS` when the range
  spans several families.

## `LastOperationPanel` { .react }

The last command run that has params, as a form: a `<section>` named and headed with the operation's label, a
close button, and a `PrefsForm` in `list` layout at the operation's values. A field change calls
`store.adjust({ [path]: value })`, which reruns the command in place as one undo entry; the close button calls
`store.dismiss()`. It renders nothing while there is no store or no operation.

| Prop | Type | Default | Meaning |
|---|---|---|---|
| `store` | `LastOperationStore | null` | the store of the actions tree in scope | Where the operation comes from. `null` renders nothing. |
| `closeLabel` | `string` | `'Close'` | The close button's accessible name. |
| `className` | `string` | none | Places the panel, which sets no position of its own. |

What is kept, what clears it, and adjusting are [§6.16](../06-editing/16-the-last-operation.md).

## Layer lists

`useSceneLayerList(options)` answers the props that put a scene in ui's `<LayerList>`
([§11.1](01-the-ui-kit.md#lists-trees-grids-and-the-layer-list)): `items`, `selectedIds`, `onSelectionChange`,
`onReorder`, `canMove`, `onVisibilityChange`, and `onLockChange` always, and `onRename` and `onRemove` when the
options allow them (`SceneLayerListProps`). It holds no state and rebuilds the rows on every call, since the scene
keeps its identity across a reorder.

| `UseSceneLayerListOptions` field | Type | Default | Meaning |
|---|---|---|---|
| `scene` | `Scene<TData, TLayer, TPose>` | required | The scene listed. |
| `selection` | `SelectionApi` | required | Read for the selected rows, written by a row click; its `adapterMethods` go into the default commit. |
| `itemFor` | `(node) => Omit<LayerListItem, 'id' | 'children'>` | required | A row's content: its label, a leading swatch or icon. `visible` and `locked` come from the node's own flags. |
| `rename` | `(node, label: string) => TData` | none | The data a rename writes. Given, rows are renamable; the scene keeps no name of its own. |
| `adapter` | `object` | the scene | What ops are dispatched against (`dispatchApplyBatch`). Absent, `scene.applyBatch` with `defaultCommitAdapter`. |
| `label` | `string` | `'Reorder'` | The reorder's history entry. |
| `annotations` | `SceneLayerListAnnotations` | none | How to show annotation layers. Absent, their nodes are left out of the list; the canvas still draws them. |

### Rows

- **Order.** A container's children nest under it, front-most at the top: the reverse of the scene's back-to-front
  order.
- **Pages.** The page run lists as the nodes it holds, not as a row of its own. A page is a `fixed` row labeled
  `pageName(page, index)` holding what is on it; pages are edited through the page API.
- **Selecting.** `selectedIds` is the selection's ids, plus the picked annotation. A click sets the selection to
  the clicked ids less annotations, annotation-layer rows, pages, and the page run (`withoutPageStructure`).

### Edits

Each handler is one history entry, through `adapter` or the scene.

| Handler | Ops | Entry label |
|---|---|---|
| `onReorder` | `reparent` for each node coming from another container, back to front, then `setChildOrder`, landing the dragged rows as one block in list order | `label` |
| `onVisibilityChange` | `setHidden` per node | `Show`, `Hide`, or `Show Only` for an Alt-click that went both ways |
| `onLockChange` | `setLocked` per node | `Lock`, `Unlock`, or `Lock Only` |
| `onRename` | `setData` to what `rename` answers | `Rename` |
| `onRemove` | `delete` of an annotation node; other rows are not removable | `Delete` |

- **A drop on the top level** keeps the nodes' parent when all came from one parent that is a root or the page run.
  Otherwise they go to the page run, or to the root when the run's `pageRun.pasteboard` is true.
- **A drop index** counts among the rows the drag left behind, front first; the page run's children count by their
  own rows beside the other roots.
- **An annotation layer's row** toggles the layer itself (`scene.setLayerVisible`, `scene.setLayerLocked`), which
  is no node and has no op. The layer setters and the node ops run in one `scene.batch`, so a toggle, layer rows
  included, is one entry.
- **A drop is refused** (`canMove`) when it would put a node under a parent on a higher layer than its own, which
  the scene refuses. A group or a page row holds `children` even when empty, so it still takes a drop.

### Annotation layers

Given `annotations`, each annotation layer (`isAnnotationLayer`) gets a row whose id is `ANNOTATION_LAYER_ROW`
(`'annotation-layer:'`) and the layer id, above the content rows. The row and its nodes are marked `nonPrinting`;
the row can be hidden and locked, never renamed, removed, or moved, and content rows become not removable.

| `SceneLayerListAnnotations` field | Meaning |
|---|---|
| `picked` | The picked annotation node, shown as a selected row. |
| `pick(id)` | Called when a click picks an annotation, leaving the content selection as it was; with `null` when the list's selection holds no annotation. Removing the picked node picks `null`. |
| `labelOf(layer)` | The layer row's label. Default: the layer id. |

An annotation node moves only within its own layer's row, and a content node never moves into one (`canMove`).

## `SceneGradientHandles` { .react }

On-canvas handles for the gradient or mesh in one node's `fill` or `stroke`. Its behavior, writing through
`setFill` or `setStroke` as one undo entry per drag, is [§6.4](../06-editing/04-style.md#scenegradienthandles).

| Prop | Type | Meaning |
|---|---|---|
| `scene` | `Scene<TData, TLayer, TPose>` | `TData` extends `PaintedNodeData` (`fill?`, `stroke?`, each a paint record, `'inherit'`, or `null`); `TPose` extends `RectPose`. |
| `containerRef` | `RefObject<HTMLElement | null>` | The canvas's own box, which the overlay is positioned in. |
| `nodeId` | `string | null | undefined` | The node edited, whatever the selection holds. |
| `slot` | `PaintSlot` | `'fill'` or `'stroke'`. |
| `view` | `View | (() => View)` | The viewport; a thunk is reread on every projection. |
| `className` | `string` | Passed to the handles. |

It renders nothing unless the slot holds a linear, radial, or conic gradient (`GradientHandles`) or a mesh
(`MeshHandles`). A drag keeps the paint in the units it is stored in: `'bounds'` is resolved onto the node's box
and every edit converted back with `paintToBoundsUnits`; `'local'` turns with the node; `'world'` goes through the
view alone; `'screen'`, as absent `units` is, is the surface's own pixels.

## `Rulers` { .react }

The chrome half of `createRulers` from `@weasel-js/guides`: rulers along the top and left of a canvas and a corner
box naming the unit they read in. The model's contribution, installed on the canvas, follows the view and takes the
drags that place guides ([§6.11](../06-editing/11-placement-aids.md#rulers)).

| Prop | Type | Meaning |
|---|---|---|
| `rulers` | `Rulers` from `@weasel-js/guides` | What `createRulers` returned, its contribution installed on the canvas. |
| `className` | `string` | Added to the root. |

- **Placement.** Put it in the canvas's positioned container. It covers the container and passes every pointer
  event through to the canvas; it is `aria-hidden` and carries the unit as `data-unit`.
- **What it reads.** It subscribes to `rulers` for the size and pointer and draws `rulers.layout()`; it renders
  nothing while that is `null`, before the first paint. A labeled tick crosses the whole strip, an unlabeled one
  0.35 of it, and the pointer's position shows as a line on each ruler.
- **It writes nothing.** Placing guides is the contribution's.

## `PlotDataPanel` { .react }

Authors a chart's data, any kind, from the kind's schema (`plotSchemaOf`): a row per field, then a subpanel per
table holding a grid whose rows can be added, removed, reordered, and opened onto the tables nested under them.

| Prop | Type | Default | Meaning |
|---|---|---|---|
| `data` | `PlotData` | required | The chart. |
| `onChange` | `(next: PlotData, label: string) => void` | required | The chart as an edit leaves it, and the edit's name for an undo entry. |
| `title` | `string` | `'Data'` | The panel's title. |
| `className` | `string` | none | On the `PropertyPanel`. |

- **The panel holds no copy.** It shows `data`; a change appears once the host passes the result back.
- **Unchanged edits are dropped.** An edit whose result is the same object as `data` calls nothing.
- **Errors.** A schema setter that throws leaves `data` as it was and shows the error's message under the fields,
  until the next edit or a different `data`.
- **Labels.** `Edit <field or column label>` in lowercase, `Add <item>`, `Remove <item>`, and
  `Reorder <table label>`.
- **Fields and cells** that do not apply (`applies` answers `false`) are left out. A value maps to a control by
  its `PlotValueType`: `number` (with `min`, `max`, `step`), `boolean`, `enum` (its options), `color`, or
  `string`. An `optional` value can be cleared, and an emptied optional string clears it; `readOnly` is passed on.
- **Rows keep their identity** through the panel's own inserts, removals, and moves, so what a row holds open
  follows its item. The order shifts only once `data` comes back as that edit made it; a change from elsewhere keeps
  row ids by position.
- **Rows of a table** are named by its `rowLabel`, else `<item> <n>`. The insert and remove buttons appear only
  where the table has `insert` and `remove`, and drag reordering only where it has `move`.

`PlotTableView` is one table as that grid, for a host laying out its own panel.

| `PlotTableViewProps` field | Type | Meaning |
|---|---|---|
| `data` | `PlotData` | The chart. |
| `table` | `PlotTable` | The table drawn. |
| `scope` | `PlotScope` | Row indices of the tables above, outermost first; `[]` at the top. A nested table shows its label as a heading. |
| `edit` | `(next: (data: PlotData) => PlotData, label: string) => void` | Proposes an edit and its name. |

## `kitIcons`

`kitIcons: readonly IconTable[]` is the icon tables of `@weasel-js/core`, `@weasel-js/editing`, the shapes
(`@weasel-js/icons/shapes`), `@weasel-js/paint-kinds`, and `@weasel-js/ui`, whole, in that order: what a registry
that serves every kit glyph registers, such as a workshop's or a test's
(`<IconRegistryProvider icons={kitIcons}>`). A package outside these, such as `@weasel-js/path-tools`, registers
its own table beside them. Importing it brings every glyph in those tables into a build, which a build that names
its glyphs avoids ([§11.4](04-icons.md#shipping-only-what-a-build-names)).

The package draws no glyphs of its own. Its generated `icons.gen.ts` scopes `icon` to the `ui-canvas` namespace
with no names, so every name it writes is qualified, such as `icon('core:bold')` in `CHARACTER_OPTIONS`.

## Read from

`packages/ui-canvas/package.json`, `README.md`, `vite.config.ts`, and in `packages/ui-canvas/src/`, `index.ts`,
`kitIcons.ts`, `icons.gen.ts`; `components/inspector/SelectionPanel/SelectionPanel.tsx`, `index.ts`,
`nodeModel.ts`, `declaredFields.ts`, `commitLeaf.ts`, `leafWrites.ts`, `scopes.ts`;
`components/inspector/AnchorFields/AnchorFields.tsx`; `components/inspector/CharacterOptions/CharacterOptions.tsx`,
`characterSchema.ts`; `components/LastOperationPanel/LastOperationPanel.tsx`;
`components/SceneLayerList/useSceneLayerList.ts`; `components/SceneGradientHandles/SceneGradientHandles.tsx`;
`components/Rulers/Rulers.tsx`; `components/PlotDataPanel/PlotDataPanel.tsx`, `PlotTableView.tsx`, `rowIds.ts`,
`valueControl.ts`; and the module stylesheets' class lists. Beside them: `scripts/vite-component-entries.ts`;
`packages/ui/src/components/PanelCells/model.ts` (`effectiveSections`, `nodeLeafValue`, `sharedValue`,
`kindBreakdown`) and `conditions.ts` (heads); `packages/ui/src/components/Prefs/hidden.tsx`, `commitPolicy.ts`, and
`useParamsPolicy.ts` (heads); `packages/ui/src/components/Disabled/Disabled.tsx` (`HoldProps`);
`packages/prefs/src/scopedUnit.ts` and `sources/prefsSource.ts` (`sharedReading`);
`packages/core/src/core/scene/NodeProperties.ts`, `unitScopes.ts` (`sceneSharedUnitScopes`), and `nodeGates.ts`
(`withoutPageStructure`); `packages/core/src/canvas/SceneCanvas/nodeTraits.ts` and `presetTraits.ts`;
`packages/core/src/domains/paths/useAnchorFields.ts`; `packages/geom/src/paths/anchorFields.ts`; and
`packages/icons/src/react/IconRegistryProvider.tsx` (2026-12-13).

Not yet covered here, and still to be read from the source: how ui's panel engine draws rows, tabs, and marks for
`SelectionPanel` (`packages/ui/src/components/PanelCells/panelSections.tsx`, `panelSource.ts`, `selection.tsx`);
and the `params.panel` settings' values and defaults (`packages/ui/src/components/Prefs/commitPolicy.ts`).
