## A hash change naming an entry that never resolves leaves the old selection shown and freezes the URL mirror
- where: apps/draw/src/dev/RegistryInspector.tsx:132 (hashchange handler), :127 (hash-mirror effect)
- scenario: with entry A selected, the user edits the URL (or goes back) to `#/dev/registry?kind=opKind&id=typo`. The handler finds no entry, so it calls `setPendingDeepLink(parsed)` and leaves `selectedKey` as A. The detail pane keeps showing A while the URL names `typo`. Because `pendingDeepLink` is non-null, the mirror effect stops writing the hash, so a filter edit that clears the selection (`changeFilter` → `setSelectedKey(null)`) leaves the stale `?kind=…&id=typo` in the URL. Nothing clears the pending link unless an entry with that id appears or the user picks something. What should happen: an unresolved link should clear the selection, or the pending link should drop once a snapshot has arrived and the entry is still missing.
- evidence: read
- severity: low
- size: function
- cause: a pending deep link with no expiry also gates the hash write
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
apps/draw/src/dev/detail/SlotDetail.tsx
apps/draw/src/dev/detail/shared.tsx
apps/draw/src/dev/detail/sourceLinks.tsx

<!-- done: 1 findings, files read: 22 -->
