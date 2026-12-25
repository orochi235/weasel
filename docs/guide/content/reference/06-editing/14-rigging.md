---
packages: [rig, core]
---

# 6.14 Rigging

`@weasel-js/rig` ships two tools that edit a rig on a canvas. The **bone tool** draws and edits the skeleton a
node keeps in `data.skeleton`; the **weight tool** paints how much each joint moves the points of the paths under
that node, into each path's `data.skin`. Both write through ops, and each finished edit is one undo entry.

| Import | Carries | React |
|---|---|---|
| `@weasel-js/rig` | The tools (`useRigTools`, `useBoneTool`, `useWeightTool`, `RIG_TOOLS`, `rigOfSelection`); shared state (`createRigEditState`, `RigEditState`); placing a skeleton (`placedRig`, `PlacedRig`); the chrome (`createBoneOverlay`, `JOINT_RADIUS_PX`, `createWeightOverlay`, `POINT_RADIUS_PX`); the brush (`DEFAULT_WEIGHT_RADIUS_PX`, `WEIGHT_BRUSH_PARAMS`, `WEIGHT_TOOL_OPTIONS`, `WeightBrushParams`, `weighedPaths`, `WeighedPath`, `WeightEnv`); settings (`rigKitSettingsSchema`, `RigKitTargetSettings`); and `RigIconName`. | `react` (`>=18`), a required peer: the tool hooks are React, and the root imports them. |
| `@weasel-js/rig/icons` | `icons`, the package's `IconTable`: `rig:bone` and `rig:weight`. | None. |

Both paths peer on `@weasel-js/core` and `@weasel-js/geom`; the package depends on `@weasel-js/animator` for the
skeleton and skin edits. Its tier is `plugin`.

The skeleton and skin model (joints, posing, binding, how a skin deforms a path, `useRigNode`) is
[§8.7](../08-motion/07-rigs-and-skins.md). Nodes are [§3.2](../03-the-scene/02-nodes.md);
ops, [§3.12](../03-the-scene/12-changing-a-scene.md); undo entries,
[§3.13](../03-the-scene/13-history-on-a-scene.md). Actions are [§5.3](../05-input/03-actions.md); bindings,
[§5.5](../05-input/05-bindings.md); tools, tool sets, and tool options, [§5.12](../05-input/12-tools.md);
chrome, [§5.15](../05-input/15-affordances-and-chrome.md); capabilities and modes,
[§5.19](../05-input/19-modes-and-capabilities.md). Path edit, which carries a skin through anchor edits, is
[§6.8](08-paths.md); brush sizes shared across tools are
[§6.15](15-brushes-and-tool-options.md).

## Wiring { .react }

| Piece | Install | Brings |
|---|---|---|
| `useRigTools(options)` | `<SceneCanvas tools={…}>` | `{ bone, weight }`, a `Record<RigToolId, Tool>`, sharing one `RigEditState` and acting on the rig the selection names. |
| `RIG_TOOLS` | A toolbar or keymap | The `ToolSet<RigToolId>` `toolSet('rig', ['bone', 'weight'], { label: 'Rig' })`. `RigToolId` is `'bone' | 'weight'`. |
| `useRigNode({ …, painting: state })` | In core, beside the canvas | A live rig. Given the tools' `RigEditState` as `painting`, it binds a stroke's weights as they are painted, so the path bends under the brush. |

`useBoneTool` and `useWeightTool` build one tool each, for a host that wants only one or its own `rig` reader.

### `useRigTools` options

| `UseRigToolsOptions` field | Default | Meaning |
|---|---|---|
| `scene` | Required | The scene given to `<SceneCanvas>`. |
| `selection` | `scene.getSelection()` | The ids that name the rig, read each time a tool acts. |
| `rig` | | A fixed rig node, in place of the one `rigOfSelection` names. |
| `state` | The hook's own | The `RigEditState` both tools share. Hand the same one to `useRigNode` as `painting`. |
| `reachPx` | 10 (each tool's) | Screen px around a joint within which a press takes it. |
| `subscribe` | | Notified when `selection` or `rig` answers differently other than through the scene, so the overlays repaint. Not needed when both read only the scene. Keep it stable: a new function is taken as a new source, and repaints. |
| `descriptor` | `AUTO_POSE_DESCRIPTOR` | The pose descriptor the rig node's pose is read through to place its skeleton. Give the one handed to `useRigNode`. |

`selection`, `rig`, and `scene` are read through the latest render's values, so a new closure each render is
fine for those.

### Which node is the rig

`rigOfSelection(scene, ids)` answers the rig node for a selection:

- With exactly one id, the nearest of it and its ancestors whose `data.skeleton` exists.
- Failing that, the selected node itself, so a first bone can be drawn onto it; unless it is a path (its
  `data.path` exists), which answers `null`, since a rig weighs only the paths under it.
- With none or several selected, `null`.

With no rig node, both tools' actions are disabled (`NotApplicable`).

### Placing the skeleton

A rig node keeps its skeleton relative to its own pose: root joints are offset from the pose box's top-left
corner and turned, scaled, skewed, and mirrored with the node. The tools edit it in the scene's space.
`placedRig(scene, id, descriptor?)` answers a `PlacedRig`, `{ id, skeleton, descriptor? }`, the skeleton carried
through core's `placeSkeleton`; an empty skeleton (`{ joints: [] }`) for a node with none yet; or `null` when
`id` is `null` or names no node. Every write goes back through `unplaceSkeleton` with the same descriptor.
The placed skeleton's joints are the stored ones, with a `frame` saying where the node puts its roots. A node
flattened to a line or a point has no place to draw in, so `bone.shape` is disabled on it.

## Shared state

`RigEditState` is what the two tools share between gestures. `createRigEditState()` makes one with no joint
active and nothing painted. It extends core's `PaintedSkins`, which is what `useRigNode` reads as `painting`.

| Member | Meaning |
|---|---|
| `active()` | The **active joint**'s name, or `null`: the joint a bone is drawn from and the weight brush paints. |
| `activeRig?()` | The rig node the active joint was picked on, or `null` for a joint on whichever rig the tools act on. |
| `setActive(joint, rig?)` | Sets both; `rig` defaults to `null`, and is stored as `null` whenever `joint` is. Notifies only on a change. |
| `painted()` | Weights a stroke has painted and not yet written, by node (`ReadonlyMap<NodeId, Skin>`). Empty between strokes; a new map whenever they change. |
| `paint(next)` | Replaces the painted weights; `null` empties them. |
| `listen(fn)` | Hears a change of the active joint or the painted weights. Returns an unsubscribe. |

A tool treats the active joint as set only when it was picked on the rig it is acting on (or on no rig in
particular) and that rig's skeleton still names it. Selecting another rig leaves the state alone; the joint is
inactive there and active again on return.

## The bone tool

`useBoneTool(options)` draws and edits the skeleton in the rig node's `data.skeleton`.

| `defineTool` field | Value |
|---|---|
| `id` | `'bone'` |
| `capabilities` | `['rig.edit']` |
| `presentation` | `{ label: 'Bone', icon: icon('bone'), group: 'shape' }` |
| `cursor` | `'crosshair'` |
| `keybinding` | `{ key: 'J' }` |
| `onDeactivate` | Drops a drag's live skeleton. |

| `UseBoneToolOptions` field | Default | Meaning |
|---|---|---|
| `scene` | Required | |
| `rig` | Required | `() => NodeId | null`: the node whose data holds the skeleton, or will. `null` leaves nothing to edit. |
| `state` | The tool's own | Share it with the weight tool so both act on one joint. |
| `keybinding` | `{ key: 'J' }` | A `ToolKeybinding`, or `null` for none. |
| `reachPx` | 10 | Screen px around a joint within which a press takes it. |
| `subscribe` | | As in `useRigTools`. |
| `descriptor` | `AUTO_POSE_DESCRIPTOR` | As in `useRigTools`. |

| Binding id | Gesture | Action |
|---|---|---|
| `bone.pick` | `click`, Shift and Alt optional | `bone.pick` |
| `bone.shape` | `drag`, Shift and Alt optional | `bone.shape` |
| `bone.remove` | `key` Delete or Backspace | `bone.remove` |
| `bone.deselect` | `key` Escape | `bone.deselect` |

Every action is `eligible: { capability: 'rig.edit' }`.

| Action | Timing | Requires | Enabled | Does | Undo label |
|---|---|---|---|---|---|
| `bone.shape` ("Bone — move a joint or draw a bone") | ongoing | `view`, `operands`, `applyOps` | A rig node | A press on a joint drags it, the joints under it following. A press anywhere else draws a bone: a new joint at the press under the active joint, which the drag then moves; with no active joint, a root joint at the press first and the new joint under it. The joint dragged becomes the active one. | `'Move joint'`, `'Add bone'` |
| `bone.pick` ("Bone — pick the active joint") | immediate | `view` | A rig node | Makes the joint under the click's `press` active, or clears the active joint when none is under it. | None |
| `bone.remove` ("Bone — remove the active joint") | immediate | `operands`, `applyOps` | An active joint | Removes it and every joint under it, and makes its parent active (none for a root). | `'Remove joint'` |
| `bone.deselect` ("Bone — clear the active joint") | immediate | none | An active joint | Clears the active joint. | None |

Rules that bite:

- **A press finds the nearest joint** within `reachPx` on screen, each axis scaled by the view's scale
  magnitude, so the reach holds under a zoom or an uneven scale.
- **A drag that does not move commits nothing.** On a joint it leaves that joint active. Off a joint it adds no
  bone and puts the active joint back as it was; so does a cancel.
- **A drag moves by the pointer's world offset** from the press, not to the pointer, so a joint grabbed off
  center does not jump.
- **New joints are named** by animator's `addJoint`: the first of `joint`, `joint2`, `joint3`, … not in use.
- **Delete falls through when nothing is active.** `bone.remove` is disabled with no active joint, so Delete
  reaches the canvas's ambient `delete`.
- **While a drag runs**, the tool draws the drag's skeleton in place of the document's; the scene is written
  once, on release.

### What one edit writes

Each edit is one `commitOps` call, so one undo entry, made through the consumer's `applyOps` when there is one.
It holds a `setData` op on the rig node replacing `data.skeleton` (the rest of `data` spread through). A removal
also writes a `setData` op on each node `rigMembersOf` the rig node answers whose `data.skin` weighs a removed
joint (animator's `dropSkinJoints` takes its weights out) or whose `data.joint` names one (the key is deleted).
A point only the removed joints weighed goes wholly to the removed joint's parent, the `heir`, so it moves with the
rest of the shape; removing a root leaves such points unweighted, at rest.
`rigMembersOf` walks every node under the rig, depth first, but not into a node with a `skeleton` of its own,
which is another rig's.

## The weight tool

`useWeightTool(options)` paints how much the active joint weighs each point of the paths under the rig node,
into their `data.skin`. A **point** is a coordinate pair of the path as a polygon (animator's `toSkinPolygon`):
anchors and curve handles alike, and a rect's four corners.

| `defineTool` field | Value |
|---|---|
| `id` | `'weight'` |
| `capabilities` | `['rig.edit']` |
| `presentation` | `{ label: 'Weight', icon: icon('weight'), group: 'shape' }` |
| `cursor` | `'crosshair'`; where a drag would paint (a joint is active), `weight.paint`'s cursor, the brush ring |
| `keybinding` | `{ key: 'W' }` |
| `options` | `WEIGHT_TOOL_OPTIONS`, with `share` laid over it by `shareToolOptions` |
| `onDeactivate` | Empties the painted weights. |

`UseWeightToolOptions` has the bone tool's fields, with `keybinding` defaulting to `{ key: 'W' }` and `reachPx`
the reach for picking a joint by click, plus:

| Field | Default | Meaning |
|---|---|---|
| `share` | | A `ToolOptionShare` laid over the options' own. `{ radiusPx: BRUSH_SIZE_PX }` (`@weasel-js/brush`) gives the brush the size every brush naming that key shares. Keep it stable across renders. |

| Binding id | Gesture | Action |
|---|---|---|
| `weight.dab` | `click`, Shift and Alt optional | `weight.dab` |
| `weight.paint` | `drag`, Shift and Alt optional | `weight.paint` |

| Action | Timing | Requires | Enabled | Does |
|---|---|---|---|---|
| `weight.paint` ("Weight — paint the active joint's weights") | ongoing | `view`, `operands`, `applyOps` | An active joint | A stroke of the round brush, from the press to each pointer sample. Declares `params: WEIGHT_BRUSH_PARAMS`, and a `cursor` of `brushRing(radiusPx)` (cursor's ring in screen px) that the hover shows and the stroke keeps, following the radius. |
| `weight.dab` ("Weight — pick a joint, or dab its weight") | immediate | `view`, `operands`, `applyOps` | A rig node | A click within `reachPx` of a joint makes it active and paints nothing. Elsewhere, with a joint active, one dab at the click's `press`, committed at once; with none active, nothing. |

Both are undone as one entry labeled `'Paint weights'`.

### The brush

| Rule | |
|---|---|
| **Falloff** | A point inside the radius is pulled toward `1 − d / r` (adding) or `d / r` (removing), `d` its distance from the brush; neither mode moves a point the other way. Outside the radius, untouched. This is animator's `brushWeights`. |
| **Screen units** | The radius is in screen px. Points and the brush are compared after scaling each axis by the view's scale magnitude, so the reach matches the ring drawn under an uneven scale. |
| **Swept** | Each sample after the first measures distance to the segment from the previous sample, so a fast stroke covers the ground between samples. |
| **Shares, not raw weights** | A point's current value is the active joint's share of it as the skin applies (`jointShares`): its weight over the sum of the point's positive weights. |
| **Other joints give way** | animator's `setJointWeights` sets the joint's weight and scales the point's other positive weights to share what is left. If no other joint weighs the point and there is no heir, a positive weight binds the point wholly to the brushed joint, and zero leaves it unweighted and at rest. |
| **Alt removes** | Alt held lowers the weight instead, read on each sample. A point only the brushed joint weighs is handed, as its weight falls, to that joint's parent (the `heir`), so it follows the parent. A root joint has no heir. |
| **Size mid-stroke** | The radius is read again on each sample from the action's params, so `[`, `]`, or Shift+wheel during a stroke changes it. |
| **Empty joints drop** | A joint left weighing no point of a skin is dropped from it. |

### What one stroke writes

While a stroke runs, its weights live in `state.painted()`, not the scene, and the overlay and a `useRigNode`
given the same state as `painting` read them from there. On release, one `commitOps` call writes a `setData` op
per painted node, replacing `data.skin` (the rest of `data` spread through), as one undo entry, and empties
`painted()`. A cancel empties `painted()` and writes nothing. A `weight.dab` does the same for a single dab.
A path's `data.skin` is created by the first stroke that reaches it.

### Options

`WEIGHT_TOOL_OPTIONS` is the tool's `ToolOptionsSpec`:

| Field | Value |
|---|---|
| `actionId` | `['weight.paint', 'weight.dab']`: a drag and a click's dab read the same size. |
| `prefs` | `WEIGHT_BRUSH_PARAMS` |
| `size` | `{ option: 'radiusPx', times: 1.25 }`: `[` and `]` divide and multiply the radius by 1.25, and so does Shift+wheel. |

`WEIGHT_BRUSH_PARAMS` is a prefs group titled `'Weight brush'` with one leaf, `radiusPx`, labeled `'Size'`:

| Leaf | Default | Bounds | Control |
|---|---|---|---|
| `radiusPx` | `DEFAULT_WEIGHT_RADIUS_PX` (24) | 2 to 400, step 1, `PX_UNIT` | Slider |

`WeightBrushParams` is `{ radiusPx?: number }`. A radius that is not a finite number above 0 reads as
`DEFAULT_WEIGHT_RADIUS_PX`. The package augments routing's `ActionParamSchema` with `'bone.pick'` (`press`),
`'weight.paint'` (`WeightBrushParams`), and `'weight.dab'` (`WeightBrushParams` plus `press` and `mods`), so
bindings and tunings naming these actions are typed.

## Chrome

Both tools draw screen-space render layers through their `overlay`, at a constant size at any zoom. The bone
tool draws one; the weight tool draws the points, then the skeleton over them.

| Layer id | Tool | Label | Draws |
|---|---|---|---|
| `bone-tool-skeleton` | bone | `'Bones'` | The skeleton: the drag's while one runs, else the document's. |
| `weight-tool-points` | weight | `'Weights'` | A dot on every point of every path the rig binds, painted weights in place of the document's. |
| `weight-tool-skeleton` | weight | `'Bones'` | The document's skeleton. |

`createBoneOverlay(source)` answers a `RenderLayer` drawing a line from each joint to its parent (`#4f9cf7`,
2 px) and a ring on each joint (1.5 px in the same blue), filled blue for the active joint and white for the
rest. `source` is `{ id, skeleton(), active(), subscribe(fn), jointRadiusPx?() }`; the skeleton is in the
scene's space, and the radius, read each frame, defaults to `JOINT_RADIUS_PX` (4.5).

`createWeightOverlay(source)` answers one drawing each point as a dot with a 1 px `#10161d` rim, its fill mixed
from `#1f6f8b` (no share of the active joint) to `#ff8a3d` (all of it), or gray `#8a94a3` with no joint active.
`source` is `{ id, paths(), active(), subscribe(fn), pointRadiusPx?() }`; the radius defaults to
`POINT_RADIUS_PX` (3.5).

`weighedPaths(env)` is what the weight layer draws: for each node `rigMembersOf` the rig answers that holds a
`data.path`, a `WeighedPath` (`{ id, path, skin }`), `path` the node's path carried through its pose as a polygon
and `skin` the painted weights for it, else its `data.skin`, else `{}`. `env` needs `scene()`, `placed()`, and
`painted()` from a `WeightEnv`.

### Settings

`rigKitSettingsSchema` is a prefs group titled `'Rig'` whose `targets` group holds the overlays' dot sizes, at the
kit settings paths the tools read ([§12.3](../12-settings/03-kit-settings.md)). The package augments
`KitTargetSettings` with `RigKitTargetSettings`, its values.

| Path | Label | Default | Bounds |
|---|---|---|---|
| `targets.boneJointRadiusPx` | `'Bone joint dot'` | `JOINT_RADIUS_PX` (4.5) | 1 to 16, step 0.5, `PX_UNIT` |
| `targets.weightPointRadiusPx` | `'Weight point dot'` | `POINT_RADIUS_PX` (3.5) | 1 to 16, step 0.5, `PX_UNIT` |

The overlays repaint when a kit setting changes, when the shared state does, and on the `subscribe` given.

## Read from

`packages/rig/package.json`; `packages/rig/src/`: `index.ts`, `useRigTools.ts`, `toolSets.ts`, `kitSettings.ts`,
`actionParamSchema.ts`, `icons.gen.ts`, `icons.table.ts`, `bone/useBoneTool.ts`, `bone/boneActions.ts`,
`bone/boneOverlay.ts`, `bone/placedRig.ts`, `bone/rigEditState.ts`, `bone/liveSubscribe.ts`,
`weight/useWeightTool.ts`, `weight/weightActions.ts`, and `weight/weightOverlay.ts`; in core,
`animation/rig/rigNode.ts` (`RigNodeData`, `PaintedSkins`, `placeSkeleton`, `unplaceSkeleton`, `rigMembersOf`,
`UseRigNodeOptions`), `animation/rig/skinBinding.ts` (`dataRestPath`), and
`interactions/actions/defaultCommitAdapter.ts` (`commitOps`); in animator, `rig/skeletonEdits.ts`,
`rig/weightEdits.ts`, `rig/skin.ts`, and `rig/types.ts`; in routing, `tools/toolOptions.ts`; in cursor,
`brushRing.ts` (2026-12-13).
