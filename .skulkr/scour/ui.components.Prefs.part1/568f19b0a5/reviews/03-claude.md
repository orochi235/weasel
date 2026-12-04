## A filterable bar-root form swaps BarRootLayout for FlatLayout when the filter matches nothing, remounting the filter field mid-typing
- where: packages/ui/src/components/Prefs/PrefsForm.tsx:254 (PrefsFormBody)
- scenario: `<PrefsForm filterable schema={{ as: 'bar', … }}>`. The reader types a query that matches no leaf, so `filterPrefRoot` returns null. `root?.as === 'bar'` is then false, and `body` turns from `<BarRootLayout>` into `<FlatLayout>`, the columns layout. The two are different component types at the same position, so the subtree holding the filter `<Input>` unmounts and mounts again. The field loses focus on the keystroke that empties the result. Deleting that character brings the bar back and remounts the field once more. The form also stops being "that one bar" (its documented contract) and draws the columns layout's `NoMatches`. What should happen: the layout is chosen from the schema root (or `visible`), not from the filtered root, so the bar layout stays mounted with the field focused and shows its own no-match state.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Prefs/PrefsForm.tsx, packages/ui/src/components/Prefs/BarRootLayout.tsx
- size: function
- cause: layout picked from the filtered root
- confidence: sure

## A pane's run of rows is keyed by its first entry, so a condition that hides or reveals a group or the leading leaf remounts the rows after it
- where: packages/ui/src/components/Prefs/PrefsPane.tsx:69 (PrefsPane / paneRuns)
- scenario: A rail page holds `[a (leaf), g (group with showIf), b (leaf), c (leaf)]`. While `g` is shown there are two row runs, keyed `a` and `b`. When `g`'s `showIf` stops holding, `paneRuns` (fed from the already-conditioned `head.entries`) merges them into one run keyed `a`. The run keyed `b` unmounts, and rows `b` and `c` mount again under the other div. The same happens when the first leaf of a run is hidden or revealed: the run's key changes to the next leaf's. Remounting drops each row's local state: a text field's pending wait, a `MapEditor` entry with an empty key being typed, a `ListEditor`'s focus. What should happen: rows keep their identity when a sibling group or the run's first leaf comes or goes.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Prefs/PrefsPane.tsx
- size: function
- cause: run key derived from conditioned membership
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
