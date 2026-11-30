## Resolution widget resolves `mod` bindings as ctrl on every platform, so on a Mac it misreports Cmd shortcuts
- where: apps/draw/src/dev/toolkit/ResolutionWidget.tsx:136 (ResolutionWidget, candidates memo)
- scenario: on macOS, pick gesture `key`, key `z`, mod `meta`: the live canvas resolves `{ mod: true }` bindings (undo and the like) as Cmd because hosts pass `apple: isApplePlatform()` (core CHANGELOG line 492 shows the host call). The widget passes `apple: false`, so `mod` means ctrl: picking `meta` lists "No binding matches this input", and picking `ctrl` reports the Cmd binding as firing. The widget's header comment says order and modifiers are exact.
- evidence: read
- severity: medium
- fix: apps/draw/src/dev/toolkit/ResolutionWidget.tsx
- size: line
- cause: hard-coded `apple: false` instead of `isApplePlatform()`
- confidence: sure

## Resolution widget keeps a picked target after the tool set stops offering it
- where: apps/draw/src/dev/toolkit/ResolutionWidget.tsx:86 (ResolutionWidget, `target` state)
- scenario: pick `chrome: <kind>` or `node: <kind>`, then the toolkit is rebuilt without the tool that bound that target. `targetOptions` drops the entry, but `target` still holds it, so the widget resolves against a target the Select no longer shows and nothing listens for. The key picker already handles this case (`keyNames.includes(pickedKey) ? … : keyNames[0]`), and the target picker should fall back the same way.
- evidence: read
- severity: low
- size: line
- cause: picked state not validated against current options
- confidence: likely

## Tool reflection serves `Tool` objects frozen at the last id change, so binding changes leave routes and resolution stale
- where: apps/draw/src/dev/toolkit/useToolReflection.ts:62 (useToolReflection, toolList memo)
- scenario: `useTools` builds a new api, with new `Tool` objects, on every render. `toolList` is memoized only on `toolsSig`, which holds just the tool ids. If a tool's `bindings` change while its id stays the same (a pref or option that reshapes a tool's bindings), the Routes, Conflicts and Resolution widgets keep reading the old objects until some tool is added or removed. `activeToolId` is tracked apart from the signature, so the active tool does update, which makes the stale bindings harder to notice.
- evidence: read
- severity: low
- fix: apps/draw/src/dev/toolkit/useToolReflection.ts, apps/draw/src/dev/registryProbe.tsx
- size: function
- cause: memo key omits bindings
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
