## Resolution widget hard-codes `apple: false`, so on macOS every `mod` binding resolves as Ctrl rather than Cmd
- where: apps/draw/src/dev/toolkit/ResolutionWidget.tsx:131 (ResolutionWidget, `candidates` memo)
- scenario: On a Mac, an action or tool binding with `mods: { mod: true }` (Cmd+click, Cmd+drag, Cmd+key) is matched by the live canvas when Meta is held. In the widget, picking `meta` shows "No binding matches this input" or a different winner, and picking `ctrl` shows the mod binding firing, which is the opposite of what the canvas does. The kit's own documented call (packages/core/CHANGELOG.md:492, packages/routing/CHANGELOG.md:77) passes `apple: isApplePlatform()`.
- evidence: read
- severity: medium
- size: line
- cause: platform flag hard-coded in the resolveAll ctx
- confidence: sure

## Resolution target picker keeps a target that no longer exists after the tool set changes
- where: apps/draw/src/dev/toolkit/ResolutionWidget.tsx:84 (ResolutionWidget, `target` state)
- scenario: Pick `node: rect` or `chrome: <kind>`, then remount the canvas with a tool set that no longer binds that target. `targetOptions` drops the option, but `target` state still holds it, so the Select shows no selection while `candidates` is still resolved against the vanished target. `key` handles the same case (line 99 falls back to `keyNames[0]`); `target` has no matching fallback.
- evidence: read
- severity: low
- size: line
- cause: picked state not checked against current options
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

<!-- done: 2 findings, files read: 18 -->
