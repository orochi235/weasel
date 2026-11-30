## The Tokens panel's Gesture set lists route-grammar names, not the gesture kinds the inspector badges
- where: apps/draw/src/dev/badgeTokens.ts:52 (gestureTokenSet)
- scenario: Open Meta → Tokens. The Gesture set's rows come from `GESTURE_DESCRIPTORS` (`keyDown`, `keyUp`, `keyHeld`, …), but every gesture page the inspector draws with `GESTURE_BADGE_PROPS` is a `GestureSpec['kind']` from `GESTURE_CATALOG_KEYS` (`key`, `keyHeld`, …; apps/draw/src/dev/registryEntries.ts:229). So the catalog shows `keyDown` and `keyUp`, which never get a badge anywhere in the inspector, and leaves out `key`, which does. Its description says it is "used wherever a gesture name appears in the Bundle Inspector", and it does not match what is there.
- evidence: read (packages/gestures/src/grammar/gestures.ts:72-91 names; registryEntries.ts:229-233 kinds)
- severity: low
- fix: apps/draw/src/dev/badgeTokens.ts
- size: line
- cause: two gesture vocabularies, wrong one picked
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

<!-- done: 1 findings, files read: 22 -->
