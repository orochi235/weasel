## A filterable form whose root is drawn `as: 'bar'` remounts its filter field, losing focus, when the query stops matching
- where: packages/ui/src/components/Prefs/PrefsForm.tsx:261 (PrefsFormBody)
- scenario: schema root `as: 'bar'`, `filterable`. The reader types into the filter field; once the query matches no leaf, `filterPrefRoot` (schema.ts:172) returns `null`, so `root?.as === 'bar'` is false and the body switches from `BarRootLayout` to `FlatLayout` (the columns layout). The `field` element moves to a different parent, so React unmounts and remounts the `<Input>`: the keystroke that made the query miss also takes focus out of the field, and the next keystroke goes nowhere. Deleting a character switches back and remounts again. The surface also flips from the bar to the columns layout's chrome. It should stay in the bar layout (with `NoMatches`) and keep the field mounted. The layout should be chosen from the unfiltered schema (`schema.as` or `conditioned?.as`), not from the filtered `root`.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Prefs/PrefsForm.tsx, packages/ui/src/components/Prefs/BarRootLayout.tsx
- size: function
- cause: layout chosen from the filtered root, which is null on no match
- confidence: sure

## MapEditor drops a row still being typed when the owner's record comes back with equal but non-identical entry values
- where: packages/ui/src/components/Prefs/MapEditor.tsx:18 (holds)
- scenario: a `map` whose `item` is an `object` or `list` leaf. The reader presses Add, which adds the row `['', item.default]`, and starts typing. If the owner stores what `onChange` hands it by copying it (a store that clones or serializes its values, a JSON round trip), each value in the record that comes back is a new object. `holds` compares values with `Object.is`, so it returns false and `setPairs(Object.entries(record))` replaces the rows. The keyless row the reader just added disappears, along with a row whose key repeats another's. The component's own doc says such a row should survive our own write coming back. Number and string items are not affected, because `Object.is` holds for them.
- evidence: read
- severity: low
- size: line
- cause: identity comparison of entry values in the echo check
- confidence: likely

## Files read
packages/ui/src/components/Prefs/ActionLeaf.stories.tsx
packages/ui/src/components/Prefs/ActionLeaf.tsx
packages/ui/src/components/Prefs/ActionsLeaf.stories.tsx
packages/ui/src/components/Prefs/ActionsLeaf.tsx
packages/ui/src/components/Prefs/BarRootLayout.tsx
packages/ui/src/components/Prefs/GroupTabs.stories.tsx
packages/ui/src/components/Prefs/GroupTabs.tsx
packages/ui/src/components/Prefs/ListLeaf.tsx
packages/ui/src/components/Prefs/MapEditor.module.css
packages/ui/src/components/Prefs/MapEditor.stories.tsx
packages/ui/src/components/Prefs/MapEditor.tsx
packages/ui/src/components/Prefs/NoMatches.tsx
packages/ui/src/components/Prefs/ObjectLeaf.tsx
packages/ui/src/components/Prefs/PrefControl.tsx
packages/ui/src/components/Prefs/PrefKindBadge.module.css
packages/ui/src/components/Prefs/PrefKindBadge.stories.tsx
packages/ui/src/components/Prefs/PrefKindBadge.tsx
packages/ui/src/components/Prefs/PrefLabelLine.stories.tsx
packages/ui/src/components/Prefs/PrefMixed.module.css
packages/ui/src/components/Prefs/PrefMixed.stories.tsx
packages/ui/src/components/Prefs/PrefMixed.tsx
packages/ui/src/components/Prefs/PrefWords.module.css
packages/ui/src/components/Prefs/PrefWords.tsx
packages/ui/src/components/Prefs/Prefs.across.stories.tsx
packages/ui/src/components/Prefs/Prefs.heading.stories.tsx
packages/ui/src/components/Prefs/Prefs.kinds.stories.tsx
packages/ui/src/components/Prefs/Prefs.module.css
packages/ui/src/components/Prefs/Prefs.split.stories.tsx
packages/ui/src/components/Prefs/Prefs.stories.module.css
packages/ui/src/components/Prefs/Prefs.stories.tsx
packages/ui/src/components/Prefs/PrefsDialog.tsx
packages/ui/src/components/Prefs/PrefsForm.tsx
packages/ui/src/components/Prefs/PrefsPane.stories.tsx
packages/ui/src/components/Prefs/PrefsPane.tsx
packages/ui/src/components/Prefs/PrefsRail.stories.tsx
packages/ui/src/components/Prefs/PrefsRail.tsx
packages/ui/src/components/Prefs/PrefsRow.tsx
packages/ui/src/components/Prefs/RailLayout.tsx
packages/ui/src/components/Prefs/Split.module.css
packages/ui/src/components/Prefs/SplitRow.tsx

<!-- done: 2 findings, files read: 40 -->
