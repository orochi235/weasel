# Findings: apps.draw.src.dev_2

## Resolution widget puts a double-click's and context menu's hit in `target`, but the matcher reads `affordance`, so chrome and predicate targets never match those gestures
- where: apps/draw/src/dev/resolutionInput.ts:139 (synthesizeInput, `doubleClick` and `contextMenu` cases)
- scenario: Toolkit Builder → Resolution, gesture `doubleClick` or `contextMenu`, target `chrome: <k>` (for example a `layer:<id>` affordance). `synthesizeInput` returns `{ kind: 'doubleclick', target: { kind }, … }` with no `affordance`. `matchSpec` (packages/gestures/src/ui/match.ts:257-271) calls `matchTarget(e.affordance, …)` for both gestures, so an `affordance:<k>` binding gets `undefined`, never matches, and the widget says "No binding matches this input". A `{ kindOf }` predicate binding on these gestures also gets `undefined` instead of the synthesized hit. The fix is to set `affordance: hit`, as the `click` case already does. The module's doc comment (lines 19-21) and the case comments repeat the outdated claim that DoubleClickEvent has no `affordance` field; `DoubleClickEvent` and `ContextMenuEvent` both declare it (packages/gestures/src/ui/inputEvent.ts:218, 234).
- evidence: read
- severity: medium
- fix: apps/draw/src/dev/resolutionInput.ts
- size: line
- cause: event shape written against an older matcher
- confidence: sure

## Resolution widget treats wheel as having no target, but wheel specs match on target, so target-gated wheel bindings never resolve
- where: apps/draw/src/dev/toolkit/ResolutionWidget.tsx:136 (targetApplies); apps/draw/src/dev/resolutionInput.ts:121 (synthesizeInput, `wheel` case)
- scenario: `WheelSpec` has `target` (packages/gestures/src/ui/spec.ts:126), and `matchSpec` checks `matchTarget(e.affordance, spec.target, e.bodyTarget, e.bodyKind)` for wheel (match.ts:236). The widget disables the target picker for `wheel` ("it carries no target for the matcher to read"), and `synthesizeInput` builds a wheel event with no `affordance`, `bodyTarget` or `bodyKind`. Any wheel binding with a string target (`empty`, `kind:…`, `affordance:…`) therefore never shows as a candidate, whatever the user picks. A predicate one, such as the HUD's `{ kind: 'wheel', target: { kindOf: hudHitClaiming('wheel') } }` (packages/hud/src/tool.ts:247), is called with no hit. The fix is to treat wheel like click: enable the picker and spread `resolveTarget` into the wheel event.
- evidence: read
- severity: low
- fix: apps/draw/src/dev/resolutionInput.ts, apps/draw/src/dev/toolkit/ResolutionWidget.tsx
- size: function
- cause: stale "wheel has no target" assumption
- confidence: sure

## Resolution widget offers a button for `pointerDown`, but a non-primary press never makes a `'press'` dispatch, so those picks always come back empty
- where: apps/draw/src/dev/toolkit/ResolutionWidget.tsx:181 (button picker shown for `pointerDown`); apps/draw/src/dev/resolutionInput.ts:150 (synthesizeInput, `pointerDown` case)
- scenario: Pick gesture `pointerDown` and button `middle` or `secondary`. `synthesizeInput` emits `{ kind: 'pointerdown', stage: 'press', pointerButton: 'middle' }`. `matchPress` requires `'primary'` for every `pointerDown` spec (match.ts:181), and the real recognizer never produces a press stage for a non-primary button (inputEvent.ts:111-113). So the widget reports "No binding matches" for an input that cannot happen, rather than limiting the button picker to `drag`.
- evidence: read
- severity: low
- fix: apps/draw/src/dev/toolkit/ResolutionWidget.tsx
- size: line
- cause: picker offers an impossible event
- confidence: sure

## Tools widget works out tool-switch keys differently from the canvas, so with no actions scope it shows no keys for tools that have them
- where: apps/draw/src/dev/toolkit/ToolsWidget.tsx:20 (ToolsWidget)
- scenario: `ToolsWidget` calls `toolShortcutsOf(actions, ids)` itself. That returns nothing when `actions` holds no `tool.activate`, for example with no ActionsProvider mounted, a case the Actions widget's empty-state text anticipates. The canvas's own `ToolsApi.shortcuts` (`useToolShortcuts`, packages/routing/src/tools/useToolShortcuts.ts:23) falls back to `declaredToolShortcuts`, and the Bundle Inspector reads that (`registryProbe.tsx`, `getOwn(tools.shortcuts, t.id)`). So the Switch column comes out blank while V, P, T… still switch tools. The same question gets two answers in two places. `useToolReflection` already holds `api.shortcuts` (it includes them in `toolSetSignature`) and could expose them for the widget to read.
- evidence: read
- severity: low
- fix: apps/draw/src/dev/toolkit/useToolReflection.ts, apps/draw/src/dev/toolkit/ToolsWidget.tsx
- size: function
- cause: duplicate shortcut derivation without fallback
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
