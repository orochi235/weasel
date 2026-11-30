## RouteBadge re-implements devtools' route renderer and answers it differently
- where: apps/draw/src/dev/detail/RouteBadge.tsx:45 (RouteBadge)
- scenario: devtools' `gestureRouteSegments` (packages/devtools/src/views/GestureRoute.tsx:42) is the kit's renderer for a route string; RouteBadge copies it and diverges. (a) A wildcard arg such as `[initial] drag(*) => node` is muted there (`parsed.arg === '*'`) but drawn at full weight here, since only `desc.arg.default` mutes and drag's default is `primary`. (b) Key routes skip `foldKeyRoute`, so the folded key/modifier form the devtools tab shows differs from the Tokens page. (c) Optional modifiers (`?shift`) are drawn under the same `+` sigil as required ones, where devtools prints `?` per optional key. (d) No parse fallback: a route `parseRoute` rejects throws and takes down the Meta › Tokens detail, where devtools draws the raw text. Its own `modifierKeys` also duplicates devtools'.
- evidence: read
- severity: low
- fix: apps/draw/src/dev/detail/RouteBadge.tsx, apps/draw/src/dev/detail/MetaDetail.tsx
- size: function
- cause: duplicated renderer instead of using `GestureRoute`/`gestureRouteSegments`
- confidence: sure

## Gesture token set names route-grammar gestures, not the inspector's gesture vocabulary, and omits most of them
- where: apps/draw/src/dev/badgeTokens.ts:47 (GESTURE_VALUES)
- scenario: The set's description says it covers "every gesture channel" in the Bundle Inspector, but the inspector's Gestures category is `GESTURE_CATALOG_KEYS` (spec kinds: `key`, `keyHeld`, `pinch`, `hover`, `contextMenu`, `longPress`, `multiTouch`, `multiTouchTap`, `drop`, `carry`, `paste`, …). The token list has `keyDown`/`keyUp` (route names; no catalog entry is `keyDown`) and lacks `key` and ten other kinds, so the Tokens page previews a set that doesn't match the entries it claims to style.
- evidence: read
- severity: low
- fix: apps/draw/src/dev/badgeTokens.ts
- size: line
- cause: hand-kept list instead of GESTURE_CATALOG_KEYS
- confidence: sure

## Route token docs describe a route grammar the samples don't use
- where: apps/draw/src/dev/badgeTokens.ts:162 (ROUTE_SAMPLES / routeTokenSet, also RouteTokenSet doc at :22)
- scenario: The doc comments and the set's user-visible description call routes "`phase.gesture.target[:modifiers]`" strings, and say `RegistryDetail.tsx` holds the renderer; the samples (and `parseRoute`) use the `[phase] gesture(arg) => target +mod` grammar and the renderer is `detail/RouteBadge.tsx`. The Tokens page shows the wrong grammar to the reader.
- evidence: read
- severity: low
- fix: apps/draw/src/dev/badgeTokens.ts
- size: line
- cause: stale doc after grammar change
- confidence: sure

## toolNameColumn says it renders a navigating EntryLink but renders plain text
- where: apps/draw/src/dev/detail/GestureDetail.tsx:166 (toolNameColumn)
- scenario: The docstring promises a clickable EntryLink to the matching tool entry; the column renders `r.tool.label ?? r.id` as text and takes no `onNavigate`, and the tree has no tool category to navigate to. Gesture, phase-output and slot details offer no link despite the documented behavior.
- evidence: read
- severity: low
- fix: apps/draw/src/dev/detail/GestureDetail.tsx
- size: line
- cause: stale doc
- confidence: sure

## Mount effect erases a pending deep link from the URL before it resolves
- where: apps/draw/src/dev/RegistryInspector.tsx:125 (RegistryInspector, hash-mirroring effect)
- scenario: Open `#/dev/registry?kind=propertiesKind&id=…` (or an icon only an action names): the entry depends on the probe's snapshot, so it isn't in `nodes` on first render and `selectedKey` stays null. The effect then runs `writeSelectionToHash(null)`, replacing the URL with `#/dev/registry` while `pendingDeepLink` still waits. A reload or copied URL in that window loses the selection, and if the entry never arrives the link is silently dropped. The effect should skip writing while a deep link is pending.
- evidence: read
- severity: low
- size: line
- cause: hash mirror ignores pendingDeepLink
- confidence: likely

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

<!-- done: 5 findings, files read: 23 -->
