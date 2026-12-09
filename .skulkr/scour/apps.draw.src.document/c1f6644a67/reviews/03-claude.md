# Findings: apps.draw.src.part1_3

No defect I would defend to a fixer. I checked these candidates against the code and cleared each one:

- `drawPrefsDialog.tsx` `solo`: traced it through `soloChanges` (`packages/ui-input/src/solo.ts`). The inverted flags come out as the doc says: the clicked row on, the rest off, and every row off again on a second Alt-click.
- `fileCommands.ts` `useSyncExternalStore(…, exportFormats)`: the snapshot is cached on the registry's entries (`packages/export/src/exportFormats.ts:49`), so it doesn't loop.
- `fileCommands.ts` `isPaperSize`: checks with `Object.hasOwn`, so no prototype lookup.
- `exportPage.ts` `exportSelectionFile`: the region's `scale` only measures stroke overhang, and `PNG_SCALE` is applied once (`selectionRegion.ts:12`).
- `menus.ts`: editor menu defs with the same id merge, and the draw def's `when` matches the editor's.
- `fonts.ts` `disableMachineFontOutlines`: the baked Inter is registered as `sans-serif` through `registerFont`, not as a canvas font, so this never unregisters it.
- `nodeKinds.ts`: `EFFECT_KINDS` lists all seven `PathEffect` kinds in core (`effects.ts:45`).
- `main.tsx` HMR re-run: the entry module doesn't call `import.meta.hot.accept`, so an edit does a full reload and nothing registers twice.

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

<!-- done: 0 findings, files read: 17 -->
