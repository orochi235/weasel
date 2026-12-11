# prefs-editor findings

## Changing a clause's comparison remounts its controls, so the picker just used loses focus
- where: packages/prefs-editor/src/PrefConditionEditor/ConditionRow.tsx:117 (ConditionRow, `<Fragment key={comparison}>`)
- scenario: a keyboard user opens "Condition 1 comparison" on a number row reading `atLeast 4` and picks "is above". The row becomes `{above: 4}`, the clause's Fragment key goes from `atLeast` to `above`, and React unmounts the comparison Select and value input and mounts new ones. Focus drops to `<body>`, so the user has to Tab back from the top of the page. The same happens on every comparison change in every row (enum `is` to `isNot`, `in` to `notIn`, and so on). The Fragment should be keyed by clause position, which stays put when the comparison changes.
- evidence: read
- severity: medium
- fix: packages/prefs-editor/src/PrefConditionEditor/ConditionRow.tsx
- size: line
- cause: key derived from the value being edited
- confidence: likely

## Removing a row the parent doesn't apply moves every later row's key onto the row before it
- where: packages/prefs-editor/src/PrefConditionEditor/ConditionGroupRows.tsx:24 (useRowKeys, `drop`)
- scenario: `remove(i)` calls `drop(i)` (keys drop to n−1) and then `onChange`. If the parent applies the change late or not at all (a controlled owner that vetoes it, or one that commits through a store on a later tick), the next render sees n parts and n−1 keys and mints one new key at the end. Row i then renders under row i+1's old key, row i+1 under row i+2's, and so on. Each row's local state (a number input's draft, focus) moves to its neighbor's condition, which is exactly what `useRowKeys` exists to prevent. The key change should happen only once the shorter `parts` arrives, for example by recording the pending drop and applying it when `count` falls.
- evidence: read
- severity: low
- size: function
- cause: keys updated optimistically, before the parts change
- confidence: likely

## The invalid-condition row puts its JSON in the comparison columns, leaving the wide first column empty
- where: packages/prefs-editor/src/PrefConditionEditor/PrefConditionEditor.tsx:105 (PrefConditionEditor, malformed branch)
- scenario: when `value` is not a PrefCondition (for example `{ path: 5 }`, or `null` read from a schema file), the editor draws a `.row` whose first child is `<Code className={s.text}>`. In `.row`'s grid, `.text` sits at `grid-column: 2 / 4`, the 7.5rem + 8rem comparison and value columns, so the `minmax(0, 1fr)` pref column is left empty on the left. The JSON wraps into about 15rem beside a blank area, and the clipboard tools drop to an auto-placed cell on the next line. `.text` places itself as the text after a pref picker, which this row doesn't have.
- evidence: read
- severity: low
- fix: packages/prefs-editor/src/PrefConditionEditor/PrefConditionEditor.module.css, packages/prefs-editor/src/PrefConditionEditor/PrefConditionEditor.tsx
- size: line
- cause: row grid reused without its first column
- confidence: likely

## An entry exclusion leaves out the entry's field whichever list it names
- where: packages/prefs-editor/src/PrefConditionEditor/PrefConditionEditor.tsx:24 (excluded, `from === 'item'` branch)
- scenario: with `entryOf` set to the list at `phases`, `exclude: ['steps.*.mode']` (or `phases.*.steps.*.mode`, naming the inner list's field) still drops the `phases` entry's own `mode` field from the pickers. Only what follows the last `.*.` is compared, and nothing checks that the list before it is `entryOf`. The docs say an excluded path leaves out the pref at that path, so a path through a different list, or through a nested list, should not remove a field of this entry.
- evidence: read
- severity: low
- size: function
- cause: entry path prefix ignored
- confidence: likely

## A Copy that resolves after a Paste overwrites the Paste's status
- where: packages/prefs-editor/src/PrefConditionEditor/ConditionClipboard.tsx:38 (ConditionClipboard, `copy`)
- scenario: the user presses Copy, then Paste before `copyText` settles, and the clipboard holds text that isn't a condition. Paste sets "The clipboard holds no condition." against the current key, then Copy's `.then` sets "Copied." against the same key and replaces it. The user sees "Copied." and not why the Paste did nothing. Paste guards against a later press with `pastes.current`, but Copy has no such guard.
- evidence: read
- severity: low
- size: function
- cause: no press counter on copy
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

<!-- done: 5 findings, files read: 11 -->
