## Turning off the filter field leaves its query in force
- where: packages/ui/src/components/Prefs/PrefsForm.tsx:230 (PrefsFormBody)
- scenario: In a mounted form with `filterable` enabled, type a query matching one of several settings, then switch `filterable` to false. The input disappears and only that setting remains, with no way to clear the query. The form should show all settings when its filter is off.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: filter visibility and query application are independent
- confidence: sure

## Plain string lists ignore an item's readout flag
- where: packages/ui/src/components/Prefs/ListLeaf.tsx:15 (prefListIsText)
- scenario: Mark the string item of an editable list `readout: true` so the list can still gain or lose entries while each value is displayed. The text shortcut renders editable fields or chips and their edits write the array. The normal per-entry renderer treats the item as a readout.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: text shortcut bypasses readout rendering
- confidence: sure

## A path renderer cannot override an alias whose target is missing
- where: packages/ui/src/components/Prefs/PrefsRow.tsx:105 (shownLeaf)
- scenario: Change a schema's target path while developing an alias and give that alias's path a custom renderer to show repair UI. The form shows the broken-alias placeholder without ever calling the path renderer. Register the renderer under `alias` instead and it is called.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Prefs/PrefsPane.tsx
- size: function
- cause: alias resolution only checks kind overrides
- confidence: sure

## Validation errors disappear for block controls and action rows
- where: packages/ui/src/components/Prefs/PrefsRow.tsx:216 (LeafRow)
- scenario: Pass `errors` for a block editor with an invalid value. Its control renders but the validation message never appears and the row has no invalid state. The same error on a regular row is announced and shown below the control.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: early return bypasses error chrome
- confidence: sure

## Resizing a narrow rail can move the stored value while the divider stays still
- where: packages/ui/src/components/Prefs/RailLayout.tsx:121 (RailLayout)
- scenario: Enable the resizable rail in the Rail story's 420px-wide host and drag the divider wider. The layout caps the rail at roughly 168px while the resize handle starts at 176 and accepts up to 360. The divider stays put even as the handle announces and saves larger widths that take effect when the host grows.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Prefs/Prefs.module.css
- size: design
- cause: resize range ignores available layout width
- confidence: sure

## A blocked controlled page change resets the current page's scroll
- where: packages/ui/src/components/Prefs/RailLayout.tsx:68 (setOpen)
- scenario: On a long rail page, scroll down and click another page while the owner keeps the controlled `section` fixed, for example while asking about unsaved changes in a custom editor. The visible page jumps to the top even if the change is refused. Its scroll should reset once a different page actually opens.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: scroll reset on request as well as on page change
- confidence: sure

## Resettable tab groups omit their group reset
- where: packages/ui/src/components/Prefs/PrefsPane.tsx:300 (PaneTabs)
- scenario: Set `resettable: true` on the Lines tab group from the PrefsPane story and change Dashed from its default. The tab body only draws the leaf's reset. The group reset would appear if the same group were drawn as a section.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: tab rendering skips group heading controls
- confidence: sure

## Canonical key ordering discards a map's in-progress entry
- where: packages/ui/src/components/Prefs/MapEditor.tsx:22 (holds)
- scenario: Use MapEditor with a controlled owner that stores maps with alphabetically sorted keys and returns a fresh sorted record on every write. With existing keys drawn in sorted order, add a key that sorts before them while another new row still has an empty key. The owner returns the same entries in a different order. The editor treats this as an external replacement and discards the empty draft row even though the owner accepted the write.
- evidence: read
- severity: low
- fix:
- size: function
- cause: write acknowledgement compares record iteration order
- confidence: sure

## Filtering away the first tab resets a different tab that still matches
- where: packages/ui/src/components/Prefs/PrefsPane.tsx:136 (paneChildren)
- scenario: Extend the PrefsPane story's tab run with a third tab, select the third, and filter so that the first tab disappears while the second and third still match. The run's React key changes to the second tab, remounting the strip and opening the second. The selected third tab is still present and its open state should survive.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: tab strip identity follows its first visible child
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
packages/ui/src/components/Prefs/Prefs.everyKind.stories.tsx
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

<!-- done: 9 findings, files read: 41 -->
