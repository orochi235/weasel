## Importing the UI glyph table alone leaves its qualified names unavailable
- where: packages/ui/src/icons.gen.ts:723 (IconName augmentation)
- scenario: A TypeScript app imports `icons` from `@weasel-js/ui/icons` to register the UI glyph table, then calls `scopedIcon<never>('my-app')('ui:close')`. With no import that reaches the UI root declarations, TypeScript rejects `ui:close` even though the imported table contains it. Loading the glyph table should also make its qualified names available to the typed icon helper.
- evidence: read
- severity: medium
- fix: packages/icons/scripts/lib/modules.mjs, packages/ui/src/icons.table.ts
- size: line
- cause: table entry point does not load the name augmentation
- confidence: sure

## Files read

packages/ui/src/icons.gen.ts

<!-- done: 1 findings, files read: 1 -->
