## The editor for a list's or map's item `showIf` never says that condition is never applied
- where: packages/prefs-editor/src/PrefConditionEditor/PrefConditionEditor.tsx:95 (PrefConditionEditor, `site` memo)
- scenario: the schema editor draws an entry's `showIf` (`*.showIf`, attributeRenderers.tsx:21-25) through this editor with `entryOf` set. `checkPrefCondition` reports `item-show` ("a list's item is drawn with each entry and is never hidden…") only when `site.itemShowIf` is true (packages/prefs/src/conditionCheck.ts:134), and the editor builds `site` from `entryOf` and `group` alone and has no prop to set `itemShowIf`. So a user writes a `showIf` on the item, every row reads clean, and the condition hides nothing. The schema-wide check does pass `itemShowIf` (packages/prefs/src/edit/conditionMarks.ts:26), so the two surfaces answer whether this condition has a problem in two different ways. The editor should take the site's `itemShowIf` and say the problem once, at the top, since it belongs to no single row.
- evidence: read
- severity: medium
- fix: packages/prefs-editor/src/PrefConditionEditor/PrefConditionEditor.tsx, packages/prefs-editor/src/PrefSchemaEditor/attributeRenderers.tsx
- size: function
- cause: site built without itemShowIf
- confidence: likely

## Files read
packages/prefs-editor/src/PrefConditionEditor/ConditionClipboard.tsx
packages/prefs-editor/src/PrefConditionEditor/ConditionGroupRows.tsx
packages/prefs-editor/src/PrefConditionEditor/ConditionRow.tsx
packages/prefs-editor/src/PrefConditionEditor/PrefConditionEditor.module.css
packages/prefs-editor/src/PrefConditionEditor/PrefConditionEditor.stories.module.css
packages/prefs-editor/src/PrefConditionEditor/PrefConditionEditor.stories.tsx
packages/prefs-editor/src/PrefConditionEditor/PrefConditionEditor.tsx
packages/prefs-editor/src/PrefConditionEditor/prefOption.tsx
packages/prefs-editor/src/icons.gen.ts
packages/prefs-editor/src/index.ts
packages/prefs-editor/src/testing/prefSchemaEditor.ts

<!-- done: 1 findings, files read: 11 -->
