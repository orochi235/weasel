## Navigating to an entry the text filter excludes clears the selection instead of showing it
- where: apps/draw/src/dev/RegistryInspector.tsx:113 (RegistryInspector, render-phase filter check)
- scenario: type `rect` in the filter, select the `rect` shape kind, click its `ops.insert` link (EntryLink → onNavigate → select({kind:'opKind', id:'insert'})). The next render finds `insert` does not match `rect` and calls setSelectedKey(null), so the detail pane drops to "Select an entry to see details." and the link appears to do nothing. The same happens for a hashchange deep link (back/forward, pasted URL) to an entry the current filter hides. Navigation should show the target (or clear the filter), not erase the selection.
- evidence: read
- severity: medium
- fix: apps/draw/src/dev/RegistryInspector.tsx
- size: function
- cause: filter-narrowing check applied to programmatic selections too
- confidence: likely

## The Tokens page's gesture set lists route names, not the catalog's gesture kinds
- where: apps/draw/src/dev/badgeTokens.ts:47 (GESTURE_VALUES)
- scenario: Meta → Tokens shows gesture values `keyDown` and `keyUp`, while the inspector's Gestures category (GESTURE_CATALOG_KEYS in registryEntries.ts) names that gesture `key` and also lists `pinch`, `keyHeld`, `hover`, `longPress`, `contextMenu`, `multiTouch`, `multiTouchTap`, `drop`, `carry`, `paste`, none of which appear here. The set described as "every gesture channel" answers the gesture list differently from the catalog; it should derive from GESTURE_CATALOG_KEYS.
- evidence: read
- severity: low
- fix: apps/draw/src/dev/badgeTokens.ts
- size: line
- cause: hand-kept duplicate of the gesture list
- confidence: sure

## Route token set describes a route grammar the samples don't use
- where: apps/draw/src/dev/badgeTokens.ts:162 (routeTokenSet.description, ROUTE_SAMPLES doc, RouteTokenSet doc)
- scenario: the Tokens page shows "Compound `phase.gesture.target[:modifiers]` signature … Used in tool / route-target / modifier-set detail panels", directly above samples written `[initial] drag => node +shift`; no tool, route-target or modifier-set detail panel exists in RegistryDetail's switch. The user-facing text documents a retired grammar and panels.
- evidence: read
- severity: low
- fix: apps/draw/src/dev/badgeTokens.ts
- size: line
- cause: stale description after the v3 route grammar
- confidence: sure

## Entry-kind token set lists kinds the inspector no longer has
- where: apps/draw/src/dev/badgeTokens.ts:140 (KIND_VALUES)
- scenario: Tokens lists `tool`, `action`, `phase`, `route target`, `modifier set`, `group`, `public export` as entry kinds, but TreeEntry kinds rendered by RegistryDetail are bundle/shapeKind/propertiesKind/icon/opFactory/gesture/phaseOutput/opKind/slot/exports/meta, and KindDetail renders `properties-kind`, which is missing from the set. The catalog misreports which kind badges exist.
- evidence: read
- severity: low
- fix: apps/draw/src/dev/badgeTokens.ts
- size: line
- cause: hand-kept list drifted from TreeEntry kinds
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
