## Release compound path's key is unreachable on layouts where `|` is not Shift+key
- where: apps/draw/src/appCommands/actions.tsx:134 (releaseCompoundAction)
- scenario: the binding is `{ key: '|', mods: { shift: true } }` with no `code`. On German, French, Spanish and Italian layouts `|` is typed with AltGr (which reports ctrl+alt, with no shift). A spec with explicit mods matches only that exact modifier set, so `Shift+|` never fires there. It should either match on the produced key with any modifiers or bind a `code` the way `view.grid` binds `Digit3`.
- evidence: read
- severity: low
- fix: apps/draw/src/appCommands/actions.tsx
- size: line
- cause: modifier set tied to the US layout
- confidence: likely

## Files read
apps/draw/src/Workspace.tsx
apps/draw/src/adapterPublishers.tsx
apps/draw/src/app.css
apps/draw/src/appCommands/actions.tsx
apps/draw/src/appCommands/depSchemaAugmentation.ts
apps/draw/src/appCommands/index.ts
apps/draw/src/booleansAdapter.ts
apps/draw/src/colorMode.tsx
apps/draw/src/constraintKeys.ts
apps/draw/src/docBackground.ts
apps/draw/src/docPersistence.ts

<!-- done: 1 findings, files read: 11 -->
