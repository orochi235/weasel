# Findings: apps.draw.src.dev_2

## The Resolution picker re-derives target-spec parsing that `parseTargetSpec` owns
- where: apps/draw/src/dev/resolutionInput.ts:71 (resolveTarget)
- scenario: `resolveTarget` hand-parses the `affordance:` / `kind:` prefixes and the trailing `:selected` suffix, and `ResolutionWidget.tsx:118-126` parses the registry's targets with the same prefixes again. `@weasel-js/gestures`' `parseTargetSpec` (packages/gestures/src/ui/matchTarget.ts:36) is documented as "the one enumeration of the target forms" that callers should switch on rather than re-derive the prefixes. They agree today, but a new target form or a change to the suffix rule updates the matcher and leaves the picker synthesizing events the matcher reads differently. The panel's verdicts would then be wrong while every test still passes.
- evidence: read
- severity: low
- fix: apps/draw/src/dev/resolutionInput.ts, apps/draw/src/dev/toolkit/ResolutionWidget.tsx
- size: function
- cause: a duplicated decision (two parsers of TargetSpec)
- confidence: sure

## The Actions widget drops the key name from a key binding that holds ctrl or meta, and drops optional shift
- where: apps/draw/src/dev/toolkit/ActionsWidget.tsx:64 (renderSpec)
- scenario: An action bound to `{ kind: 'key', key: 'k', mods: { ctrl: true } }` makes `keySpecShortcut` return `undefined` (it refuses ctrl and meta). `renderSpec` then falls through to the generic path, which shows `key + Ctrl` and never the `k`. A `keyHeld` binding renders the same way. A key binding with `shift: 'optional'` gets a chip from `keySpecShortcut` with `shift: false`, so the optional shift never shows. The Binding column should name the key and every modifier the spec declares.
- evidence: read (packages/routing/src/interactions/actions/actionShortcuts.ts:30-43). No shipped action binds ctrl or meta on a key spec today, so this only shows for consumer or app actions.
- severity: low
- size: function
- cause: the fallback label ignores `spec.key`, and the shortcut chip handles only true/false mods
- confidence: likely

## The Tools widget answers "switch key" by a different pathway than `ToolsApi.shortcuts`
- where: apps/draw/src/dev/toolkit/ToolsWidget.tsx:21 (ToolsWidget)
- scenario: `ToolsWidget` computes switch keys with `toolShortcutsOf(actions, ids)`, which returns nothing unless a `tool.activate` action is in `actions`. `ToolsApi.shortcuts`, which the registry probe reads (registryProbe.tsx:113) and the palette chips show, falls back to the keys the tools declare when there is no actions scope (packages/routing/src/tools/useTools.ts:66-68). If the activate action is missing from the list the widget receives, the Switch column is blank for every tool while the palette shows their keys. Two pages of the same dev app also answer the same question two ways. `useToolReflection` should expose `api.shortcuts` for the widget to read.
- evidence: read
- severity: low
- fix: apps/draw/src/dev/toolkit/ToolsWidget.tsx, apps/draw/src/dev/toolkit/useToolReflection.ts
- size: function
- cause: a duplicated decision (shortcut derivation)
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

<!-- done: 3 findings, files read: 18 -->
