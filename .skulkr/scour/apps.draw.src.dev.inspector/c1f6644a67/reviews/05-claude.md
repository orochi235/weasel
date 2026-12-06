# Findings: apps.draw.src.dev_1

## Navigating to an entry the active filter hides clears the selection and blanks the detail pane
- where: apps/draw/src/dev/RegistryInspector.tsx:115 (RegistryInspector, render-phase filter check)
- scenario: type `rect` in the filter, pick the `rect` shape kind, then click one of its "op factories" links (`ops.insert`). `onNavigate` calls `select({kind:'opKind', id:'insert'})`. On the next render the filter check runs `matchQuery('rect', {text:['insert','insert']})`, gets null, and calls `setSelectedKey(null)`. The pane drops to "Select an entry to see details." and the hash loses the selection. The same happens for a back/forward or hand-edited hash naming an entry outside the filter, and for a deep link drained while a filter is set. An explicit navigation should land on its target, either by clearing or widening the filter or by not applying the clear to a pick the user just made. Instead it throws away both the old and the new selection.
- evidence: read (RegistryInspector.tsx:112-121, onNavigate at :186, registry/src/match.ts matchQuery)
- severity: medium
- fix: apps/draw/src/dev/RegistryInspector.tsx
- size: function
- cause: filter-prune applies to programmatic picks
- confidence: sure

## A key route with a wildcard key renders as a keycap for the `*` key
- where: apps/draw/src/dev/detail/RouteBadge.tsx:52 (RouteBadge)
- scenario: `parseRoute('[initial] keyDown')` fills `arg: '*'` because `keyDown`'s descriptor has no default. `argIsKey` is true and `argIsDefault` is false (`desc.arg.default` is undefined), so the badge draws `<KeyCap label={keyLegendFromKey('*').label}>`, which looks like the asterisk key. It should read as "any key", muted like the other wildcard args. `keyDown(*)` and `keyUp` routes with no key take this path.
- evidence: read (routeGrammar.ts:152-153 fills `'*'`; gestures.ts:79 keyDown has no default)
- severity: low
- size: line
- cause: wildcard not distinguished from a key arg
- confidence: likely

## The Route token set's description shows a route grammar the parser rejects
- where: apps/draw/src/dev/badgeTokens.ts:178 (routeTokenSet.description)
- scenario: the Meta → Tokens page renders `set.description`, which shows routes as "Compound `phase.gesture.target[:modifiers]` signature". The samples directly under it, and `parseRoute`, use `[phase] gesture(arg) => target +mod`, and `parseRoute` throws on the dotted form ("phase brackets required"). A reader who copies the documented shape gets an invalid route. The comments at badgeTokens.ts:23 and :167 repeat the same stale form.
- evidence: read (routeGrammar.ts:120-121)
- severity: low
- size: line
- cause: stale grammar text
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

<!-- done: 3 findings, files read: 23 -->
