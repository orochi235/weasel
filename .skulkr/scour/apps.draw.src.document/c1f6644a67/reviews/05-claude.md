# Findings: apps.draw.src.part1_3

## Every hot reload of main.tsx adds another `vite:preloadError` listener that is never removed
- where: apps/draw/src/main.tsx:22 (module body, `reloadOnStaleChunks()`)
- scenario: in dev, each HMR re-evaluation of `main.tsx` calls `reloadOnStaleChunks()` again, which adds a fresh `window` listener (apps/shared/chunkReload.ts:54) that nothing removes. The module's `import.meta.hot.dispose` releases the fonts and exports but not this listener, so after N reloads N listeners fire on one preload error. It should either be released in the dispose hook or registered only once.
- evidence: read
- severity: low
- fix: apps/draw/src/main.tsx, apps/shared/chunkReload.ts
- size: line
- cause: setup with no disposer outside the HMR dispose
- confidence: likely

## Files read
apps/draw/src/documentUnits.ts
apps/draw/src/drawDocument.ts
apps/draw/src/drawFeatures.ts
apps/draw/src/drawPrefsDialog.tsx
apps/draw/src/exportPage.ts
apps/draw/src/fileCommands.ts
apps/draw/src/fileNotices.ts
apps/draw/src/firstRunNotice.ts
apps/draw/src/fonts.ts
apps/draw/src/icons.gen.ts
apps/draw/src/icons.table.ts
apps/draw/src/loupePrefs.ts
apps/draw/src/main.tsx
apps/draw/src/menuBar.ts
apps/draw/src/menus.ts
apps/draw/src/newShapePaint.ts
apps/draw/src/nodeKinds.ts

<!-- done: 1 findings, files read: 17 -->
