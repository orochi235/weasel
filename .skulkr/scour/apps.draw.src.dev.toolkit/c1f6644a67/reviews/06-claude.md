## Resolution widget ignores binding overrides, so a rebound tool binding resolves at its default
- where: apps/draw/src/dev/toolkit/ResolutionWidget.tsx:133 (ResolutionWidget, `resolveAll` ctx)
- scenario: user rebinds a tool binding (Keys panel / keymap override), then picks that input in the Resolution widget → the ctx passes no `bindingOverrides`, so `walk.ts:48` falls back to `NO_OVERRIDES` and `scopeBindings` lays out the tool's declared bindings; the widget reports the old binding as the winner and the new input as unmatched, while live dispatch (`useGestureDispatcher.tsx:97` passes the registry's overrides) does the opposite. `keyNames` (line 94) is built from the same un-overridden `t.bindings`, so a rebound key is not even offered. Actions are unaffected (the registry already lays overrides on them).
- evidence: read
- severity: medium
- fix: apps/draw/src/dev/toolkit/ResolutionWidget.tsx, its caller in apps/draw/src/dev (ToolkitBuilder)
- size: function
- cause: stub ctx drops `bindingOverrides`
- confidence: likely

## Tool reflection keys every memo on tool ids only, so a tool redefined under the same id stays stale
- where: apps/draw/src/dev/toolkit/useToolReflection.ts:41 (useToolReflection, `toolDefs` / `toolList` / `toolSlots` memos)
- scenario: a canvas's tool is replaced by a new `Tool` with the same id (options change, a tool hook rebuilding its def — routing's changelog: "a tool redefined under the same id replaces the old one") → `onToolsCreated` fires with the new `ToolsApi`, but `toolSlotsSignature` is unchanged, so `toolsSig` keeps its value and every memo returns the old `Tool`/`ToolDef` objects; Routes, Conflicts, Tools and Resolution widgets show the previous bindings. Should recompute whenever the api handed over changes (it is memoized upstream, `useTools.ts:264`).
- evidence: read
- severity: medium
- cause: cache key is id signature, not tool identity
- confidence: likely

## Registry probe has the same id-only staleness for tool and action entries
- where: apps/draw/src/dev/registryProbe.tsx:58 (RegistryProbe, `handleToolsCreated` / snapshot effect at 162)
- scenario: a tool redefined under the same id, or an action re-registered with a new `defaultBinding`/icon/label under the same id → `toolsRegistrySig` and the snapshot's `{t, a}` id signature are unchanged, so no re-render is forced and `onSnapshot` is never called again; the Bundle Inspector keeps showing the first routes, surface, shortcuts and bindings. Actions are also read with `reg.list()` during render with no `reg.subscribe`, so an action registered after the last tool-signature change (with no other re-render) never reaches the snapshot.
- evidence: read
- severity: low
- cause: snapshot keyed on ids; registry read without subscribing
- confidence: likely

## Resolution widget keeps a target the picker no longer offers
- where: apps/draw/src/dev/toolkit/ResolutionWidget.tsx:87 (ResolutionWidget, `target` state)
- scenario: pick `chrome: <kind>` or `node: <kind>`, then the toolkit builder's tool set changes so no mounted tool binds that target → `targetOptions` drops it but `target` keeps the old value; the Select shows no selection while `resolveAll` still runs against the vanished target. The `key` picker reconciles the same situation (line 98: falls back to `keyNames[0]`); target should fall back to a body target likewise.
- evidence: read
- severity: low
- cause: state not reconciled with derived options
- confidence: sure

## A tool in both slots is called `registry` by the probe and `ambient` by the toolkit widgets
- where: apps/draw/src/dev/registryProbe.tsx:91 (RegistryProbe `toolEntries` dedupe)
- scenario: an id present in both `tools.registry` and `tools.ambient` → the probe keeps the first (registry) and labels it `registry`, while `ToolsWidget.tsx:24` and `RoutesWidget.tsx:31` test `ambientSet.has(id)` first and label it `ambient`; the Bundle Inspector and Toolkit Builder answer the same question two ways.
- evidence: read
- severity: low
- fix: apps/draw/src/dev/toolkit/ToolsWidget.tsx, apps/draw/src/dev/toolkit/RoutesWidget.tsx
- size: line
- cause: slot precedence decided in two places
- confidence: likely

## Files read
apps/draw/src/dev/devRoutes.ts
apps/draw/src/dev/drawAssetSet.ts
apps/draw/src/dev/drawPresets.ts
apps/draw/src/dev/registryData.ts
apps/draw/src/dev/registryEntries.ts
apps/draw/src/dev/registryProbe.tsx
apps/draw/src/dev/resolutionInput.ts
apps/draw/src/dev/sourceIndex.types.ts
apps/draw/src/dev/sourceLookup.ts
apps/draw/src/dev/toolkit/ActionsWidget.tsx
apps/draw/src/dev/toolkit/ConflictsWidget.tsx
apps/draw/src/dev/toolkit/DispatchTraceWidget.tsx
apps/draw/src/dev/toolkit/ResolutionWidget.tsx
apps/draw/src/dev/toolkit/RoutesWidget.tsx
apps/draw/src/dev/toolkit/ToolsWidget.tsx
apps/draw/src/dev/toolkit/gridCells.tsx
apps/draw/src/dev/toolkit/useToolReflection.ts
apps/draw/src/dev/traitSchemas.types.ts

<!-- done: 5 findings, files read: 18 -->
