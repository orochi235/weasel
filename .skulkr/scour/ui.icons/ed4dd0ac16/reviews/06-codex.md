## MARK_GROUP documents a restriction that the mark API does not enforce
- where: packages/ui/src/icons.gen.ts:729 (MARK_GROUP)
- scenario: With the UI table registered, the browser test renders `<Icon name={icon('close')} mark={icon('add')} />`. The renderer draws `ui:add` in the mark slot even though it belongs to Actions. The exported comment describes Marks as the glyphs the prop and spec take, so callers looking up accepted inputs get a narrower answer than the API provides. The comment should describe the dedicated glyphs offered by the mark picker.
- evidence: read
- severity: low
- fix: packages/icons/scripts/lib/modules.mjs
- size: line
- cause: picker group documented as accepted inputs
- confidence: sure

## Files read

packages/ui/src/icons.gen.ts
<!-- done: 1 findings, files read: 1 -->
