## Bundle Inspector's bundle list leaves out the path-tools and text-tools presets draw mounts
- where: apps/draw/src/dev/registryData.ts:73 (collectBundles)
- scenario: `DRAW_PRESETS` (drawPresets.ts) describes every preset WeaselDraw can mount, including `@weasel-js/path-tools`'s `pathTools` and `@weasel-js/text-tools`'s `text`, and `drawAssetSet.ts` builds its "Feature bundles" asset from all of them. `collectBundles` instead maps over editing's `FEATURE_NAMES`, so the inspector's Bundles category never shows those two presets (or their tool counts), though the same app's asset set does. Two answers to "which presets does draw mount". Should iterate `DRAW_PRESETS` (top-level entries) rather than `FEATURE_NAMES`.
- evidence: read
- severity: medium
- fix: apps/draw/src/dev/registryData.ts
- size: function
- cause: list keyed off editing's table instead of draw's preset description
- confidence: likely

## Resolution widget ranks a held hotkey tool as the active tool and drops the real active tool
- where: apps/draw/src/dev/toolkit/ResolutionWidget.tsx:136 (ResolutionWidget candidates memo); apps/draw/src/dev/toolkit/useToolReflection.ts:72 (onToolsCreated)
- scenario: `useToolReflection` sets `activeToolId` to `api.routed ?? api.active`, and the widget passes it as `activeToolId` with `hotkeyStack: []`. The live dispatcher (`DispatcherTools = Pick<ActiveToolContextValue, 'active' | 'hotkeyStack'>`) gets the underlying active tool plus the hotkey stack. While a hotkey tool is engaged (e.g. holding space for hand), `routed` is the hotkey tool: the widget scores it at the `active` tier instead of `hotkey`, and the actually-active tool's bindings vanish from the walk, so the shown precedence differs from what dispatch does.
- evidence: read
- severity: low
- fix: apps/draw/src/dev/toolkit/useToolReflection.ts, apps/draw/src/dev/toolkit/ResolutionWidget.tsx
- size: function
- cause: routed tool passed as active, hotkey stack not reflected
- confidence: likely

## Key picker lists case variants of one key as separate options
- where: apps/draw/src/dev/resolutionInput.ts:155 (keyNamesOf)
- scenario: `KeySpec.key` matches case-insensitively (spec.ts), but `keyNamesOf` dedupes with a case-sensitive Set. Bindings on `'z'` (undo) and `'Z'` (redo with shift) yield two picker entries that synthesize events matching the same bindings, so the picker implies a distinction the matcher doesn't make.
- evidence: read
- severity: low
- size: line
- cause: case-sensitive dedupe of case-insensitive keys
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
