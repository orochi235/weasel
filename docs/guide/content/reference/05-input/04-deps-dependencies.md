---
packages: [routing, core]
---

# 5.4 Deps (dependencies)

A **dep** is a piece of live state an action asks for by name. An action lists the names it reads in
`requires` (`requires: ['scene', 'operands', 'applyOps']`), and each time it runs, the names are resolved
against a **dep registry** into an `ActionDeps` bag. The registry holds **dep sources**: thunks keyed by name,
read when the bag is built, so an action never holds on to stale state. `DepSchema` is the typed table of
names and the value each resolves to; every package that supplies a dep merges its entry in.

The registry, its types, and `createActionDeps` come from `@weasel-js/routing`, which needs no React:
`createDepRegistry`, `rankedDepRegistry`, `DepSchema`, `DepName`, `DepRegistry`, `DepSource`,
`DepRegisterOptions`, and `DepListing`. The provider and hooks come from `@weasel-js/routing/react`:
`DepRegistryProvider`, `DepRank`, `useDepRegistry`, `useOptionalDepRegistry`, `useDepSource`, and the type
`DepNode`. React is routing's optional peer (`>=18`). `@weasel-js/core` re-exports from its root
`DepRegistryProvider`, `useDepRegistry`, `useOptionalDepRegistry`, `useDepSource`, `createDepRegistry`,
`createActionDeps`, and the types `DepSchema`, `DepName`, `DepRegistry`, `DepListing`, `DepSource`, and
`ActionDeps`, but not `DepRank` or `rankedDepRegistry`. Core's root also adds `useStandardDeps`,
`useLiveOperands`, `createOperandList`, `usePoseDescriptorDepSource`, and `useTransformFollower`, all React
but `createOperandList`; the value types of the deps any host sources (`ViewApi`, `InsertDep`, `LayoutDep`,
and the rest) are also on `@weasel-js/core/engine`. React is a required peer of core.

How an action reads its deps (`requires`, `ActionDeps` on `run` and in `InvocationCtx`) is
[§5.3](03-actions.md). The `view` and `rootView` deps inside a view are
[§4.8](../04-drawing/08-views-within-a-canvas-and-parallax.md). The nested registries a canvas, an
`<InputScope>`, and a `<Yoke>` mount are [§5.10](10-input-scopes.md); a contribution's `deps`
are [§5.13](13-contributions.md); the dispatcher that builds the bag for a gesture is
[§5.6](06-the-dispatcher.md); presets, which mount some of the kit's sources, are
[§5.14](14-presets.md).

## `DepSchema` and `DepName`

`DepSchema` is an interface declared in `@weasel-js/routing`'s barrel and extended by declaration merging.
`DepName` is `keyof DepSchema`: every name anything in the program has merged in. `Action.requires`,
`DepRegistry.register` and `get`, `useDepSource`, and `ContributionDeps` are all keyed on it.

```ts
declare module '@weasel-js/routing' {
  interface DepSchema {
    recording?: RecordingSession;
  }
}
```

That is replay's entry (`packages/replay/src/depSchemaAugmentation.ts`). Rules that bite:

- **Augment `'@weasel-js/routing'`, never `'@weasel-js/core'`**, even where `DepSchema` is imported from core's
  re-export. An augmentation aimed at a module that re-exports the interface merges into a copy of it, and
  which copy a reference sees depends on the order files enter the program, so entries go missing in one
  program and not another.
- **An entry is optional (`?`) unless every host sources it.** `ActionDeps` is `Partial<DepSchema>` either way,
  so an action guards every read.
- **An entry erases what it cannot name.** `scene` is `Scene<unknown, string, unknown>`; an action needing its
  own types casts (`deps.scene as Scene<MyData, MyLayer, MyPose>`). `resizePolicy` names no pose at all: its
  constraints are typed on `Bounds`, the box a resize shapes whatever the pose, so they need no cast.
- An augmentation that stops merging still compiles. Replay's file pins it with a typed constant,
  `const _merged: import('@weasel-js/routing').DepName = 'recording'`, which fails when the key is missing.

## The registry

`DepRegistry` is the interface every registry meets. `createDepRegistry()` returns a stock one with no parent:
what `<DepRegistryProvider>` mounts, and what a dispatcher driven without React uses.

| `DepRegistry` member | Shape | Does |
|---|---|---|
| `register(name, source, options?)` | `<K extends DepName>(K, DepSource<K>, DepRegisterOptions?) => () => void` | Adds a live source for `name` over any already there of its rank or lower, and under any ranked higher. Returns the release. |
| `get(name)` | `<K>(K) => DepSchema[K] | undefined` | Reads the live source now; `undefined` when none answers. |
| `subscribe?(listener)` | `(() => void) => () => void` | Hears that an answer may have changed: a source registered or released anywhere in the tree, or `changed` called. |
| `changed?()` | `() => void` | Says a source's value changed. A source is a thunk, so only its owner knows; chrome showing an action's `enabled` or `active` state reads again on this. |
| `list?()` | `() => readonly DepListing[]` | Every name a `get` here would answer, sorted, for inspection. |
| `reflection?` | `Reflection<DepSource<DepName>>` | The sources registered at this registry itself, none from the scopes above. |

A hand-built registry may leave out every optional member; one whose answers never change leaves out
`subscribe` and `changed`.

| Type | Shape |
|---|---|
| `DepSource<K>` | `(below: () => DepSchema[K] | undefined) => DepSchema[K]` |
| `DepRegisterOptions` | `{ rank?: number }`, default `0` |
| `DepListing` | `{ name, depth, stacked }`: `depth` is how many scopes above the asking one the live source sits (`0` for its own); `stacked` is how many sources that scope holds under the name, the live one included. |

**Stacking.** Sources under one name in one scope stack by rank, then by age, newest on top: a higher tier stays
over the lower ones whatever order they mounted in. Releasing a source restores the one beneath it, and a
release takes out its own entry wherever it now sits, so a displaced source leaving does not disturb the one
above it.

**`below`.** A source is called with `below`, which reads the source it displaced: the next one under it in its
own scope, then the live source of each scope further out. A source can handle part of a dep and hand the rest
on, or extend what is beneath (`useTransformFollower` appends its follower to `below() ?? []`).

**Nesting.** `DepNode` is one node of the dep tree: the sources registered at it, over its parent's. A `get`
walks from the node a read starts at out to the root and answers from the first scope holding a source. Which
node a read starts at, and why a canvas's scope answers for itself while a root or a yoke reads through its
active child, is [§5.10](10-input-scopes.md).

**Ranks.** `rankedDepRegistry(registry, rank)` returns `registry` with every registration made through it
joining at `rank` unless it names its own; it reads, lists, and nests as `registry` does. A scope mounted under
it ranks its own sources afresh, since ranks order the sources of one scope. `<DepRank rank>` puts such a registry in context for its subtree.

## Building the bag

`createActionDeps(action, depRegistry)` calls `get` once for each name in `action.requires` and returns the bag.
The dispatcher calls it for a gesture, and the actions registry for `trigger`, `begin`, `preview`, and menu rows,
so a bag holds what each source answered at that moment. An ongoing action is handed the bag on `start` only
([§5.3](03-actions.md#invocationctx)).

`ActionDeps` extends `Partial<DepSchema>` with a `[k: string]: unknown` index: a name is absent when no source
answers it, and a name nothing has declared passes through as `unknown`.

In development builds the bag is a proxy, and reading a name the action did not list in `requires` logs a
warning and then throws, so the gesture fails visibly instead of running without the dep. Members that
serializers, test matchers, React, and promise checks probe (`then`, `toJSON`, `$$typeof`, `asymmetricMatch`,
`nodeType`, and `Object.prototype`'s own) are exempt. Production builds return the plain object.

## Dep sources { .react }

| Name | Does |
|---|---|
| `<DepRegistryProvider>` | Mounts a root registry (`createDepRegistry`) for its subtree. |
| `useDepRegistry()` | The registry in scope. Throws outside a provider or a scope. |
| `useOptionalDepRegistry()` | The same, or `null` with none in scope. |
| `useDepSource(name, source)` | Registers `source` under `name` for the component's lifetime. |
| `<DepRank rank>` | Every source registered beneath it joins at `rank`, unless a nearer `<DepRank>` or the registration names another. |

`useDepSource` reads `source` through a ref, so a new closure each render is fine: the latest is called at
dispatch. It registers in an effect and re-registers only when `name` or the registry changes. It throws where
`useDepRegistry` does. `<SceneCanvas>` mounts an `<InputScope>`, so a component inside a canvas has a registry
without a provider of its own; outside every provider the scope's node is itself a root.

A source registered from an effect is live only after the effect runs, and in effect order, so a parent's
registration lands after its children's and covers theirs at the same rank. Ranks are how a canvas avoids
depending on that order (next section).

`useStandardDeps(deps)` (core) publishes each of `StandardDeps` (`selection`, `operands`, `view`, `scene`,
`history`, `activeTool`) under its name, each reading the latest value at dispatch. A key left out reads
`below()`. `activeTool` falls back to the active-tool context and then `below()`; `operands` falls back to
`below()` and then to the registry's `selection`, whoever sources it. It calls `changed` whenever the scene,
the history, or the selection's `current` changes. It does nothing with no registry in scope.
`useStandardActions` (editing) wraps it ([§5.3](03-actions.md#standard-actions)).

`useLiveOperands()` (core) returns an `OperandsDep` that reads the registry's `operands` on every call: empty,
and taking nothing, while none answers. A source that acts on the operands holds this rather than a snapshot.

## What a canvas publishes

`<SceneCanvas>` registers three tiers of sources in its scope. Its own hooks register at rank 0; the
components its presets mount register under `<DepRank rank={1}>`; its children render under
`<DepRank rank={2}>`. So **a child of the canvas overrides any canvas or preset source** of the same name,
whichever mounted first, and a preset's source overrides the canvas's.

Routing's own entries, declared in `packages/routing/src/index.ts`:

| Dep | Shape | Sourced by |
|---|---|---|
| `activeTool` | `ActiveToolContextValue`: `active`, `hotkeyStack`, `setActive(id)`, `pushHotkey(id)` | `useStandardDeps` |
| `toolOptionValues?` | `ToolOptionValues`: the tools' option values (`ToolDef.options`). Absent, every option is its default. | The canvas at rank 1: `<SceneCanvas toolOptionValues>`, else a store published with `useToolOptionValues`, else one held in memory |
| `menuHost?` | `MenuHost` of the `ActionsProvider` in scope | The canvas |
| `dispatchTrace?` | `DispatchTrace` | The gesture dispatcher hook |
| `ruleCtx?` | `() => RuleCtx | undefined`: what `eligible` is evaluated against outside dispatch | The gesture dispatcher hook, when given `getRuleCtx` |
| `keymaps?` | `KeymapStack`: the keymaps open on the canvas | The gesture dispatcher hook |
| `selectionSnapshot?` | `SelectionSnapshotDep` (`{ take(): () => void }`) | The canvas |
| `modeDefaultTool?` | `() => string | null`: the active mode's `defaultTool` | The canvas |

Core's entries any host sources, declared in `packages/core/src/interactions/actions/depTypes/engineDeps.ts`. Each dep
whose subject has its own section gets its shape here and the rest there.

| Dep | Shape | Sourced by |
|---|---|---|
| `selection` | `SelectionApi`: `current`, `get`, `set`, `add`, `remove`, `toggle`, `clear`, `contains`, `applyClick`; [§3.16](../03-the-scene/16-selection.md) | The canvas |
| `operands` | `OperandsDep` (`get()`, `set(ids)`): the ids an edit acts on. Every editing action reads this, not `selection`. | The canvas, falling back to `selection` |
| `scene` | `Scene<unknown, string, unknown>` | The canvas |
| `history` | `History` bound to the scene; [§3.13](../03-the-scene/13-history-on-a-scene.md) | The canvas |
| `view` | `ViewApi`: `get`, `set`, and optional `viewFor`, `plane`, `planeOf`, `recenter`, `contentBounds`, `hostSize`, `animate`, `stopAnimation`, `animationTarget`, `decay`, `stopDecay`, `layerIsPainted`, `layerRanks` | The canvas; a view overlays it ([§4.8](../04-drawing/08-views-within-a-canvas-and-parallax.md)) |
| `rootView` | `ViewApi`: the surface's own camera, unchanged inside a view | The canvas |
| `pointer?` | `PointerContextValue`: where the pointer is, in which view | The canvas |
| `longPress?` | `LongPressState` | The canvas |
| `heldModifiers?` | `HeldModifiers`: the modifier keys held, between gestures too, and when they change | The canvas |
| `worldToClient?` | `(x, y) => { x, y } | null`: viewport point of a world point, `null` before mount | The canvas |
| `enteredGroup?` | `EnteredGroupApi`: the group the user has entered. Absent means inside none. | The canvas |
| `selectRange?` | `SelectRangeDep`: what a range click covers | The canvas |
| `nodeAtPoint?` | `NodeAtPointDep`: topmost node at a world point | The canvas |
| `colorAt?` | `ColorAtDep`: the color under a screen point | The canvas |
| `areaSelect` | `AreaSelectDep`: `hitTestArea(bounds, view?)`, `targetOf?`, `getSelection`, `setSelection` | editing's `selectToolsOfferedPreset` |
| `lassoSelect` | `LassoSelectDep`: as `areaSelect`, plus `hitTestLasso?(polygon, mode, view?)` | editing's `selectToolsOfferedPreset` |
| `insert` | `InsertDep`: `commit(bounds, extras, ends?, select?)` returns the new id or `null`; `build?` returns the ops unapplied | editing's `insertPreset` |
| `insertLive?` | `InsertLive`: the insert gesture in flight, for `insert.rotate` | editing's `insertPreset` |
| `insertInto?` | `InsertIntoDep`: the container new nodes go into. Absent or `null`: the top of the tree. | The canvas, over `below()`, then the entered group |
| `actionParams?` | `ActionsRegistry['paramsOf']` | The canvas |
| `snap?` | `SnapDep` (`begin(req)` returns a `SnapSession`). Absent means no snapping. [§5.18](18-snapping.md) | The canvas |
| `snapReadout?` | `SnapReadoutDep`: the store the snap readout layer draws | The canvas |
| `layout?` | `LayoutDep`: `getLayout(containerId)`, `reflow?`. Absent: `move` skips reflow. [§3.9](../03-the-scene/09-layout.md) | The canvas |
| `canDropInto?` | `CanDropIntoDep`: which containers take what a move, a copy, a paste, or an insert would put in them | A host (diagram's `DiagramView`) |
| `canSwap?` | `CanSwapDep`: which two nodes may trade places | A host |
| `clipboard?` | `ClipboardDep`. Absent: `clipboard.copy` and `clipboard.cut` do nothing. | A host |
| `applyOps?` | `(ops: Op[], label: string) => void`: a commit hook. Present, `move` and other default actions submit their committed ops through it instead of `scene.applyBatch`. | A host with its own history integration |
| `resizePolicy?` | `ResizePolicy`: `constraints`, `expandIds`. Absent: identity defaults. | editing's `resizePreset`, from `<SceneCanvas selectTool.resize>` and the presets' `resizeBehaviors` |
| `poseDescriptor?` | `PoseDescriptor<unknown>`: how every built-in action reads and rewrites a pose | The canvas; `AUTO_POSE_DESCRIPTOR` when its prop is unset |
| `boundsIncludeStroke?` | `boolean`; absent means `true` | The canvas, from `geometry.boundsIncludeStroke` |
| `drawnBoxes?` | `DrawnBoxesSource` | The canvas |
| `transformFollowers?` | `readonly TransformFollower[]`, in order | `useTransformFollower` |
| `pathSymmetry?` | `PathSymmetryDep` | A host (symmetry's controller) |
| `geometryProjection?` | `GeometryProjection`: rewrites data-held geometry with a pose transform. Never consulted by rotate. | The canvas, from its prop |
| `dispatcher?` | `{ cancelAll(reason: 'commit' | 'cancel'): void }` | The canvas |
| `debug?` | `DebugSink`; absent while the debug overlay is off | The canvas |

Core's 2D entries, declared in `depSchema.ts`, `canvas/deps/`, and `kitSettings.ts`:

| Dep | Shape | Sourced by |
|---|---|---|
| `editAnchors` | `EditAnchorsDep`: `editingId`, `setEditingId(id)`, `getEditablePath(id)`, and the rest of anchor editing | The canvas |
| `previewPaths?` | `PreviewPathsDep`: where an action's `preview` draws | The canvas |
| `ingestion?` | `IngestionDep`. Absent: `ingest` does nothing. | The canvas |
| `notices?` | `NoticesDep`; [§5.3](03-actions.md#refusals-and-notices) | `useNotices` |
| `chromeRules?` | `ChromeRulesDep`: `get(id)`, `set(id, rule)`, a rule over the presets' and `chromeVisibility`'s until the canvas unmounts | The canvas |
| `hitAt?` | `(world) => HitAt & { doubleClick?: HitAt }` | The canvas, when it has a selection and picker |
| `kindOfNode?` | `(id) => string | undefined`: a node's routing kind | The canvas; absent under `routing={[]}` |
| `inspection?` | `CanvasInspection` | The canvas |
| `kitSettings?` | `KitSettingsStore` of the provider above the canvas | The canvas |

## Deps other packages add

| Package | Dep | Sourced by |
|---|---|---|
| `@weasel-js/editing` | `booleansAdapter?` | `booleansPreset`, or `useBooleansAdapter` |
| `@weasel-js/editing` | `activePaints?`, `paintSelection?` | `createActivePaintsContribution` |
| `@weasel-js/text-tools` | `textEdit` (`TextEditDep`: `startEdit(id, opts?)`, `textAt(at)`, …) | The `textTools.text` preset, or a host's `useSceneTextEdit` |
| `@weasel-js/path-tools` | `createOutlinesAdapter?` | `useCreateOutlinesAdapter` |
| `@weasel-js/kernel3d` | `camera3d?` | The camera rig's contribution |
| `@weasel-js/replay` | `recording?` | `createRecordingContribution` |

## Overriding a dep

An app changes what an action reads by sourcing the dep itself, never by changing the action or the tool that
binds it. From a child of `<SceneCanvas>`, a `useDepSource` call wins over the canvas's and the presets'
sources by rank.

**What a tool inserts.** A tool declares a binding to `insert`, the `insert` action owns the gesture, and the
`insert` dep mints the node. To change what is made, either give the canvas factories or replace the dep:

- `<SceneCanvas insertNodeFactories>` takes an `InsertNodeFactories`, one `InsertNodeFactory` per insert
  `kind`: `(bounds: Rect, extras) => InsertedNode | null`. `InsertedNode` is `{ data, pose?, batch?, inserted? }`;
  the dep still supplies id, layer, and the undoable insert op, and `null` rejects the insert. A factory for a
  kit kind (`rect`, `line`, …) replaces the kit's default for it; one for a new kind adds it. Presets' factories
  come first and the prop's override them by kind. A factory is also asked on every frame of the drag, inserting
  nothing, so it must not count or mint anything. A kind with no factory and no kit default inserts nothing
  and warns.
- `useDepSource('insert', (below) => …)` replaces the dep, and can pass the kinds it does not handle to
  `below()`. diagram's `useStencilInsert` does this, so the kit's own tools keep working beside its stencils.

**What edits act on.** Source `operands` (a `createOperandList` or anything holding ids), and every editing
action acts on those instead of the selection.

**How commits reach history.** Source `applyOps`, and the default actions submit through it.

## A contribution's deps

A contribution's `deps` is `ContributionDeps`, `{ [K in DepName]?: DepSource<K> }`. A host installs them for as
long as the entry is registered, whatever its eligibility, and its `watch(changed)` while it is installed, so
chrome reads again when a source may answer differently. `mergeContributions` throws when two entries provide
the same dep. The rest is [§5.13](13-contributions.md).

## Read from

`packages/routing/package.json`, `src/index.ts` (`DepSchema`, `DepName`), and `src/react.ts`;
`packages/routing/src/interactions/actions/`: `depNode.ts`, `depRegistry.tsx`, `buildDeps.ts`, `scopeNode.ts`,
`inputScope.tsx`, `activeToolContext.tsx`, and `ActionDeps` in `invoker.ts`;
`packages/routing/src/interactions/dispatcher/useGestureDispatcher.tsx`; `packages/routing/src/tools/useToolOptionValues.ts`;
`packages/routing/src/contributions/types.ts` and `merge.ts`; `packages/routing/src/vocabulary.ts`
(`SelectionApi`); `packages/core/src/interactions/actions/depTypes/depSchema.ts`, `engineDeps.ts`, `useActionSet.ts`,
`useNotices.ts`, `operands.ts`, `layoutDeps.ts`, `regionSelectDeps.ts`, `snapDep.ts`, `insertDeps.ts`, and
`editAnchorsDep.ts`; every file in `packages/core/src/canvas/deps/`; `packages/core/src/kitSettings.ts`;
`packages/core/src/canvas/SceneCanvas/SceneCanvas.tsx`, and in `src/canvas/SceneCanvas/`: `useSceneStandardActions.ts`,
`SceneCanvasInput.tsx`, `useSceneGestureDispatcher.ts`, `PresetComponents.tsx`, `useContributionRoles.ts`,
and `DepRegistryProviderIfRoot.tsx`; `packages/core/src/index.ts`, `src/barrel/routing.ts`, and
`src/import-shims/engine.ts`; `packages/editing/src/deps/` (`presetDeps.tsx`, `insert.ts`) and
`src/presets/`; `packages/editing/src/booleans/booleans.ts` and `src/activePaints/actions.ts`;
`packages/text-tools/src/editor/textEditDep.ts`; `packages/path-tools/src/outlines/createOutlines.ts`;
`packages/kernel3d/src/orbit/cameraDep.ts` and `cameraRig.ts`; `packages/replay/src/depSchemaAugmentation.ts` and
`canvas.ts`; `packages/diagram/diagram/src/stencilTool.ts` (2026-12-12).

Not yet covered here, and still to be read from the source: the full shapes of `EditAnchorsDep`,
`IngestionDep`, `ClipboardDep`, `NodeAtPointDep`, `ColorAtDep`, `CanDropIntoDep`, `CanSwapDep`,
`PathSymmetryDep`, `DrawnBoxesSource`, `GeometryProjection`, and `CanvasInspection`; `insertSite` and how the
`insert` dep places a node; which standard action reads which dep; and the deps a `<CanvasView>` lays over its
canvas's.
