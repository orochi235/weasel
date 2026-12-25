## MARK_GROUP documentation implies that badge glyphs must come from the Marks group
- where: packages/ui/src/icons.gen.ts:729 (MARK_GROUP)
- scenario: A consumer with the UI icon table registered passes its qualified `ui:check` ref as the `mark` of an icon spec or as the `<Icon>` mark prop. The exported comment describes the Marks group as the glyphs those fields take, but both fields accept `IconRef` and the renderer draws the registered check glyph without checking its group. The comment should identify Marks as the curated badge group and describe the actual accepted input.
- evidence: read
- severity: low
- fix: packages/icons/scripts/lib/modules.mjs
- size: line
- cause: curated badge group described as the accepted input
- confidence: sure

## Files read

packages/ui/src/icons.gen.ts

<!-- done: 1 findings, files read: 1 -->
