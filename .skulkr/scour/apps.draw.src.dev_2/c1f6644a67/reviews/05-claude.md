## Enabled columns call `action.enabled()` with no deps, so every dep-reading action reports disabled whatever the live state
- where: apps/draw/src/dev/toolkit/ActionsWidget.tsx:91 (snapshotEnabled); apps/draw/src/dev/registryProbe.tsx:253 (snapshotEnabled)
- scenario: `Action.enabled` is `(deps?, at?, carried?, params?, viewId?)` (packages/routing/src/interactions/actions/action.ts:185). Both widgets call `a.enabled()` bare. `requiresOperands(undefined)` returns `SelectionRequired`, so in the Toolkit Builder's Actions grid delete, duplicate, group, flip, reorder and the rest read "selection-required" even with nodes selected; a predicate that dereferences `deps.x` throws and shows "predicate-threw". The Bundle Inspector's `ActionEntry.enabled` is wrong the same way. Chrome answers this question through `createActionDeps` + `checkEnabled` (packages/ui/src/components/ActionBar/useActionStates.ts:30-33); these two copies answer it differently and also differ from it on throw handling and variant params.
- evidence: read
- severity: medium
- fix: apps/draw/src/dev/toolkit/ActionsWidget.tsx, apps/draw/src/dev/registryProbe.tsx
- size: function
- cause: predicate invoked without deps; duplicated enabled-check instead of checkEnabled
- confidence: sure

## The tool reflection caches Tools by their ids alone, so routes, conflicts and resolution go stale when a tool's bindings change and its id doesn't
- where: apps/draw/src/dev/toolkit/useToolReflection.ts:57-69 (useToolReflection, toolList memo)
- scenario: `onToolsCreated` hands over a new `ToolsApi` each render, but `toolList` (and `toolDefs`, `slots`) recompute only when `toolSlotsSignature` changes, and that signature is only the ids. If a mounted tool is rebuilt with different `bindings` under the same id (options or features toggled on a mounted tool), `routes`, `conflicts` and the Resolution widget's `entriesById` keep reading the old `Tool` objects even though `toolsRef.current` already holds the new ones. The Routes and Resolution panes then show bindings the canvas no longer has. The probe has the same blind spot for actions: `actionsByID` is memoized on the sorted action ids (registryProbe.tsx:76-82), so a re-registered action with the same id keeps its old invoker for `source` links.
- evidence: read
- severity: low
- fix: apps/draw/src/dev/registryProbe.tsx
- size: function
- cause: memo key is the id set only, not the tool identity
- confidence: likely

## The bundle tree's gesture counts parse raw `defaultBinding` themselves instead of using `actionBindings`
- where: apps/draw/src/dev/registryData.ts:136-145 (countForEntry, case 'gesture')
- scenario: the count re-normalizes `defaultBinding` by hand (`(obj.spec ?? obj).kind`), while the probe and every other dev widget read bindings through `actionBindings(a)`. The two can disagree: an action whose effective bindings come from a tuning or override (`bindingOverrides`/`tune` rewriting `defaultBinding`) is counted from its raw snapshot here but listed from `actionBindings` elsewhere. So a gesture page's `(n)` badge can differ from the rows the detail pane lists for the same gesture.
- evidence: read
- severity: low
- size: line
- cause: duplicate binding normalization
- confidence: likely

## A tool in both slots is labeled `ambient` by the Toolkit Builder and `registry` by the Bundle Inspector
- where: apps/draw/src/dev/toolkit/ToolsWidget.tsx:24; apps/draw/src/dev/toolkit/RoutesWidget.tsx:33
- scenario: `useToolReflection` and `RegistryProbe` both dedupe registry-first, so a tool id in both `tools.registry` and `tools.ambient` keeps its registry entry. The probe tags it `slot: 'registry'` (registryProbe.tsx:95-101), while ToolsWidget and RoutesWidget take the slot from `slots.ambient.includes(id)` and show `ambient`. The same tool gets two different slots on the two dev pages.
- evidence: read
- severity: low
- fix: apps/draw/src/dev/toolkit/useToolReflection.ts
- size: function
- cause: slot decided in two places with different precedence
- confidence: likely

## Resolution keeps resolving a picked `chrome:`/`node:` target after the tool set stops offering it
- where: apps/draw/src/dev/toolkit/ResolutionWidget.tsx:86 (target state), :127-131 (targetOptions)
- scenario: pick `node: rect`, then remount the canvas with a tool set that has no `kind:rect` binding. `targetOptions` drops it, so the Select shows nothing selected, but `target` stays `kind:rect` and `synthesizeInput` keeps building an event for it. The candidate list then answers for a target the picker no longer shows. The `key` picker already falls back when its pick disappears (line 96); target has no such fallback.
- evidence: read
- severity: low
- size: line
- cause: no fallback when the picked option leaves the list
- confidence: sure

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
