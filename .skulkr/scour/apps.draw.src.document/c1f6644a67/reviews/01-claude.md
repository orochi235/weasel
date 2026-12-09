## draw decides which options a format reads with its own rule, the opposite of the export package's on a format that lists none
- where: apps/draw/src/exportPage.ts:26 (reads)
- scenario: `reads` says a format with no `options` list reads every key, so `writeExport` hands it `scale` and `title`. `@weasel-js/export`'s `pickExportOptions` (packages/export/src/exportFormats.ts:102) answers the same question the other way: a format with no list reads only the shared options. Register a third-party format with no `options` list, export a page in it, and draw passes `scale: 2` and `title` into its `export(opts)`. A format that spreads its options into a writer then gets a 2× scale it never asked for, while any caller using `pickExportOptions` drops both. The question gets two answers in two places.
- evidence: read
- severity: low
- fix: apps/draw/src/exportPage.ts, packages/export/src/exportFormats.ts
- size: function
- cause: duplicate of pickExportOptions with an inverted default
- confidence: likely

## A family the browser swaps for another counts as installed, so the menu lists a face it can't draw
- where: apps/draw/src/fonts.ts:74 (isInstalled)
- scenario: on Windows, Chromium maps `Helvetica` to Arial. `72px "Helvetica", serif` measures as Arial, which differs from the `serif` baseline, so `isInstalled` returns true. `registerAvailableFonts` then enrolls "Helvetica" and the font menu shows it next to Arial. Picking it draws Arial, and a saved document names a face the machine does not have. The probe can only tell "some face other than the generic", not "this family".
- evidence: read (the alias is from what I know of Chromium on Windows; not run here)
- severity: low
- fix: apps/draw/src/fonts.ts
- size: function
- cause: width probe can't tell an alias from the family itself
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

<!-- done: 2 findings, files read: 17 -->
