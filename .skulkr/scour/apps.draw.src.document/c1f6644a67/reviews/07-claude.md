# Findings: apps.draw.src.part1_3

## The font probe counts a metric-compatible substitute as the named family being installed
- where: apps/draw/src/fonts.ts:76 (isInstalled)
- scenario: Chrome on Linux, where fontconfig resolves `"Helvetica"`, `"Arial"`, `"Times New Roman"` and `"Courier New"` to Liberation or Nimbus substitutes. `72px "Arial", serif` measures as Liberation Sans, which differs from the `serif` baseline, so Arial is enrolled and listed. The menu then offers several "families" that all draw the same substitute, and a document saves the name of a font the machine does not have. The probe compares widths only against the generics. It has no way to tell a real face from an alias.
- evidence: read
- severity: low
- fix: apps/draw/src/fonts.ts
- size: function
- cause: width-only probe can't see a fontconfig alias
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
