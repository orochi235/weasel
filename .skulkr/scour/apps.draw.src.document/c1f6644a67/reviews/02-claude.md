## Draw keeps its own hand-written list of path-effect kinds, so a new kind in core gets no routing kind and no name
- where: apps/draw/src/nodeKinds.ts:10 (EFFECT_KINDS)
- scenario: core's `PathEffect` union (packages/core/src/core/scene/pathEffects/effects.ts:45) is the source of truth for effect kinds. Draw restates it as a literal array typed `readonly EffectKind[]`. That type accepts a subset, so adding an effect to core still compiles. A node with the new kind then matches no effect routing entry. It falls through to `inferredNodeRouting` (it has no `path` or `text`, so it lands as a generic kind or none), and `effectNodeName` returns `undefined` for it. It should route and be named like every other effect. The same question is answered in two places: core's union and `PATH_EFFECT_SETTINGS_SCHEMA.children` on one side, this array on the other.
- evidence: read
- severity: low
- fix: apps/draw/src/nodeKinds.ts, packages/path-tools (derive from `PATH_EFFECT_SETTINGS_SCHEMA.children` keys, or a kind list exported by core)
- size: line
- cause: duplicated enumeration of a union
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
