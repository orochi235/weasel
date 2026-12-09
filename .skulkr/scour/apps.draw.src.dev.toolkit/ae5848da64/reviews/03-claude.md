## Resolution widget puts a doubleClick/contextMenu hit on `target`, but the matcher reads `affordance`, so chrome targets never match those gestures
- where: apps/draw/src/dev/resolutionInput.ts:126 (synthesizeInput, `doubleClick` and `contextMenu` cases)
- scenario: In the Toolkit Builder's Resolution widget, pick gesture `doubleClick` (or `contextMenu`) and a `chrome: <kind>` target. `synthesizeInput` returns `{ kind: 'doubleclick', target: hit, ... }` with no `affordance`. `matchSpec` in packages/gestures/src/ui/match.ts:257-271 calls `matchTarget(e.affordance, ...)` for both kinds, so an `affordance:<kind>` binding sees `undefined` and never matches, and a `kindOf` predicate (hud's `hud.doubleClick` / `hud.contextMenu`, path-tools' `equalizeHandles.doubleClick` on a poise grip, select's group entry) gets `hit === undefined`. The widget reports "No binding matches this input" or the wrong winner, when the live canvas would fire the chrome binding. The hit should go on `affordance`, as the `click` case does. The file's header comment ("`doubleClick`/`contextMenu` specs run it against `event.target` instead — those event shapes have no `affordance` field") is also wrong: `DoubleClickEvent` and `ContextMenuEvent` both declare `affordance` (packages/gestures/src/ui/inputEvent.ts:218, 234).
- evidence: read
- severity: medium
- fix: apps/draw/src/dev/resolutionInput.ts
- size: line
- cause: event shape out of date with the matcher
- confidence: sure

## Wheel bindings with a target are matched against an event with no target, and the widget disables the target picker for wheel
- where: apps/draw/src/dev/resolutionInput.ts:110 (synthesizeInput, `wheel` case); apps/draw/src/dev/toolkit/ResolutionWidget.tsx:139 (`targetApplies`)
- scenario: `WheelSpec` has `target` (packages/gestures/src/ui/spec.ts:126), and `matchSpec` checks it (`matchTarget(e.affordance, spec.target, e.bodyTarget, e.bodyKind)`, match.ts:236). hud binds `{ kind: 'wheel', target: { kindOf: hudHitClaiming('wheel') } }` (packages/hud/src/tool.ts:247). The widget synthesizes a wheel event with no `affordance`, `bodyTarget` or `bodyKind`, and disables the target picker with the tooltip "target matching doesn't apply to a wheel event — it carries no target for the matcher to read". So a targeted wheel binding (a `body`, `kind:` or `affordance:` target, or a predicate needing a hit) can never be shown matching, and a user cannot pick a target to make it match. Wheel should resolve the picked target like click does, and `targetApplies` should be true for wheel. The code comment "Wheel specs never match on target" is false.
- evidence: read
- severity: medium
- fix: apps/draw/src/dev/resolutionInput.ts, apps/draw/src/dev/toolkit/ResolutionWidget.tsx
- size: function
- cause: stale assumption that wheel ignores target
- confidence: sure

## The button picker is offered for `pointerDown`, where the matcher accepts only the primary button
- where: apps/draw/src/dev/toolkit/ResolutionWidget.tsx:181 (button `Select` shown for `gesture === 'pointerDown'`); apps/draw/src/dev/resolutionInput.ts:63 (`button` doc)
- scenario: Pick `pointerDown` and button `middle` or `secondary`. `matchPress` (packages/gestures/src/ui/match.ts:181) uses `wants = spec.kind === 'drag' ? spec.button ?? 'primary' : 'primary'`, so no `pointerDown` binding can match a non-primary press, and the grid always says "No binding matches this input". The control offers a choice that has no effect except emptying the result, which goes against the widget's stated rule of not offering options nothing listens for. Show the button picker only for `drag`, or force `primary` for `pointerDown`.
- evidence: read
- severity: low
- fix: apps/draw/src/dev/toolkit/ResolutionWidget.tsx
- size: line
- cause: picker offered for a gesture whose spec has no button
- confidence: sure

## The key picker lists case variants of one key as separate choices that resolve identically
- where: apps/draw/src/dev/resolutionInput.ts:156 (keyNamesOf)
- scenario: `KeySpec.key` matches case-insensitively (packages/gestures/src/ui/spec.ts:96). If one binding names `'z'` and another `'Z'` (for example undo vs. a shift+z redo), `keyNamesOf` returns both as separate options, and picking either produces the same matches. The list should fold case, as the matcher does.
- evidence: read
- severity: low
- size: line
- cause: dedupe by exact string, not by matcher equivalence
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

<!-- done: 4 findings, files read: 18 -->
