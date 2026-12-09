# Findings: apps.draw.src.dev_2

## Resolution widget synthesizes wheel events with no target, so target-bound wheel bindings (HUD's) never resolve
- where: apps/draw/src/dev/resolutionInput.ts:121 (synthesizeInput, `case 'wheel'`); apps/draw/src/dev/toolkit/ResolutionWidget.tsx:131 (targetApplies)
- scenario: `WheelSpec` carries `target?: TargetSpec`, and `matchSpec`'s wheel arm ends in `matchTarget(e.affordance, spec.target, e.bodyTarget, e.bodyKind)` (packages/gestures/src/ui/match.ts:236). The HUD tool binds `{ kind: 'wheel', target: { kindOf: hudHitClaiming('wheel') } }` (packages/hud/src/tool.ts:247). The widget builds the wheel event with no `affordance`/`bodyTarget`/`bodyKind` and disables the target picker for wheel, with a tooltip claiming wheel events "carry no target for the matcher to read". So a wheel binding targeted at `empty`, a node kind, or a chrome affordance can never be shown matching, and picking a target for wheel is impossible. It should resolve the target for wheel like click and pass it as `affordance`/`bodyTarget`/`bodyKind`, with the picker enabled.
- evidence: read
- severity: medium
- fix: apps/draw/src/dev/resolutionInput.ts, apps/draw/src/dev/toolkit/ResolutionWidget.tsx
- size: function
- cause: wrong assumption that wheel specs ignore target
- confidence: sure

## Routes and Conflicts show tools' bindings without the binding overrides that Resolution applies
- where: apps/draw/src/dev/toolkit/useToolReflection.ts:101 (useToolReflection, `routes` / `conflicts`)
- scenario: the user rebinds a tool binding in prefs, so the actions registry's `bindingOverrides()` holds an entry. ResolutionWidget lays the overrides over each tool's bindings (`overriddenBindings`, ResolutionWidget.tsx:89), and so does the live dispatcher (routing walk.ts:48). But `buildRouteRegistry(toolList)` and `findConflicts(toolList)` read the raw `tool.bindings`. Routes then lists the old gesture, and Conflicts reports a tie the rebind removed or misses one it created. On one page, two answers to "which bindings are in force".
- evidence: read
- severity: low
- fix: apps/draw/src/dev/toolkit/useToolReflection.ts, apps/draw/src/dev/ToolkitBuilder.tsx
- size: function
- cause: overrides applied in one widget only
- confidence: likely

## Actions table labels a non-primary-button drag binding as a plain drag
- where: apps/draw/src/dev/toolkit/ActionsWidget.tsx:72 (renderSpec)
- scenario: an action's `defaultBinding` is `{ kind: 'drag', button: 'middle', target: 'empty' }`. The label is built from `kind` and `target` only, so it shows `drag(empty)`, which reads the same as a primary drag. The `button` field never shows, even though the matcher keys on it (match.ts:181). It should carry the button when it isn't primary (e.g. `drag:middle(empty)`).
- evidence: read
- severity: low
- size: line
- cause: spec field dropped from label
- confidence: sure

## Ambient slot count double-counts a tool mounted in both slots
- where: apps/draw/src/dev/toolkit/useToolReflection.ts:96 (useToolReflection, toolSlots)
- scenario: a tool id appears in both `api.registry` and `api.ambient`. `slottedTools` and `toolSlotOf` both treat it as registry-only, but `toolSlots.ambient` still lists it. So ToolkitBuilder's hint ("N registry, M ambient") counts it twice, and the counts disagree with the Tools table, which shows it once as `registry`. `ambient` should leave out ids that `registry` holds.
- evidence: read
- severity: low
- size: line
- cause: dedupe rule applied in slottedTools but not in toolSlots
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

<!-- done: 4 findings, files read: 18 -->
