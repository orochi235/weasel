## `exclude` naming an entry itself (`phases.*`) leaves out none of that entry's fields
- where: packages/prefs-editor/src/PrefConditionEditor/PrefConditionEditor.tsx:22 (excluded)
- scenario: `entryOf` is the `phases` list and `exclude={['phases.*']}` (the condition belongs to the entry node itself). For item fields, `out.lastIndexOf('.*.')` is -1 because the path ends in `.*` rather than containing `.*.`, so `excluded` returns false for every field; for root leaves `beneath('phases', 'phases.*')` is false too. Every field of the entry is still offered, though the prop's doc says the pref at an excluded path "and every pref beneath one" is left out.
- evidence: read
- severity: low
- fix: packages/prefs-editor/src/PrefConditionEditor/PrefConditionEditor.tsx
- size: line
- cause: entry step matched only with a trailing dot
- confidence: likely

## A pref option's `textValue` uses the raw leaf name, but its label falls back to the path
- where: packages/prefs-editor/src/PrefConditionEditor/PrefConditionEditor.tsx:97 (PrefConditionEditor prefOptions)
- scenario: a leaf with `name: ''` (or no name) is labeled `{leaf.name || path}`, but its `textValue` is `` `${leaf.name} ${where}` ``, so it becomes `" canvas.foo"` (or `"undefined canvas.foo"`). Typeahead and the option's accessible text don't match what is shown. ConditionRow builds its fallback option from `named = found?.leaf.name || test.path` for both label and textValue, so the two places that build this option disagree.
- evidence: read
- severity: low
- fix: packages/prefs-editor/src/PrefConditionEditor/PrefConditionEditor.tsx
- size: line
- cause: label and textValue derived separately
- confidence: sure

## A row's fallback pref option names its source differently from the picker's options
- where: packages/prefs-editor/src/PrefConditionEditor/ConditionRow.tsx:94 (ConditionRow `where`)
- scenario: a row reading an excluded entry field (the doc says "a row that already reads such a pref keeps it") gets a fallback option labeled `this entry: mode`, but the same pref in the picker is labeled `this <entryOf.item.name>: mode` (PrefConditionEditor.tsx:93). A row on an excluded or `over` pref gets a bare path with no `<over.name>:` prefix. The same pref's label is built in two places that give different answers.
- evidence: read
- severity: low
- fix: packages/prefs-editor/src/PrefConditionEditor/ConditionRow.tsx, packages/prefs-editor/src/PrefConditionEditor/PrefConditionEditor.tsx
- size: function
- cause: option label built in two places
- confidence: sure

## Clipboard status message never shows when the consumer passes a freshly built `value`
- where: packages/prefs-editor/src/PrefConditionEditor/ConditionClipboard.tsx:41 (ConditionClipboard)
- scenario: a consumer passes `value={parse(json)}` or any other expression that builds a new object on each render. Pressing Copy or Paste calls `setSaid`, which re-renders the parent, so `value` is a new object and `said.of === value` is false. "Copied." and "The clipboard holds no condition." are never shown. The condition has not changed, only its identity.
- evidence: read
- severity: low
- fix: packages/prefs-editor/src/PrefConditionEditor/ConditionClipboard.tsx
- size: function
- cause: change detected by reference identity
- confidence: likely

## Files read
packages/prefs-editor/src/PrefConditionEditor/ConditionClipboard.tsx
packages/prefs-editor/src/PrefConditionEditor/ConditionGroupRows.tsx
packages/prefs-editor/src/PrefConditionEditor/ConditionRow.tsx
packages/prefs-editor/src/PrefConditionEditor/PrefConditionEditor.module.css
packages/prefs-editor/src/PrefConditionEditor/PrefConditionEditor.stories.module.css
packages/prefs-editor/src/PrefConditionEditor/PrefConditionEditor.stories.tsx
packages/prefs-editor/src/PrefConditionEditor/PrefConditionEditor.tsx
packages/prefs-editor/src/icons.gen.ts
packages/prefs-editor/src/index.ts
packages/prefs-editor/src/testing/prefSchemaEditor.ts

<!-- done: 4 findings, files read: 10 -->
