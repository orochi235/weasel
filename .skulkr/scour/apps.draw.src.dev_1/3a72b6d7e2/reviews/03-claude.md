# Findings: apps.draw.src.dev_1

## A hash edit naming an entry that does not exist leaves the old entry on screen and stops the URL mirror
- where: apps/draw/src/dev/RegistryInspector.tsx:135 (hashchange handler in RegistryInspector)
- scenario: with `rect` selected, the user edits the URL to `#/dev/registry?kind=shapeKind&id=rectt` (a typo) or pastes a link to an entry this build doesn't have. `findEntry` misses, so the handler only calls `setPendingDeepLink(parsed)`, and `selectedKey` keeps `rect`. The detail pane goes on showing `rect` while the URL names something else. Because `pendingDeepLink` is non-null, the mirror effect at line 128 skips `writeSelectionToHash`, so the URL never comes back in line with what is shown. This lasts until the user picks something, since only `select` clears the pending link. Expected: the stale selection is cleared, or the URL is rewritten to the entry still shown. The deep link should only be held pending while the probe's first snapshot is outstanding.
- evidence: read
- severity: low
- fix: apps/draw/src/dev/RegistryInspector.tsx
- size: function
- cause: pending deep link kept with no bound, old selection not cleared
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
