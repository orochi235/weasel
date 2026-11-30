# Findings: apps.draw.src.dev_1

## RouteBadge draws a wildcard key arg as a `*` keycap, so "any key" reads as the Asterisk key
- where: apps/draw/src/dev/detail/RouteBadge.tsx:47 (RouteBadge)
- scenario: a route `[initial] keyDown` (or `keyDown(*)`, `keyUp`, `keyHeld`). `parseRoute` fills an omitted free arg with `'*'` (packages/gestures/src/grammar/routeGrammar.ts:153, keyDown's arg has no default), so `hasArg` and `argIsKey` are both true and the badge renders `<KeyCap label={keyLegendFromKey('*').label}>`: a keycap for the `*` key. It should read as a wildcard (muted, or "any key"), the way the component's own doc says wildcards are muted. The same path leaves `drop`/`paste`/`carry`'s `(*)` unmuted, because `argIsDefault` only checks `desc.arg.default`, which those free args don't have.
- evidence: read
- severity: low
- fix: apps/draw/src/dev/detail/RouteBadge.tsx
- size: line
- cause: wildcard arg not told apart from a literal value
- confidence: sure

## The Tokens panel describes routes in a grammar the inspector no longer parses
- where: apps/draw/src/dev/badgeTokens.ts:173 (routeTokenSet.description)
- scenario: open Meta › Tokens in the Bundle Inspector. The Route set's description, shown through `InlineMarkdown`, says routes are a "Compound `phase.gesture.target[:modifiers]` signature". The samples listed right under it (`[initial] drag => node +shift`) and `parseRoute` use the bracketed v3 form, `[phases] gesture(arg) => target +mod`, and a string in the described form throws in `parseRoute` ("phase brackets required"). The same stale form is in the `RouteTokenSet` and `ROUTE_SAMPLES` docs (lines 23, 157).
- evidence: read
- severity: low
- size: line
- cause: description not updated with the route grammar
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

<!-- done: 2 findings, files read: 23 -->
