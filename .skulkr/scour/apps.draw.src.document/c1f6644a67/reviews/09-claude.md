# Findings: apps.draw.src.part1_3

No defects found. Checked and cleared:
- `drawPrefsDialog.tsx` `solo`: the inverted flags passed to `soloChanges` (packages/ui-input/src/solo.ts) give "this row's flag on, others off" and "all off when already soloed", as the doc says.
- `fileCommands.ts` `useSyncExternalStore(…, exportFormats)`: `exportFormats` caches its array per registry snapshot, so it doesn't loop.
- `fileCommands.ts` New: `replacePages` removes every root before it makes the page, so a new document starts empty.
- `nodeKinds.ts` `EFFECT_KINDS` lists every kind in core's `PathEffect` union.
- `exportPage.ts`: the option filtering and the `.svg`-stripped base names are correct.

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
