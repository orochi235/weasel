## An empty nested group added as the editor's only row is promoted to the root and silently never holds
- where: packages/prefs-editor/src/PrefConditionEditor/ConditionGroupRows.tsx:51 (ConditionGroupRows, empty-group message gated on `name !== undefined`)
- scenario: Empty editor (value `undefined`, root `all` with no parts). Press "Any of…". `write([{ any: [] }])` → `rootCondition({ quantifier: 'all', parts: [{ any: [] }] })` returns the one part itself, so `onChange({ any: [] })`. Next render `rootGroup` makes that the root group (`any`, no parts), whose `name` is undefined, so the "No rows, which never holds" note is suppressed, and no row exists to run `checkPrefCondition`. The pref's `showIf` is now `{ any: [] }`, which never holds, so the pref is hidden while the editor shows nothing wrong. The nested group the user asked for is gone too, and the button now reads "All of…". The same thing happens when a root `all` holds [test, `{ any: [] }`] and the test is removed. Expected: either the empty nested group stays a nested group, or the root says that it never holds.
- evidence: read (traced through `rootCondition`/`rootGroup` in packages/prefs/src/edit/conditionGroups.ts:71-82)
- severity: medium
- fix: packages/prefs-editor/src/PrefConditionEditor/ConditionGroupRows.tsx, packages/prefs/src/edit/conditionGroups.ts
- size: function
- cause: root unwraps single part; empty note is shown only for named groups
- confidence: sure

## A pref option's typeahead text starts with a blank when the leaf has no name, unlike its label
- where: packages/prefs-editor/src/PrefConditionEditor/PrefConditionEditor.tsx:100 (PrefConditionEditor, prefOptions)
- scenario: Leaf with `name: ''` at `canvas.author`. The label shows `canvas.author canvas.author` (`leaf.name || path`), but `textValue` is `" canvas.author"`, starting with a space. Type-to-select and screen-reader text don't match what's shown, so typing "c" doesn't land on it. ConditionRow.tsx:94 builds the same option with `named` (`name || path`), so the two places disagree.
- evidence: read
- severity: low
- fix: packages/prefs-editor/src/PrefConditionEditor/PrefConditionEditor.tsx
- size: line
- cause: textValue uses `leaf.name` without the path fallback
- confidence: sure

## A row on an excluded entry field labels its pref differently from the picker
- where: packages/prefs-editor/src/PrefConditionEditor/ConditionRow.tsx:89 (ConditionRow, `where`)
- scenario: `entryOf` is a list whose item is named "Phase", and `exclude: ['phases.*.mode']`. A row that already reads `{ from: 'item', path: 'mode' }` gets its own injected option, labeled "this entry: mode". The picker (PrefConditionEditor.tsx:96) calls the same pref "this Phase: mode", and also names `over` leaves by their schema, which ConditionRow's copy can't do. So one label is worked out two ways in two places.
- evidence: read
- severity: low
- fix: packages/prefs-editor/src/PrefConditionEditor/PrefConditionEditor.tsx, packages/prefs-editor/src/PrefConditionEditor/ConditionRow.tsx
- size: function
- cause: duplicated `where` formatting
- confidence: sure

## Rows are keyed by index, so removing a row hands later rows' control state to the wrong condition
- where: packages/prefs-editor/src/PrefConditionEditor/ConditionGroupRows.tsx:61 (ConditionGroupRows, `key={i}`)
- scenario: Two number rows. The user types a draft into row 2's number input, then removes row 1. React reuses row 1's component instance for what was row 2, so any uncommitted draft or focus held inside `PropertyControl`/`Select` moves to the wrong row or is lost. Expected: each condition keeps its own control.
- evidence: read
- severity: low
- size: function
- cause: index keys on a list that is spliced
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
