# Findings: apps.draw.src.dev_1

## The Tokens page's Gesture set lists route-grammar names, not the gesture names the inspector shows
- where: apps/draw/src/dev/badgeTokens.ts:52 (gestureTokenSet)
- scenario: Open Meta → Tokens. The Gesture set is built from `GESTURE_DESCRIPTORS` (packages/gestures/src/grammar/gestures.ts:72-91), whose names are route gestures: `keyDown`, `keyUp`, `keyHeld`. The inspector's Gestures category is built from `GESTURE_CATALOG_KEYS` (registryEntries.ts:229), which holds spec kinds: `key`, `keyHeld`, …. So the token set shows `keyDown` and `keyUp`, which never appear as a gesture name anywhere in the Bundle Inspector, and leaves out `key`, which does. Its description says the set covers "wherever a gesture name appears in the Bundle Inspector". Two lists answer "which gestures exist" for one page, and they disagree. The set should come from `GESTURE_CATALOG_KEYS`, the list the Gestures category and GestureDetail use.
- evidence: read
- severity: low
- fix: apps/draw/src/dev/badgeTokens.ts
- size: line
- cause: token set built from the route vocabulary instead of the spec-kind catalog
- confidence: sure

## Back/forward to a hash whose entry isn't in the tree keeps showing the previous entry
- where: apps/draw/src/dev/RegistryInspector.tsx:131 (hashchange handler)
- scenario: Select entry A, then go back or forward (or edit the URL) to `#/dev/registry?kind=icon&id=<name not in the tree>`. The handler calls `setPendingDeepLink(parsed)` but leaves `selectedKey` alone, so the tree highlight and the detail pane keep showing A while the URL names a different entry. The mirroring effect is suppressed while the link is pending (`if (!pendingDeepLink)`), so the URL and the view stay out of sync until the user picks something. A link to an entry that only arrives with the probe's snapshot does resolve later. A stale link (an entry that has been renamed, or an icon only another canvas setup registers) never resolves. The fix is to clear `selectedKey` when the link is queued, so the pane reads "Select an entry" until the link resolves.
- evidence: read
- severity: low
- size: line
- cause: queued deep link leaves the old selection in place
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
apps/draw/src/dev/detail/SlotDetail.tsx
apps/draw/src/dev/detail/shared.tsx
apps/draw/src/dev/detail/sourceLinks.tsx

<!-- done: 2 findings, files read: 22 -->
