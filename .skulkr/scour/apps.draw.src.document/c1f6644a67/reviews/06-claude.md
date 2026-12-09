# Findings: apps.draw.src.part1_3

No defects found that I would defend to the fixer. Checked and cleared: `soloChanges` inversion in
`SurfacesEditor.solo`, `Checkbox` `onChange(v, held)` signature, `isPaperSize` own-key guard,
`EFFECT_KINDS` against core's `PathEffect` union (all seven kinds covered), `CONTENT_KEYS` against
`WeaselDrawData` keys, export option filtering against `warnUnreadOptions`, the selection-export null
guard against `selectionRegionSource`'s throw, and the `view.*` menu ids against registered actions.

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
