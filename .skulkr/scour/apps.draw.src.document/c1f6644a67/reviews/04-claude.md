# Findings: apps.draw.src.part1_3

None I would defend to a fixer. Checked and cleared:

- `drawPrefsDialog.tsx` `solo`: the inverted mapping through `soloChanges` (`packages/ui-input/src/solo.ts`) gives "this row's flag on and every other row's off" and turns them all back off once that already holds.
- `exportPage.ts`: the selection region's `scale` and the PNG's `opts.scale` are read separately (`selectionRegion.ts`, `regionPng.ts`), so the scale is not applied twice.
- `fileCommands.ts`: `isPaperSize` uses `Object.hasOwn`, so no prototype lookup.
- `loupePrefs.ts`: the default of 8 lies within `LOUPE_FACTOR_MIN`/`MAX` (1–64).
- `main.tsx`: `openSession` is memoized; `registerDefaultFont` is idempotent registration.
- `fonts.ts`: the probe logic handles a family that is a generic's default.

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
