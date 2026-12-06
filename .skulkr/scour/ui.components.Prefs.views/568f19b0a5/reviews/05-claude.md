## A list of non-text items keeps add, remove and reorder live while a condition disables every entry; a text list disables them
- where: packages/ui/src/components/Prefs/ListLeaf.tsx:72 (ListLeaf)
- scenario: a `list` whose `item` is an object or number carries an `enableIf` that holds the same for every entry (kept once as `path.*`, so `ctx.disabledAt('phases.*')` is true). The text branch passes `disabled={entriesDisabled(ctx)}`, so its Add, Remove and drag are off. The non-text branch passes only `shared.disabled = ctx.disabled`, which is false, so every entry's control is drawn disabled (through `entryContext`) while Add, Remove and reorder still edit the list. The same question gets two answers depending on the item's kind; both branches should use `entriesDisabled(ctx)`.
- evidence: read (ListLeaf.tsx, entry.ts `entriesDisabled`, ListEditor.tsx lines 97–191, where `disabled` gates add, remove and moves)
- severity: medium
- fix: packages/ui/src/components/Prefs/ListLeaf.tsx
- size: line
- cause: the non-text path skips entriesDisabled
- confidence: likely

## A filterable form whose root is drawn `as: 'bar'` remounts its filter field, and drops focus, when the query stops matching or starts matching again
- where: packages/ui/src/components/Prefs/PrefsForm.tsx:252 (PrefsFormBody)
- scenario: the schema root is `as: 'bar'`, `filterable` is set. The reader types a query that matches nothing: `root` becomes null, so `body` switches from `<BarRootLayout>` to `<FlatLayout>` (or `<RailLayout>`). These are different component types at the same position, so React unmounts the old subtree with the `<Input>` inside it and mounts a new one. The field loses focus mid-keystroke, and the caret is gone. Backspacing to a matching query switches back and remounts the field again. The field should keep its element (and its focus) across the switch, which needs the bar root to keep its layout when nothing matches and show `NoMatches` itself.
- evidence: read (`body` ternary keyed on `root?.as === 'bar'`; `filterField` rendered inside each layout's own root element)
- severity: medium
- fix: packages/ui/src/components/Prefs/PrefsForm.tsx, packages/ui/src/components/Prefs/BarRootLayout.tsx
- size: function
- cause: the layout choice depends on the filtered root
- confidence: sure

## A rail page's `as: 'panel'` group heads itself h5 directly under the page's h3, skipping h4
- where: packages/ui/src/components/Prefs/PrefsPane.tsx:255 (PanePanel)
- scenario: a page (`<h3>` title) holds a group `as: 'panel'` at its top level, next to a sibling section. The section gets `<h4>` (PaneSection depth 0), but the panel's MotifFrame gets `level={5}` whatever its depth. Assistive tech's heading outline jumps from h3 to h5, and the panel ranks below a section that sits at the same depth. The level should follow depth as PaneSection's does (h4 at depth 0).
- evidence: read
- severity: low
- size: line
- cause: hard-coded heading level
- confidence: sure

## A split row's member rows are keyed by option label, so two options with the same label collide
- where: packages/ui/src/components/Prefs/SplitRow.tsx:126 (SplitBody, row)
- scenario: a selector enum has two options whose labels match (say both "Default", but values `a` and `b`). `row` keys each `PropertyRow` by `member.labels.at(-1)`, so the two rows share a key. React warns and may reuse one row's state for the other. The branch `<div>` keys by `option.value`; the leaf rows should too.
- evidence: read
- severity: low
- size: line
- cause: key from label, not value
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

<!-- done: 4 findings, files read: 40 -->
