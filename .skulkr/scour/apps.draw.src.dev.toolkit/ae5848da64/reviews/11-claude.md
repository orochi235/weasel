## Routes and Conflicts tables list tools' bindings without binding overrides, while the Resolution widget beside them applies them
- where: apps/draw/src/dev/toolkit/useToolReflection.ts:101 (useToolReflection: `routes`, `conflicts`)
- scenario: rebind a tool binding through the actions registry's `bindingOverrides` (e.g. move a tool's drag to `+alt`) on the Toolkit Builder page → ResolutionWidget runs `overriddenBindings(t.bindings, t.id, bindingOverrides)` and shows the rebound route, but RoutesWidget and ConflictsWidget read `buildRouteRegistry(toolList)` / `findConflicts(toolList)` over the raw `t.bindings`, so they show the old route and report (or miss) conflicts the live dispatcher no longer has. One question ("what does this tool bind") answered two ways on one page.
- evidence: read (ResolutionWidget.tsx:91 lays overrides; useToolReflection.ts:101-102 does not; ToolkitBuilder.tsx:112 passes overrides only to ResolutionWidget)
- severity: medium
- fix: apps/draw/src/dev/toolkit/useToolReflection.ts, apps/draw/src/dev/toolkit/ResolutionWidget.tsx, apps/draw/src/dev/ToolkitBuilder.tsx
- size: function
- cause: overrides applied in one consumer, not at the reflection source
- confidence: likely

## Bundle Inspector's tool entries report declared routes without binding overrides
- where: apps/draw/src/dev/registryProbe.tsx:79 (RegistryProbe toolEntries / collectDeclaredRoutes)
- scenario: a binding override from the editor prefs is in force → the inspector's `routes`/`declaredRoutes` and `surface.gestures` (and the gesture badge counts in registryData.countForEntry) come from `t.bindings` as declared, so a rebound gesture is listed under its old kind/modifiers, unlike the dispatcher and the Toolkit Builder's Resolution widget.
- evidence: read
- severity: low
- fix: apps/draw/src/dev/registryProbe.tsx
- size: function
- cause: raw bindings read, overrides not laid over
- confidence: likely

## Bundles tree omits the path-tools and text-tools presets WeaselDraw mounts
- where: apps/draw/src/dev/registryData.ts:73 (collectBundles)
- scenario: open the Bundle Inspector's bundles category → it maps `FEATURE_NAMES` (editing's `FEATURE_PRESETS` keys) only, so `pathTools` and `text`, which `DRAW_PRESETS` describes and `DRAW_ASSET_SET`'s "Feature bundles" asset lists, never appear; the two dev surfaces disagree on which presets draw ships.
- evidence: read (drawPresets.ts:12-17, namedPresets.ts:28-71)
- severity: low
- fix: apps/draw/src/dev/registryData.ts
- size: line
- cause: iterates FEATURE_NAMES instead of DRAW_PRESETS
- confidence: likely

## Key picker lists one key twice when bindings differ only in case
- where: apps/draw/src/dev/resolutionInput.ts:155 (keyNamesOf)
- scenario: one binding declares `key: 'z'` and another `key: 'Z'` (KeySpec matches case-insensitively, gestures/src/ui/spec.ts:96) → the picker offers both `z` and `Z`, which resolve to the same candidates; dedupe should fold case as the matcher does.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: case-sensitive Set over a case-insensitive key
- confidence: likely

## Actions table drops the target of doubleClick/contextMenu bindings and the key of keyHeld bindings
- where: apps/draw/src/dev/toolkit/ActionsWidget.tsx:71 (renderSpec)
- scenario: an action's `defaultBinding` is `{ kind: 'doubleClick', target: 'kind:text' }` or `{ kind: 'keyHeld', key: ' ' }` → the Binding column renders a bare `doubleClick` / `keyHeld`, indistinguishable from an untargeted binding; only click/drag string targets and multiTouch fingers are shown.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: label built for a subset of spec kinds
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
