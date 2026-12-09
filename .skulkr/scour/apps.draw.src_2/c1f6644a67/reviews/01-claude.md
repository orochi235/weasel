## Release compound path's key binding never fires on layouts where `|` is not Shift+key
- where: apps/draw/src/appCommands/actions.tsx:135 (releaseCompoundAction)
- scenario: the binding is `{ key: '|', mods: { shift: true } }` with no `code`. On German, French, Spanish, Italian and other common layouts `|` is typed with AltGr (reported as Ctrl+Alt, no Shift), so the spec's required Shift and its "no other mods" rule both miss and Shift+| does nothing; there is no physical-key `code` fallback like the one `toggleGridAction` carries for the same reason (`Digit3`). It should either bind by `code: 'Backslash'` with Shift or drop the Shift requirement.
- evidence: read
- severity: low
- fix: apps/draw/src/appCommands/actions.tsx
- size: line
- cause: key-glyph binding with a US-layout modifier assumption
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
