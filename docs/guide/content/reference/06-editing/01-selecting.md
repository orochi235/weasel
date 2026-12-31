---
packages: [editing, core, kernel3d]
---

# 6.1 Selecting

**Selecting** is how input changes the selection: the select tool picks on a press, marquees on a drag across
empty canvas, and clears on a click there; the lasso selects inside a drawn loop; a double-click enters a group;
and select all and deselect answer Mod+A and Escape. Every one of these is an action bound to a gesture.

`@weasel-js/editing`'s root carries the select tool (`createSelectTool`, `useSelectTool`, `createPickerSelectTool`,
`usePickerSelectTool`, `SelectAdapter`, `UseSelectToolOptions`), the lasso tool (`createLassoTool`,
`useLassoTool`, `LASSO_TOOL_OPTIONS`, `UseLassoToolOptions`), the actions (`areaSelectAction`,
`lassoSelectAction`, `clearSelectionAction`, `selectAllAction`, `deselectAction`, `createEnterGroupAction`,
`createLeaveGroupAction`), the lasso behavior `selectFromLasso`, the group-entry entry
(`createGroupEntryContribution`, `useGroupEntryContribution`, `GROUP_ENTRY_ID`, `GROUP_LEAVE_PRESS_BINDING`),
`createAreaSelectContribution` and `AREA_SELECT_ID`, the target predicates `isBodyOffChrome` and
`isEmptyOffChrome`, and `SELECT_TOOLS`. `@weasel-js/editing/presets` carries the presets that install them;
`@weasel-js/editing/engine` carries the subset a host of another dimension needs ([below](#hosts-of-another-dimension)).
React is a required peer of editing (`>=18`); the `use…` hooks need it, and the `create…` forms and the actions
do not call it. The region deps' types (`AreaSelectDep`, `LassoSelectDep`, `LassoHitMode`) and the helpers the
actions share (`targetsOf`, `selectionFromHits`, `rangeAmong`, `centersBetween`, `pressTarget`) are core's.

What a press hits, slop, the pick index, and the region tests are [§5.16](../05-input/16-picking.md); the
selection as state (`SelectionApi`, click policy) is [§3.16](../03-the-scene/16-selection.md), and as a value
[§2.8](../02-foundations/08-selection-as-a-value.md). Tools are [§5.12](../05-input/12-tools.md), presets
[§5.14](../05-input/14-presets.md), and the selection's handles [§5.15](../05-input/15-affordances-and-chrome.md).
Groups, the entered-group store, and `pressTarget` are [§3.3](../03-the-scene/03-the-tree.md#entering-a-group);
nodes that consume their children are [§3.8](../03-the-scene/08-what-a-container-does-for-its-children.md).
Moving and transforming the selection is [§6.2](02-transforming.md), and 3D is
[§10.1](../10-other-spaces/01-3d.md). The guide teaches this in
[Chapter 8](../../08-selection-and-groups.md).

## The select tool

```ts
function createSelectTool<TNode extends { id: string }, TPose>(
  adapter: () => SelectAdapter<TNode, TPose>, options: () => UseSelectToolOptions<TPose>): Tool
function useSelectTool<TNode extends { id: string }, TPose>(
  adapter: SelectAdapter<TNode, TPose>, options: UseSelectToolOptions<TPose>): Tool
function createPickerSelectTool<TNode extends { id: string }, TPose>(
  adapter: () => SelectAdapter<TNode, TPose>,
  options: () => UseSelectToolOptions<TPose> & Required<Pick<UseSelectToolOptions<TPose>, 'pickEvery'>>): Tool
function usePickerSelectTool<TNode extends { id: string }, TPose>(
  adapter: SelectAdapter<TNode, TPose>,
  options: UseSelectToolOptions<TPose> & Required<Pick<UseSelectToolOptions<TPose>, 'pickEvery'>>): Tool
```

`createPickerSelectTool` is the tool over a picker the host supplies, with no 2D default. `createSelectTool` is
the same tool with the kit's adapter walk as `pickEvery` and the adapter's center range as `between`, each used
only where the option is omitted. The `create…` forms read both thunks at every press; the hooks wrap them for a
component's life, reading the latest `adapter` and `options` without rebuilding the tool.

`SelectAdapter` is `MoveAdapter & AreaSelectAdapter & LayerEnumerableAdapter` (core's adapter slices,
[§3.18](../03-the-scene/18-the-adapter.md)). The tool reads `getParent` and `getNode`; the z order is the one
`pickEvery` returns its hits in.

| Tool field | Value |
|---|---|
| `id`, key | `select`, V |
| `capabilities` | `['node.select']` |
| `cursor` | `'default'`. Mid-gesture cursors are the actions': the marquee's is `'crosshair'`. |
| `presentation` | label `Select`, icon `select`, group `select` |
| `actions` | `select.pick`, `select.deep`, `select.collapseDeferred` |
| `hookName` | `'useSelectTool'`, for both forms |

| Binding id | Gesture | Target | Modifiers | Action |
|---|---|---|---|---|
| `select.deep` | `pointerDown` | `isBodyOffChrome` | Mod and Alt required, Shift optional | `select.deep` |
| `select.pick` | `pointerDown` | `isBodyOffChrome` | any (`ANY_MODS`) | `select.pick` |
| `select.collapseDeferred` | `click` | `isBodyOffChrome` | any | `select.collapseDeferred` |
| `group.leave.press` | `pointerDown` | `isEmptyOffChrome` | any | `group.leave` |
| `select.marquee` | `drag` | `isEmptyOffChrome` | Shift optional | `areaSelect` |
| `select.clearOnClick` | `click` | `isEmptyOffChrome` | none | `clearSelection` |

- **`isBodyOffChrome`** passes a press with no affordance hit whose body class is not `'empty'`;
  **`isEmptyOffChrome`** one with no affordance hit whose body class is `'empty'`. Both are `hitPredicate`s
  ([§5.5](../05-input/05-bindings.md#target-predicates)). A press on a handle, a rotate ring, or an anchor is
  neither, so it falls through to whatever owns that chrome.
- **The body class is the dispatcher's `classifyTarget`** ([§5.6](../05-input/06-the-dispatcher.md)). Without one,
  `isBodyOffChrome` passes every press off chrome and `isEmptyOffChrome` none: the marquee, the clearing click,
  and leaving a group on a press never fire.
- **`select.deep` outranks `select.pick`** because a required modifier counts in specificity.
- **Moving, cloning, resizing, and rotating are not the tool's.** They are ambient bindings the `move`,
  `resize`, and `rotate` presets install (§6.2), live under any tool that leaves the drag unclaimed.

### Options

The picking options (`pickEvery`, `pickBest`, `leafPicking`, `pickTolerance`, `poseDescriptor`, `alphaOf`,
`layerIsPainted`, `layerRanks`, `getView`) are in [§5.16](../05-input/16-picking.md#custom-picking). The rest:

| `UseSelectToolOptions` field | Default | Meaning |
|---|---|---|
| `between` | `createSelectTool`: `centersBetween` over the adapter, with the same gates and planes as the default pick. `createPickerSelectTool`: none. | `(from, to) => readonly string[]`: the nodes a range from `from` to `to` covers. |
| `extendClickLocked` | none | `() => boolean`. While it returns true, a toggle or range press, or any press with Shift, leaves the node selection alone. |

`<SceneCanvas>` wires `extendClickLocked` to "a path's anchors are being edited", where Shift-click adds an anchor
to the anchor selection; a plain click still reselects, so clicking another node leaves the edit as usual. The
prop `selectTool` declares no such field.

### A press

`select.pick` runs on `pointerDown`, not `click`, so a pressed node highlights while the button is down and a drag
that follows starts from the updated selection. It does not consume the gesture: the same press goes on to open a
drag or make a click. In order:

1. **The hit.** `pickBest(world, alt, selection, viewId?)` when given, else the last of the ids `pickEvery`
   returns once any ancestor of another hit is dropped (`topmostOf` over the tree alone): their order is the
   view's paint order, layer ranks included, and the adapter's depth is not asked again. With no hit, nothing changes and any click a previous press held back is
   dropped.
2. **The target.** `pressTarget(tree, hit, entered)`: the outermost group above the hit below the entered group
   ([§3.3](../03-the-scene/03-the-tree.md#entering-a-group)).
3. **The intent.** `selection.intentOf(mods)` ([§3.16](../03-the-scene/16-selection.md#click-policy)); `'toggle'`
   and `'range'` extend the selection.
4. **Apply now, hold back, or neither** (below). Applying is `selection.applyClick(target, mods, between?)`, with
   `between` only for a range.

| The press | On the press | On release without a drag |
|---|---|---|
| Extend-click locked (`extendClickLocked`) | nothing | nothing |
| A toggle on a selected node | nothing | toggles it out |
| No extend, on a member of a selection of two or more | nothing | selects it alone |
| No extend, inside a selected group whose pose derives from its children | nothing | selects the target |
| Anything else | applies the click | nothing |

- **Holding back is what lets a press drag the set.** A press on a member of a multi-selection, or inside a
  selected group, may start a move of all of it; only a click without a drag spends the held click. A selected
  container with its own pose (one `isEnvelope` rejects) is a place its members sit, and a press picks the member
  out of it.
- **`select.collapseDeferred` spends the held click** on a click over a body, with the modifiers the press was
  classified with: a key pressed or released before the button comes up does not turn it into a toggle or a
  range. It declines when nothing is held, so ambient click bindings (`selectAnchor`) still run.
- **Held clicks are kept per selection,** so one tool installed in several canvases keeps each canvas's apart.

**`select.deep`** (Mod+Alt-press) selects the node under the point itself, past every group. It asks the picker
with `alt` false, drops any held click, and applies the click with only Shift read: with Shift, a toggle or range
as the selection reads Shift, the range taken inside the hit's parent. A locked extend-click changes nothing.

**Ranges.** The tool hands `applyClick` `rangeAmong(between, tree, level)`: `between` narrowed to what a press
inside `level` could select itself, so a range takes a group whole and stays inside an entered group. For
`select.pick` the level is the entered group. Without `between`, a range walks the selection's configured `order`, else the scene's paint order,
so it can take in ids not selected now; with neither, or with an end outside it, the press selects `[id]` alone.
`centersBetween(adapter, descriptor, gates?)` answers every node a pick can reach and its clips leave showing
whose box center lies in the box the two ends span, in paint order, and nothing when either end is unreachable.

## Marquee and lasso

Both are ongoing actions ([§5.7](../05-input/07-ongoing-actions.md)) that ask a dep for hits, take each hit at the
depth a click selects (the dep's `targetOf`, the outermost group above it that is not entered), and write the
selection through the dep with no undo entry. Which nodes a region takes (`'intersect'`, `'enclosed'`,
`'centers'`) is [§5.16](../05-input/16-picking.md#region-selects).

| | `areaSelectAction` | `lassoSelectAction` |
|---|---|---|
| `id` | `areaSelect` | `lassoSelect` |
| `requires` | `areaSelect`, `editAnchors`, `view` | `lassoSelect`, `view`, `kitSettings` |
| `eligible` | capability `node.select` | the same |
| `activeCursor` | `'crosshair'` | none |
| Handle | `kind: 'marquee'`, `autoPan: true` | `kind: 'lasso'`, `autoPan: true` |
| `overlay()` | `{ kind: 'marquee', start, current, shiftHeld }` | `{ kind: 'lasso', vertices, current, shiftHeld }` |
| Hit mode | always `'intersect'` | `params.mode`, default `'intersect'` |
| Bound by | the select tool's `select.marquee`; `createAreaSelectContribution` | the lasso tool's `lasso.drag` |

Rules both share:

- **They decline at the start** (an empty handle, so the drag goes to the next candidate) without their dep, or
  for a press that is not a finite point. The marquee also declines a press on an affordance whose kind starts
  `anchor:`, `controlIn:`, or `controlOut:`, and while a path's anchors are being edited, where an empty drag is
  the anchor marquee's.
- **`enabled` is always true.** A disabled reason would let a lower-ranked ambient binding take the drag.
- **Shift is read at the press.** Held, the hits are appended after the current selection, each id once
  (`selectionFromHits`); otherwise they replace it.
- **The release is a sample.** A release past the last move takes the region to where the pointer let go.
- **A click is a click.** A marquee with no extent on either axis, or a lasso with fewer than two vertices,
  clears the selection, or with Shift changes nothing. A marquee flat on one axis still selects what lies along it.
- **Cancel writes nothing,** and `overlay()` answers `null` once the gesture ends.
- **Only what the starting view paints is taken:** the view the drag began in is handed to the dep.

### The lasso

| Lasso param | Default | Meaning |
|---|---|---|
| `mode` | `'intersect'` | `LassoHitMode` of the action's own commit. |
| `minVertexSpacing` | 2 | Screen px, per axis at the current zoom; a move closer than this to the last vertex adds none. 0 records every sample. |

The binding's `opts.behaviors` are `LassoSelectBehavior`s ([§5.8](../05-input/08-behaviors.md)). They run over a
`LassoSelectGestureContext` whose `start` pose is `{ worldX, worldY, shiftHeld }`, whose
scratch holds the live vertex list, and whose adapter answers selection and hit tests from the `lassoSelect` dep.
Each move calls `onMove(ctx, { vertices, shiftHeld })`. At the commit, the first behavior whose `onEnd` answers
other than `undefined` decides: ops are applied in place of the default commit, and `null` aborts. A behavior's
ops are applied transiently too.

`selectFromLasso({ mode? })` is the default commit as a behavior, in its own `mode` (default `'intersect'`),
answering `setSelection` ops. A dep with no `hitTestLasso` is asked `hitTestArea` over the polygon's bounds,
whatever the mode, by the action and by `selectFromLasso` alike.

### The region deps

The `selectToolsOffered` preset's component sources both deps over the canvas's scene, with its alpha, reach,
and `targetOf`.

| Member | `AreaSelectDep` | `LassoSelectDep` |
|---|---|---|
| `hitTestArea(bounds: Rect, view?: PickingView)` | required: ids of the nodes `bounds` touches, skipping layers `view` does not paint | required: the fallback |
| `hitTestLasso?(polygon, mode, view?)` | | the polygon test; the closing edge is implicit, either winding |
| `targetOf?(id)` | the node selecting `id` selects; absent means `id` | the same |
| `getSelection()`, `setSelection(ids)` | read and replace the selection | the same |

A host of its own supplies these deps itself; kernel3d's `createAreaSelect3dDep` is one ([§5.16](../05-input/16-picking.md#custom-picking)).

### The lasso tool

```ts
function createLassoTool(options?: UseLassoToolOptions, spacing?: () => number | undefined): Tool
function useLassoTool(options?: UseLassoToolOptions): Tool
```

| Tool field | Value |
|---|---|
| `id`, key | `lasso`, L |
| `capabilities` | `['node.select']` |
| `cursor` | `'crosshair'` |
| `presentation` | label `Lasso`, icon `lasso`, group `select` |
| `options` | `LASSO_TOOL_OPTIONS`, its `mode` default replaced by `options.mode` |
| Binding | `lasso.drag`: a drag with no target filter, Shift optional, to `lassoSelect` |

| `UseLassoToolOptions` field | Default | Meaning |
|---|---|---|
| `mode` | `'intersect'` | The default of the tool's `mode` option, which reaches the action as `params.mode`. |
| `minVertexSpacing` | 2 | Passed as `params.minVertexSpacing`, read at each gesture. |
| `behaviors` | none | The binding's `LassoSelectBehavior`s. |
| `keybinding` | `{ key: 'L' }` | `null` omits it. |

`LASSO_TOOL_OPTIONS` is the tool's own options (`actionId: 'lassoSelect'`), not shared: a bar named "Lasso" with
one enum, `mode` ("Selects"): `intersect` "Touched", `enclosed` "Enclosed", `centers` "Centers". `createLassoTool`
reads the vertex spacing from its `spacing` thunk, by default `options.minVertexSpacing`; `useLassoTool` rebuilds
the tool when `behaviors`, `mode`, or `keybinding` change and reads the spacing live.

**A marquee under every tool.** `createAreaSelectContribution()` is an always-live entry, id `AREA_SELECT_ID`
(`'selection.areaSelect'`), binding a drag on `isEmptyOffChrome`, Shift optional, to `areaSelect` (binding id
`selection.areaSelect.drag`). No preset installs it; add it to a canvas's ambient list.

## Entering groups

Entering moves the boundary a press resolves at ([§3.3](../03-the-scene/03-the-tree.md#entering-a-group)). A node
can be entered when it is a group or consumes its children (`isEnterable`).

`createGroupEntryContribution(opts: EnterGroupOptions & LeaveGroupOptions): Contribution` is an always-live entry,
id `GROUP_ENTRY_ID` (`'group.entry'`), carrying both actions:

| Binding id | Spec | Action |
|---|---|---|
| `group.enter` | `doubleClick` on `isBodyOffChrome`, between gestures | `group.enter` |
| `group.leave.key` | Escape, between gestures, `yields` | `group.leave` |

The select tool adds the third, `GROUP_LEAVE_PRESS_BINDING`: a press on `isEmptyOffChrome`, any modifiers, to
`group.leave`. Leaving on a press is the select tool's alone, so under a drawing tool a press outside the group
draws into it. `useGroupEntryContribution(opts)` is the entry for a canvas's life, reading `opts` live.

| Option | Shape | Meaning |
|---|---|---|
| `pickHit` | `(world, viewId?) => string | null` | The node under the point, before any group above it, as the named view sees it. |
| `tree` | `PressTargetTree`, `{ getParent(id), getNode(id) }` | What `pressTarget` climbs. |
| `boxOf` | `(id, viewId?) => Rect | null` | A group's box as the view the press landed in draws it (the surface's, absent), for leaving on a press. |

- **`group.enter`** (`createEnterGroupAction`) looks at the double-click's press point. Where a select press there
  was recorded for the canvas's selection (`select.pick` and `select.deep` record the hit they took, null included,
  before the selection changes), it takes that hit; otherwise it asks `pickHit`. It climbs the hit with
  `pressTarget` and enters that node if it can be entered. Otherwise it declines, so the double-click goes on to
  text editing, path editing, and mode triggers. It requires `enteredGroup` and `selection`.
- **`group.leave`** (`createLeaveGroupAction`) requires `enteredGroup` and `editAnchors`. It declines with nothing
  entered, and while a path's anchors are being edited, so Escape leaves the edit first. On Escape it leaves one
  level. On a press it is enabled only when the entered group has a box that does not hold the point, and it
  leaves every entered group whose box does not hold the point, innermost first, stopping at one with no box.
  Each box is asked in the view the press was routed to, so a parallax plane or a stroke scaled by another
  camera is measured as that view draws it.
- **Entry follows the press that selected.** Whichever select tool made the press, the canvas's or a host's
  under a tools takeover, a double-click enters the group that press resolved, never one picked again over the
  selection it changed. The `select` preset's `pickHit` is the canvas's ordinary hit (`pick.bestIn`), asked only
  where no select press was recorded there, as under a drawing tool; it never calls `selectTool.pickBest`.

## Select all and deselect

| Action | `id` | Default binding | `requires` | Does |
|---|---|---|---|---|
| `selectAllAction` | `selectAll` | Mod+A, between gestures (`selectAll.key`) | `scene`, `selection`, `view`, `enteredGroup` | Selects every node the user can see and reach (below). |
| `deselectAction` | `deselect` | Escape, between gestures (`deselect.key`) | `selection`, `editAnchors` | Clears the selection. |
| `clearSelectionAction` | `clearSelection` | none | `selection`, `editAnchors` | Clears the selection; bound by the select tool to a click on empty canvas. |

**Select all** walks the scene's nodes in render order and keeps a node when:

- it is reachable inside the entered group (`reachableInGroup`), so inside a group it selects only what the
  group holds;
- a press on it would select it (`pressTarget` answers the node itself), so a group is selected alone, never
  beside its own members;
- its layer is not an annotation layer and the asking view paints it;
- it is not hidden, not locked, and not a page or the page run;
- if it is a group with children, the asking view draws something of it: a box of its own (`background` or
  `border`), or something under it at any depth.

A group kept brings all it holds, hidden members included, so Delete then removes those too.

With nothing kept, the selection is cleared. It reads `deps.scene`, so a host that sources no `scene` dep
gets nothing from it.

- **`deselect` declines with nothing selected,** so the Escape goes on to `tool.resetToDefault`
  ([§5.12](../05-input/12-tools.md#escapes-return-target)), and while a path's anchors are being edited, so it
  goes to `leavePathEdit`. It declares no `eligible`, so it runs in every mode. `group.leave` declines with
  nothing entered, so Escape leaves a group before it clears the selection.
- **`clearSelection` declines while a path's anchors are being edited,** so a click over empty canvas reaches
  `selectAnchor` instead. It is eligible under `node.select`.

## Presets

From `@weasel-js/editing/presets`; the full table is [§5.14](../05-input/14-presets.md#editings-presets).

| Preset | Brings |
|---|---|
| `selection` | The `selection` factory, `createSelection`; every preset below includes it. |
| `selectToolsOffered` (`toolkit:select`) | `select` and `lasso` offered by id: the select tool built with `createPickerSelectTool` over the canvas's pickers and `between`, with `selectTool.pickBest` and `extendClickLocked`, carrying `group.leave` over the canvas's view-aware `pick.boundsOf`, so its press outside an entered group leaves it without the `select` preset; the lasso from `toolOptions.lasso`. Its `toolActions` are `areaSelect`, `lassoSelect`, and `clearSelection`, and its component sources the region deps. |
| `selectTools` (`tools:select`) | Mounts `SELECT_TOOLS`, the set `select` and `lasso`. |
| `select` | `areaSelect`, `lassoSelect`, `clearSelection`, `selectTools`, and the group-entry entry. |
| `pick` | `select` and the selection's outline. |
| `selectAll` | `selectAll`. |
| `escape` | `deselect` and core's `cancelAllAction`. |

## Hosts of another dimension

`@weasel-js/editing/engine` is what a host of any dimension binds from editing, loading none of its 2D presets or
tools. It carries `ENGINE_STANDARD_ACTIONS`, `moveAction`, `insertAction`, `areaSelectAction`, `createSelection`,
`useSelection`, `createPickerSelectTool`, `usePickerSelectTool`, `createSelectionMoveContribution`,
`createGroupEntryContribution`, `useGroupEntryContribution`, `GROUP_ENTRY_ID`, and the types `UseSelectionOptions`,
`SelectAdapter`, `UseSelectToolOptions`, and `SelectionMoveOptions`.

`ENGINE_STANDARD_ACTIONS` is the kit-standard actions such a host registers, passed to core's `useActionSet`:
undo and redo; `areaSelect`, `lassoSelect`, `clearSelection`, and `selectAll`; move, clone, and transform again;
insert and its place, rotate, and reposition actions; the four nudges; duplicate, delete, group, and ungroup;
`deselect` and core's `cancelAllAction`. None loads the 2D stack; style, align, paths, clipboard, and ingest are
`useStandardActions`' alone.

A host building on it:

- **Supplies `pickEvery`** to `usePickerSelectTool`: in 3D, kernel3d's `createPickNearest`
  ([§5.16](../05-input/16-picking.md#custom-picking)). Without `between`, its ranges walk the selection's order.
- **Wires a `classifyTarget`** on its dispatcher that answers `'empty'` where `pickEvery` finds nothing, or a
  press there neither clears the selection nor starts a marquee.
- **Sources the deps** the actions require: `areaSelect` (kernel3d's `createAreaSelect3dDep`), `selection`,
  `enteredGroup`, and `scene` for select all.

labkit's `examples/3d-lab/SolidInstrument.tsx` builds a select tool this way.

## Read from

`packages/editing/src/tools/select/`: `useSelectTool.ts`, `usePickerSelectTool.ts`, `pressDecision.ts`,
`selectPick.ts`, `selectDeep.ts`, `collapseDeferred.ts`, `extendPressLocked.ts`, `groupEntry.ts`,
`selectionContributions.ts`, `adapterPointQuery.ts`, and `index.ts`; `packages/editing/src/actions/select/`
(`areaSelect.ts`, `clearSelection.ts`); `packages/editing/src/actions/lassoSelect/` (`action.ts`, `options.ts`,
`behaviors/selectFromLasso.ts`); `packages/editing/src/actions/group/enterGroup.ts`;
`packages/editing/src/actions/edit/selectAll.ts` and `deselect.ts`; `packages/editing/src/tools/lasso/useLassoTool.ts`;
`packages/editing/src/tools/toolSets.ts`; `packages/editing/src/deps/areaSelect.ts`, `lassoSelect.ts`, and
`presetDeps.tsx`; `packages/editing/src/presets/select.ts`, `selection.ts`, `tools.ts`, `edit.ts`, and
`composites.ts`; `packages/editing/src/presets.ts`, `engine.ts`, `engineStandardActions.ts`, and `index.ts`;
`packages/editing/package.json`; `packages/core/src/interactions/actions/depTypes/regionSelectDeps.ts` and
`hitSelection.ts`; `packages/core/src/canvas/hitTargets/selectRange.ts`, `centersBetween.ts`, and
`SceneCanvas/selectToolProps.ts` and `presetBuild.ts`; `packages/core/src/core/scene/posing/effectivePose.ts`
(`isEnvelope`); `packages/core/src/core/shapeKinds.ts` (2026-12-12).

Not yet covered here, and still to be read from the source: `pressSelects` and how `pressTarget` treats pages;
the `SelectRangeDep` that lets an action outside the select tool range as it does; how `<SceneCanvas>` sources
`ctx.pick.between`, `everyIn`, `bestIn`, and `targetOf`; and `createSelection`'s options (`UseSelectionOptions`).
