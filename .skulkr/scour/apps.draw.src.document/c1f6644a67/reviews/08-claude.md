# Findings: apps.draw.src.part1_3

## draw keeps its own list of path-effect kinds, separate from path-tools' list, and the type does not force them to match
- where: apps/draw/src/nodeKinds.ts:11 (EFFECT_KINDS)
- scenario: `EFFECT_KINDS` is typed `readonly EffectKind[]`, so TypeScript does not require it to list every kind. A new `PathEffect` kind added to core's union and to path-tools' `KINDS` in `settingsForm.ts` would leave draw's list short. Nodes of that kind then get no routing entry ahead of `text`/`path`: `DRAW_NODE_ROUTING` cannot classify them. They also get no title, because `drawKindLabel` and `effectNodeName` fall through to `undefined` or the capitalized key, while the settings section and the menu name them. Today the two lists match. This is one decision answered in two places.
- evidence: read (core `effects.ts:45` union and path-tools `settingsForm.ts` `KINDS` both define the set)
- severity: low
- fix: apps/draw/src/nodeKinds.ts, packages/path-tools/src/pathEffects/settingsForm.ts (export KINDS, or derive from the schema's sections)
- size: line
- cause: duplicated enumeration of effect kinds
- confidence: sure

## Enabling machine-font outlines also fetches local outlines for families a document auto-enrolled, not only the menu's families
- where: apps/draw/src/fonts.ts:124 (enableMachineFontOutlines)
- scenario: Under the `'canvas'` fallback policy, a document that names a family which is not a candidate (say "Avenir Next") gets that family auto-enrolled. `listCanvasFonts()` then returns it with `enrollment: 'auto'` (`dynamicAtlas.ts:165`). `enableMachineFontOutlines` passes every family from `listCanvasFonts()`, so it also upgrades that one, although its doc says it is "scoped to the families already in the menu". `disableMachineFontOutlines` reads the same list, so an auto-enrollment that has lapsed by then leaves that family's outline registrations behind. Both functions should read the families `registerAvailableFonts` enrolled (its `families`), or filter for `enrollment === 'explicit'`.
- evidence: read
- severity: low
- fix: apps/draw/src/fonts.ts
- size: function
- cause: listCanvasFonts includes auto-enrolled families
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
