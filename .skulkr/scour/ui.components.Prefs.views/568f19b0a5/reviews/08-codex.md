## Hiding the filter leaves its query applied
- where: packages/ui/src/components/Prefs/PrefsForm.tsx:230 (PrefsFormBody)
- scenario: An owner enables filtering, the user types a query matching only one of several settings, and the owner sets filterable=false on the mounted form. The field disappears but the query still excludes the other settings, with no clear button on a successful match. Disabling filtering should show the whole conditioned tree.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: query applied independently of filter availability
- confidence: sure

## Compound Kinds story drops every edit
- where: packages/ui/src/components/Prefs/Prefs.kinds.stories.tsx:101 (CompoundKindsStory)
- scenario: Click Remove Phase 3 in Compound Kinds. The form emits timing.phases, and the story stores it as a literal root key. PrefsRow reads a nested timing.phases value via prefValueAt, falls back to the three defaults, and still shows Remove Phase 3. The story's own play assertion fails.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: dotted paths written as literal keys
- confidence: sure

## Hiding the first tab resets the active tab even when it survives
- where: packages/ui/src/components/Prefs/PrefsPane.tsx:136 (paneChildren)
- scenario: Three adjacent tabs A, B and C are visible, and the reader chooses C. A showIf controlled by a setting outside the strip then hides A. The key switches from A to B, remounting PaneTabs so useHeldTab opens B. C is still available and should retain the reader's choice and its mounted controls.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: tab strip identity tied to first visible member
- confidence: sure

## Selecting the loose-settings rail entry cannot mark it as selected
- where: packages/ui/src/components/Prefs/PrefsForm.tsx:245 (PrefsFormBody)
- scenario: A form with loose leaves in rail layout reports the empty path when the reader presses the root entry, as the onSelect contract describes. The owner echoes selected={['']}, but shownPath rejects the empty path, so the root never reaches the selection state supplied to the pane.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Prefs/selection.ts
- size: function
- cause: selection projection rejects the root path
- confidence: sure

## Selecting a different tab can reuse the previous tab's map draft
- where: packages/ui/src/components/Prefs/GroupTabs.tsx:49 (GroupTabs)
- scenario: Two sibling tabs each have an empty map setting at the same relative key. Add a row in the first without entering a key, then switch to the second. The same unkeyed panel position and same row key can preserve MapEditor's pairs, whose holds check accepts the second empty record as an echo of the first tab's edit. The blank row belongs only to the first tab.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: active panel has no React key
- confidence: likely

## A target-path renderer is lost on the row of an alias
- where: packages/ui/src/components/Prefs/PrefsRow.tsx:193 (LeafRow)
- scenario: An alias shows appearance.width, and the form supplies a custom renderer at appearance.width. The target's own row and the alias in a bar use that renderer. The alias in a regular form row looks up only the alias path and kind, then draws the built-in number control, even though the alias shows the target's leaf.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: renderer lookup uses inconsistent paths across surfaces
- confidence: sure

## A list of readout strings makes its item values editable
- where: packages/ui/src/components/Prefs/ListLeaf.tsx:71 (ListLeaf)
- scenario: Declare a list with a plain string item marked readout and a default such as ['en']. The text shortcut passes only the list's readout flag to the editor, so the reader can change en. A textarea item goes through the normal leaf renderer and honors its own readout flag. Plain text should honor the item's flag too.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: text shortcut skips the item readout flag
- confidence: sure

## A refused page change scrolls the current page to the top
- where: packages/ui/src/components/Prefs/RailLayout.tsx:68 (RailLayout)
- scenario: A controlled form is scrolled down a long page. The reader clicks another rail item, and the owner keeps section unchanged, for example while awaiting confirmation of a page change. The current page immediately jumps to the top even though it did not change. Scroll reset should follow the actual open page change.
- evidence: read
- severity: low
- fix:
- size: line
- cause: scroll reset tied to navigation request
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

<!-- done: 8 findings, files read: 41 -->
