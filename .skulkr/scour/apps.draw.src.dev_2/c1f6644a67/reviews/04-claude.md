## Resolution widget hardcodes `apple: false`, so on macOS it reports `mod` bindings wrongly
- where: apps/draw/src/dev/toolkit/ResolutionWidget.tsx:142 (ResolutionWidget, `resolveAll` ctx)
- scenario: on a Mac, pick gesture `key`, a `mod+z` key, and toggle `meta` (Cmd): the real canvas fires undo, but the widget passes `apple: false`, so `mod` reads as Ctrl and it reports "No binding matches this input". Toggling `ctrl` instead shows undo as "fires", a combination that does nothing on the live Mac canvas. The same is true of every `+mod` drag and click. The documented call (core/routing CHANGELOG: `resolveAll(event, { …, apple: isApplePlatform() })`) and the live dispatcher both use the platform.
- evidence: read
- severity: medium
- fix: apps/draw/src/dev/toolkit/ResolutionWidget.tsx
- size: line
- cause: platform flag hardcoded
- confidence: sure

## Resolution widget ignores the canvas's binding overrides, so remapped bindings resolve as their defaults
- where: apps/draw/src/dev/toolkit/ResolutionWidget.tsx:63 (stubActionsRegistry, `bindingOverrides: () => new Map()`)
- scenario: the user remaps an action's key (a keymap pref or override in the canvas's `ActionsProvider`). The live dispatcher reads `actions.bindingOverrides()`. The stub always returns an empty map, so the widget shows the default key firing, where the live canvas would not fire it, and it does not show the remapped key. The widget's header says "order and modifiers are exact" without noting this.
- evidence: read
- severity: low
- fix: apps/draw/src/dev/toolkit/ResolutionWidget.tsx (forward the live registry's `bindingOverrides`/`paramsOf`)
- size: function
- cause: stub drops a registry input the matcher reads
- confidence: likely

## Synthesized wheel event has zero deltas, so no directional wheel binding can ever match
- where: apps/draw/src/dev/resolutionInput.ts:104 (synthesizeInput, `wheel` case)
- scenario: a binding `wheel(up)` (`{ kind: 'wheel', direction: 'up' }`, a form the grammar accepts) is shown as non-matching for every pick, because the event carries `deltaX: 0, deltaY: 0` and the picker gives no way to choose a direction. Only direction-less wheel bindings can show up, so the widget understates what a wheel input resolves to.
- evidence: read
- severity: low
- fix: apps/draw/src/dev/resolutionInput.ts, apps/draw/src/dev/toolkit/ResolutionWidget.tsx
- size: function
- cause: no direction input for wheel
- confidence: likely

## Tool reflection caches Tools by id signature, so bindings that change without an id change go stale
- where: apps/draw/src/dev/toolkit/useToolReflection.ts:62 (useToolReflection, `toolList` memo keyed on `toolsSig`)
- scenario: `onToolsCreated` replaces `toolsRef.current` with each render's fresh api, but `toolList`, `toolDefs`, `routes` and `conflicts` are recomputed only when the sorted id set changes. When a mounted tool's `bindings` (or def) change and its id does not, for example a hook rebuilding bindings from a pref, the Routes, Conflicts and Resolution widgets keep showing the first Tool objects' bindings. `registryProbe.tsx:90` (`toolEntries` keyed on `toolsRegistrySig`) has the same staleness.
- evidence: read
- severity: low
- fix: apps/draw/src/dev/toolkit/useToolReflection.ts, apps/draw/src/dev/registryProbe.tsx
- size: function
- cause: memo key omits binding identity
- confidence: likely

## Resolution target picker keeps a stale selection when its option disappears
- where: apps/draw/src/dev/toolkit/ResolutionWidget.tsx:89 (`target` state against `targetOptions`)
- scenario: pick `chrome: <kind>` or `node: <kind>`, then change the toolkit so no mounted tool binds that target. `target` keeps the old value. The `Select` shows a key that is no longer among its options, but resolution still runs against the vanished target. `key` is already guarded this way (`keyNames.includes(pickedKey)`), and `target` should be too.
- evidence: read
- severity: low
- fix: apps/draw/src/dev/toolkit/ResolutionWidget.tsx
- size: line
- cause: state not reconciled with derived options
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
