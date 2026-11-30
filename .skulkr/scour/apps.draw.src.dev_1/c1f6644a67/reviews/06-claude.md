## The Tokens panel's Gesture set lists gesture names that are not `GestureSpec` kinds and misses most of the real ones
- where: apps/draw/src/dev/badgeTokens.ts:47 (GESTURE_VALUES)
- scenario: Bundle Inspector → Meta → Tokens → Gesture. It shows `click, pointerDown, doubleClick, drag, wheel, keyDown, keyUp`. The Gestures category beside it (`GESTURE_CATALOG_KEYS` in `registryEntries.ts:229`, checked against `GestureSpec['kind']`) lists `key` rather than `keyDown`/`keyUp`, plus `pinch, keyHeld, contextMenu, multiTouch, multiTouchTap, hover, longPress, drop, carry, paste`, none of which appear here. The set's own description says it covers "every gesture channel". So the catalog answers "what are the gestures" two ways, and the hand-kept one is wrong.
- evidence: read
- severity: low
- fix: apps/draw/src/dev/badgeTokens.ts, apps/draw/src/dev/registryEntries.ts
- size: line
- cause: hand-maintained duplicate of GESTURE_CATALOG_KEYS
- confidence: sure

## The Tokens panel's Entry-kind set does not match the kind badges detail panels draw
- where: apps/draw/src/dev/badgeTokens.ts:143 (KIND_VALUES)
- scenario: `PropertiesKindDetail` (`detail/KindDetail.tsx:89`) draws a `properties-kind` kind badge, which the set leaves out. The set also lists `tool`, `action`, `route target`, `modifier set`, `group` and `phase`, and no detail panel draws a kind badge for any of them: `RegistryDetail` has no tool, action, route or group entries at all. The panel claims to catalog the kind badges, but its list has drifted away from the ones actually drawn.
- evidence: read
- severity: low
- fix: apps/draw/src/dev/badgeTokens.ts, apps/draw/src/dev/detail/KindDetail.tsx
- size: line
- cause: hand-kept list, not derived from where KindBadge is used
- confidence: sure

## The Route token set describes route strings in an obsolete notation
- where: apps/draw/src/dev/badgeTokens.ts:180 (routeTokenSet.description)
- scenario: Tokens → Route shows the caption "Compound `phase.gesture.target[:modifiers]` signature", directly above samples written in the current grammar (`[initial] drag => node +shift`, which `parseRoute` in `packages/gestures/src/grammar/routeGrammar.ts:117` requires: phase brackets, `=>` target, `+`/`?` modifiers). A reader learning the notation from this caption writes routes that `parseRoute` rejects ("phase brackets required").
- evidence: read
- severity: low
- size: line
- cause: description not updated with the v3 route grammar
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
