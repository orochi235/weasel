# Findings: apps.draw.src.dev_1

## A hash edit naming an entry not yet in the tree leaves the previous entry in the detail pane
- where: apps/draw/src/dev/RegistryInspector.tsx:135 (hashchange handler in RegistryInspector)
- scenario: with entry A selected, the user edits the URL to `#/dev/registry?kind=icon&id=<glyph not listed yet>` (or to a stale link whose entry never appears). The handler only calls `setPendingDeepLink(parsed)`. `selectedKey` stays A, so the pane still shows A while the URL names B. The hash-sync effect is also gated off while a link is pending, so if B never resolves the page stays in that mismatched state until the user clicks something. It should clear the selection, or show an empty pane, while the link is pending.
- evidence: read
- severity: low
- fix: apps/draw/src/dev/RegistryInspector.tsx
- size: line
- cause: pending deep link set without clearing the current selection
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
