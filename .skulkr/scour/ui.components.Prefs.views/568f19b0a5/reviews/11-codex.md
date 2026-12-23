## A map owner that sorts keys discards unfinished rows
- where: packages/ui/src/components/Prefs/MapEditor.tsx:23 (holds)
- scenario: A controlled map opens with keys small, medium, large in insertion order, as in the MapEditor story. An owner that sorts keys on write echoes the same entries alphabetically when the user clicks Add. The blank row disappears before its key can be typed. Equal record echoes should preserve the draft.
- evidence: read
- severity: medium
- size: function
- cause: record equality compares enumeration order
- confidence: sure

## Turning off the filter field keeps the form filtered
- where: packages/ui/src/components/Prefs/PrefsForm.tsx:228 (PrefsFormBody)
- scenario: Type “grid” into a filterable form, then have the owner switch filterable to false. Only the grid matches remain, with the input gone and no clear button while matches exist. The form should show the full schema while filtering is unavailable.
- evidence: read
- severity: medium
- size: function
- cause: query remains active independently of filter availability
- confidence: sure

## Tab panel state can carry into the next tab's editor
- where: packages/ui/src/components/Prefs/GroupTabs.tsx:49 (GroupTabs)
- scenario: In sibling preference tabs with the same map field key, add a blank draft in the first tab and switch to the second tab whose map has the same stored entries. The unkeyed panel can reuse the map editor and preserve that blank draft because its serialized record still matches. A draft belongs to the tab where it was entered.
- evidence: read
- severity: medium
- size: line
- cause: panel identity does not follow tab identity
- confidence: likely

## Hidden leaves stay hidden in a form's bar even with showHidden
- where: packages/ui/src/components/Prefs/PrefsPane.tsx:216 (PaneBar)
- scenario: Put a hidden debug toggle in a schema group drawn as a bar and enable the form's Show hidden option. The filtered schema retains the toggle and an ordinary form row would reveal it, but groupBarNodes uses its default visibility predicate and discards it.
- evidence: read
- severity: medium
- size: line
- cause: bar traversal reapplies its default visibility filter
- confidence: sure

## A disabled menu in a form bar still opens and edits settings
- where: packages/ui/src/components/Prefs/PrefsPane.tsx:242 (PaneBar)
- scenario: Put a menu group with an enableIf condition in a form bar. When the condition fails, the menu trigger remains enabled and its rows are built without that ancestor's condition. The shared bar renderer can disable this trigger through disabledAt, which PaneBar omits.
- evidence: read
- severity: medium
- size: line
- cause: omitted menu access predicate
- confidence: sure

## A bar alias ignores its own path renderer
- where: packages/ui/src/components/Prefs/PrefsPane.tsx:226 (PaneBar)
- scenario: Supply a renderer keyed by the path of an alias into another setting. The renderer is used when the alias has a form row. Put it in a bar and renderer lookup uses the target path from renderCtx, so the built-in control or the target's renderer replaces the alias-specific control.
- evidence: read
- severity: medium
- size: function
- cause: renderer identity follows the alias target's storage path
- confidence: sure

## Split members drop renderers registered by the row's path
- where: packages/ui/src/components/Prefs/PrefsRow.tsx:211 (LeafRow)
- scenario: Use a split numeric setting through an alias and register a renderer for the alias row's path. The main value uses that renderer, but opening its split shows built-in number controls for the members because the nested lookup uses the target path. Each member should use the row's control with its own value.
- evidence: read
- severity: low
- size: function
- cause: split rendering loses the row's renderer key
- confidence: sure

## Replace all in the Mixed story leaves the editor inaccessible
- where: packages/ui/src/components/Prefs/Prefs.kinds.stories.tsx:173 (MixedStory)
- scenario: Click Replace all beside Dash or Tags. The story prints the replacement but continues passing the constant DIFFER set and the same values, so the row stays Mixed and the list or map editor never appears. The example should apply the replacement and clear that row's mixed state.
- evidence: read
- severity: low
- size: function
- cause: story logs writes without applying replacements
- confidence: sure

## Filtering exposes rail fold controls that silently change future state
- where: packages/ui/src/components/Prefs/PrefsRail.tsx:119 (PrefsRail)
- scenario: In a foldable rail, filter for a setting on a nested page and press the expanded disclosure for a different matching parent. Its children stay visible because filtering forces expansion, yet clearing the filter applies the hidden fold change. A disclosure that cannot close while filtering should avoid changing the saved fold state.
- evidence: read
- severity: low
- size: function
- cause: forced expansion leaves fold mutation enabled
- confidence: sure

## A controlled rail can jump to the top of an unchanged page
- where: packages/ui/src/components/Prefs/RailLayout.tsx:68 (RailLayout)
- scenario: Scroll down a controlled rail page and click another entry while the owner leaves section unchanged. The existing page jumps to its top even though no page opened. The layout effect already resets the scroll when the resolved page changes.
- evidence: read
- severity: low
- size: line
- cause: scroll resets on request before page selection changes
- confidence: sure

## The rail resize handle moves against the pointer in right-to-left layouts
- where: packages/ui/src/components/Prefs/RailLayout.tsx:121 (RailLayout)
- scenario: Use a resizable rail in a right-to-left form wide enough for the rail to grow. The rail is on the right, so dragging the divider left should widen it. ResizeHandle uses the negative horizontal delta to shrink it because RailLayout omits inversion.
- evidence: read
- severity: medium
- size: function
- cause: physical resize direction ignores inline direction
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

<!-- done: 11 findings, files read: 41 -->
