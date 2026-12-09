# Findings: apps.draw.src.dev_2

## ActionsWidget drops the key name for a key/keyHeld binding with ctrl or meta, printing just "key"
- where: apps/draw/src/dev/toolkit/ActionsWidget.tsx:65 (renderSpec)
- scenario: an action bound `{ kind: 'key', key: 'Tab', mods: { ctrl: true } }` (or any `meta: true` key, or any `keyHeld` that `keySpecShortcut` declines). `keySpecShortcut` (packages/routing/src/interactions/actions/actionShortcuts.ts:36) returns `undefined` whenever `ctrl`/`meta` is `true`, so renderSpec falls through to the generic branch, where `label` is `spec.kind` and only click/drag get an argument. The Binding cell reads `key + ctrl`, with no key at all; two such actions on different keys read identically. It should name the key (`key(Tab)`), as the click/drag branch names its target.
- evidence: read
- severity: medium
- fix: apps/draw/src/dev/toolkit/ActionsWidget.tsx
- size: line
- cause: fallback label has no `key`/`keyHeld` arm
- confidence: sure

## ActionsWidget's Enabled column shows "—" for an action that is disabled by eligibility but declares no `enabled` predicate
- where: apps/draw/src/dev/toolkit/ActionsWidget.tsx:96 (renderEnabled)
- scenario: `useActionStates` (packages/ui/src/components/ActionBar/useActionStates.ts:32) returns `{ disabled: true }` when `eligibleNow(action, ruleCtx)` fails, whether or not the action has `enabled`. renderEnabled returns the dash first whenever `!action.enabled`, so an action with an `eligible` rule only, ineligible in the current mode, reads as "no predicate" rather than "ineligible". The column should be driven by `state.disabled`, not by the presence of `action.enabled`.
- evidence: read
- severity: low
- size: line
- cause: guard checks predicate presence instead of state
- confidence: sure

## The registry probe's `enabled` snapshot ignores eligibility, answering "can this run" differently from the chrome
- where: apps/draw/src/dev/registryProbe.tsx:225 (snapshotEnabled)
- scenario: the docstring says it asks "as chrome asks it", but chrome (`useActionStates`) first bars an action whose `eligible` rule fails against `depReg.get('ruleCtx')`; snapshotEnabled only runs `checkEnabled`. An ineligible action with no `enabled` predicate reports `undefined` (always enabled), and one with a passing predicate reports `{ enabled: true }`, while the ActionBar shows it disabled. Two pathways for one decision; the probe should reuse the same eligibility gate.
- evidence: read
- severity: low
- fix: apps/draw/src/dev/registryProbe.tsx
- size: function
- cause: duplicated enabled check missing eligibility gate
- confidence: likely

## Routes and Conflicts widgets ignore binding overrides that the Resolution widget applies
- where: apps/draw/src/dev/toolkit/useToolReflection.ts:104 (useToolReflection: `buildRouteRegistry(toolList)`, `findConflicts(toolList)`)
- scenario: the user rebinds a tool binding (an override keyed like `pen#2` in the actions registry's `bindingOverrides()`). ResolutionWidget lays the override over the tools' bindings (`overriddenBindings`, ResolutionWidget.tsx:89) and shows the new binding resolving; RoutesWidget and ConflictsWidget, fed from useToolReflection's raw `tool.bindings`, still list the old route and miss any conflict the new binding creates. The same page answers "which routes are in force" two ways. The overrides should be applied once (in the reflection or the page) and every widget fed from that.
- evidence: read
- severity: low
- fix: apps/draw/src/dev/toolkit/useToolReflection.ts, apps/draw/src/dev/ToolkitBuilder.tsx, apps/draw/src/dev/toolkit/ResolutionWidget.tsx
- size: function
- cause: overrides applied in one widget only
- confidence: likely

## ToolsWidget recomputes tool switch keys from the action list instead of reading `ToolsApi.shortcuts`, and shows none with no `tool.activate` action
- where: apps/draw/src/dev/toolkit/ToolsWidget.tsx:20 (ToolsWidget)
- scenario: `ToolsApi.shortcuts` falls back to `declaredToolShortcuts(tools)` when there is no actions scope (packages/routing/src/tools/useToolShortcuts.ts:23); `toolShortcutsOf(actions, …)` returns NONE when no `tool.activate` action is in the list. The registry probe reads `tools.shortcuts` (registryProbe.tsx:107), ToolsWidget reruns the derivation, so the two dev pages can disagree, and a canvas whose `tool.activate` isn't in the provider's list shows every tool's Switch cell empty while the palette shows keys. Pass the api's `shortcuts` through the reflection and read that.
- evidence: read
- severity: low
- fix: apps/draw/src/dev/toolkit/ToolsWidget.tsx, apps/draw/src/dev/toolkit/useToolReflection.ts, apps/draw/src/dev/ToolkitBuilder.tsx
- size: function
- cause: second pathway for tool shortcuts
- confidence: likely

## ActionsWidget labels doubleClick / pointerDown / contextMenu bindings without their target
- where: apps/draw/src/dev/toolkit/ActionsWidget.tsx:76 (renderSpec)
- scenario: only `click` and `drag` get `(${target})`; a `doubleClick` bound to `'empty'` and one bound to `'selected-body'` both render `doubleClick`, so the column can't tell two different bindings apart. Every target-bearing spec kind should get the same treatment.
- evidence: read
- severity: low
- size: line
- cause: target formatting limited to two kinds
- confidence: sure

## The inspector's Bundles category omits the path-tools and text-tools presets draw mounts
- where: apps/draw/src/dev/registryData.ts:76 (collectBundles)
- scenario: `DRAW_PRESETS` includes `pathTools.pathTools` and `textTools.text` (drawPresets.ts:16–17), and `DRAW_ASSET_SET`'s bundles asset lists them, but collectBundles maps only `FEATURE_NAMES` (editing's table keys), so the Bundle Inspector shows no row for them and a tool they mount is attributed to no bundle. Iterate `DRAW_PRESETS` (already ordered core-first) instead of `FEATURE_NAMES`.
- evidence: read
- severity: low
- size: function
- cause: list keyed by editing's table, not draw's presets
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

<!-- done: 7 findings, files read: 18 -->
