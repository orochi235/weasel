## A filterable bar-root form remounts its filter field (losing focus) when the query stops or starts matching
- where: packages/ui/src/components/Prefs/PrefsForm.tsx:254 (PrefsFormBody)
- scenario: `schema.as === 'bar'`, `filterable`. The reader types into the filter; once the query matches nothing, `filterPrefRoot` returns `null`, so `root?.as === 'bar'` is false and the body switches from `<BarRootLayout>` to `<FlatLayout>` (or `<RailLayout>` when `layout="rail"`). The `<Input>` sits under a different component, so React unmounts and remounts it and focus drops mid-word. The next keystroke goes nowhere, and deleting back to a match swaps back and drops focus again. The layout also changes from a bar to columns or a rail with an empty rail. The filter should keep focus, and the bar root should show its own no-matches state.
- evidence: read (schema.ts:163 returns null on no match; the `as` check reads the filtered root)
- severity: medium
- fix: packages/ui/src/components/Prefs/PrefsForm.tsx, packages/ui/src/components/Prefs/BarRootLayout.tsx
- size: function
- cause: layout picked from the filtered root, not the schema
- confidence: sure

## A non-text list's add and remove stay live while its item's `enableIf` disables every entry
- where: packages/ui/src/components/Prefs/ListLeaf.tsx:67 (ListLeaf)
- scenario: A `list` of numbers or objects whose item has an `enableIf` that fails (`applyPrefConditions` disables `phases.*`). The text-list branch passes `disabled={entriesDisabled(ctx)}`, which also checks `disabledAt('path.*')`, so its Add and Remove buttons are disabled. The other branch passes only `shared.disabled` (`ctx.disabled`), so Add and Remove still work: the reader can add and remove entries of a list whose entries are all disabled. The same condition gets two answers on two paths.
- evidence: read (entry.ts:58 `entriesDisabled`)
- severity: low
- fix: packages/ui/src/components/Prefs/ListLeaf.tsx
- size: line
- cause: `entriesDisabled` used on the text path only
- confidence: likely

## MapEditor drops a just-added or half-typed row whenever the owner's echo isn't reference-equal
- where: packages/ui/src/components/Prefs/MapEditor.tsx:19 (holds)
- scenario: A map whose item is an `object` (or any non-primitive), under an owner that writes back an equal copy instead of the same references (a store that clones or normalizes on write). Pressing Add writes the record without the new empty-key row. The echo comes back with cloned values, `Object.is` fails in `holds`, and `setPairs(Object.entries(record))` replaces the rows, so the new row disappears and Add looks dead. A row whose key repeats another while being typed is collapsed the same way. Our own write coming back should leave the rows alone.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Prefs/MapEditor.tsx
- size: function
- cause: echo detection by value identity
- confidence: likely

## The resizable rail's width is not kept across reloads
- where: packages/ui/src/components/Prefs/RailLayout.tsx:39 (RailLayout)
- scenario: `resizableRail` with the rail dragged to 300px. After a reload, or after the form remounts (a dialog reopened), the rail is back at 176px, because `railWidth` is plain `useState(null)`. The repo's rule for weasel panels is that each seam's size is kept across reloads.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Prefs/RailLayout.tsx
- size: function
- cause: width held in component state only
- confidence: sure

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

<!-- done: 4 findings, files read: 40 -->
