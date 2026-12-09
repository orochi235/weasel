## Release-compound key needs Shift, so layouts that type `|` without Shift can't reach it
- where: apps/draw/src/appCommands/actions.tsx:139 (releaseCompoundAction)
- scenario: The binding is `{ key: '|', mods: { shift: true } }`. A spec's mods must match exactly, and on German, Swiss and Nordic layouts `|` is typed with AltGr (Alt+Ctrl), not Shift. So the event arrives as key `|` with no shift, and the shortcut never fires there. On US/UK it works. The binding should leave Shift out (the key already says `|`), or say Shift doesn't matter.
- evidence: read
- severity: low
- fix: apps/draw/src/appCommands/actions.tsx
- size: line
- cause: modifier pinned for a glyph whose modifier varies by layout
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
