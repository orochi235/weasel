## nodeKinds keeps its own copy of the path-effect kind list
- where: apps/draw/src/nodeKinds.ts:10 (EFFECT_KINDS)
- scenario: `EFFECT_KINDS` restates the `PathEffect['kind']` union by hand, beside path-tools' own `KINDS` (packages/path-tools/src/pathEffects/settingsForm.ts), which builds `PATH_EFFECT_SETTINGS_SCHEMA`. Add an effect kind to core and path-tools and draw's copy stays as it was. A node with the new effect then gets no routing kind of its own: it falls through to `inferredNodeRouting`, and since it carries neither `text` nor `path` it is classed wrong. `drawKindLabel` and `effectNodeName` also return `undefined` for it, though the settings schema holds its name. The type annotation does not catch a missing member, only an extra one.
- evidence: read
- severity: low
- fix: apps/draw/src/nodeKinds.ts, packages/path-tools/src/pathEffects/settingsForm.ts (export the kinds list, or derive it from the schema's sections)
- size: line
- cause: same decision answered in two places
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
