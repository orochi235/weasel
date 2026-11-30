# Findings: apps.draw.src.dev_1

## Navigating to an entry while a filter is active silently drops the selection
- where: apps/draw/src/dev/RegistryInspector.tsx:117 (RegistryInspector, the render-phase "Clear selection when the active filters narrow past the selected entry" check)
- scenario: type `rect` in the filter, pick the `rect` shape kind, then click its `ops.insert` link under "op factories" (`onNavigate` → `select({kind:'opKind', id:'insert'})`). On the next render the clear check runs `matchQuery('rect', {text: ['insert','insert']})`, gets null, and calls `setSelectedKey(null)`, so the detail pane falls back to "Select an entry to see details." and the click appears to do nothing. Browser back/forward to a `?kind=…&id=…` hash (the `hashchange` handler's `select(parsed)`) and a deep link drained from `pendingDeepLink` hit the same check. Expected: the navigation lands on the target, either by clearing or widening the filter, or by limiting the auto-clear to filter edits.
- evidence: read (traced `select` → re-render → clear check; `matchQuery` in packages/registry/src/match.ts:22 returns null on a text miss)
- severity: medium
- fix: apps/draw/src/dev/RegistryInspector.tsx
- size: function
- cause: auto-clear applied to every selection, not just to filter changes
- confidence: sure

## The Tokens panel's gesture set lists 7 of the grammar's gestures while claiming to cover every one
- where: apps/draw/src/dev/badgeTokens.ts:47 (GESTURE_VALUES)
- scenario: Meta → Tokens → Gesture says "One consistent style for every gesture channel", but `GESTURE_VALUES` is a hand-kept copy that omits `hover`, `pinch`, `keyHeld`, `contextMenu`, `longPress`, `multiTouch`, `multiTouchTap`, `drop` and `paste`, all present in `GESTURE_DESCRIPTORS` (packages/gestures/src/grammar/gestures.ts:71). Expected: the list derives from `GESTURE_DESCRIPTORS` so it can't drift.
- evidence: read
- severity: low
- size: line
- cause: hand-maintained copy of the gesture taxonomy
- confidence: sure

## The entry-kind token set omits a kind the detail panels render
- where: apps/draw/src/dev/badgeTokens.ts:144 (KIND_VALUES)
- scenario: `PropertiesKindDetail` renders `<KindBadge label="properties-kind" />` (detail/KindDetail.tsx:89), and the kind badges also show `trait` values, but neither is in `KIND_VALUES`. The set's description says it "Identifies what kind of catalog entry a detail panel is describing", so the Tokens catalog leaves out a kind the inspector actually shows. Meanwhile `tool`, `action`, `phase`, `route target`, `modifier set` and `group` are listed although no panel in this area renders them any more (the tool/action/route pages moved to the devtools panel).
- evidence: read
- severity: low
- size: line
- cause: hand-kept list not updated when panels changed
- confidence: likely

## The route token set describes an obsolete route grammar to the reader
- where: apps/draw/src/dev/badgeTokens.ts:175 (routeTokenSet.description; also the RouteTokenSet and ROUTE_SAMPLES docs at :22 and :158)
- scenario: Meta → Tokens → Route shows "Compound `phase.gesture.target[:modifiers]` signature", but routes are `[phase] gesture(arg) => target +mod` (routeGrammar.ts:4; the samples directly below it use that form). A reader copying the described form gets a route `parseRoute` rejects. The doc at :22 also places the renderer in `RegistryDetail.tsx`; it is `detail/RouteBadge.tsx`.
- evidence: read
- severity: low
- size: line
- cause: description not updated with the v3 grammar
- confidence: sure

## Files read
apps/draw/src/dev/AssetsPage.module.css
apps/draw/src/dev/AssetsPage.tsx
apps/draw/src/dev/DevShell.tsx
apps/draw/src/dev/DevtoolsSidebarPanel.module.css
apps/draw/src/dev/DevtoolsSidebarPanel.tsx
apps/draw/src/dev/RegistryDetail.tsx
apps/draw/src/dev/RegistryInspector.module.css
apps/draw/src/dev/RegistryInspector.tsx
apps/draw/src/dev/SchemaTable.tsx
apps/draw/src/dev/ToolkitBuilder.module.css
apps/draw/src/dev/ToolkitBuilder.tsx
apps/draw/src/dev/badgeTokens.ts
apps/draw/src/dev/detail/BundleDetail.tsx
apps/draw/src/dev/detail/ExportsDetail.tsx
apps/draw/src/dev/detail/GestureDetail.tsx
apps/draw/src/dev/detail/IconDetail.tsx
apps/draw/src/dev/detail/KindDetail.tsx
apps/draw/src/dev/detail/MetaDetail.tsx
apps/draw/src/dev/detail/OpDetail.tsx
apps/draw/src/dev/detail/RouteBadge.tsx
apps/draw/src/dev/detail/SlotDetail.tsx
apps/draw/src/dev/detail/shared.tsx
apps/draw/src/dev/detail/sourceLinks.tsx

<!-- done: 4 findings, files read: 23 -->
