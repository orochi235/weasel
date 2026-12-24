## Removing the filter field can leave the form filtered
- where: packages/ui/src/components/Prefs/PrefsForm.tsx:230 (PrefsFormBody)
- scenario: Type “grid” into a filterable form and have its owner turn filterable off. The input disappears, but the form still shows only grid matches and supplies no way to clear the query while it has matches. Turning off filtering should restore the full form.
- evidence: read
- severity: medium
- size: line
- cause: query applied independently of filterable
- confidence: sure

## Custom dropdown in the preferences stories ignores disabled state
- where: packages/ui/src/components/Prefs/Prefs.stories.tsx:175 (STORY_RENDERERS)
- scenario: Disable Favorite tool through the form's disabledPaths. Its custom Select still takes input and calls setValue because the renderer never passes along ctx.disabled.
- evidence: read
- severity: low
- size: line
- cause: disabled flag omitted from custom control
- confidence: likely

## Hiding the first section remounts the rail page's following rows
- where: packages/ui/src/components/Prefs/PrefsPane.tsx:105 (paneRuns)
- scenario: On a rail page that begins with a conditional section followed by a map, add a blank map entry and toggle the section off. The section takes the key "rows after " while visible, forcing the following row run to use a numbered suffix. Hiding the section drops that suffix, remounts the map, and discards its unsaved blank entry.
- evidence: read
- severity: medium
- size: function
- cause: section and row-run keys share an order-dependent namespace
- confidence: sure

## A path-specific alias renderer is skipped in a bar
- where: packages/ui/src/components/Prefs/PrefsPane.tsx:226 (PaneBar)
- scenario: Give a form an alias at shortcuts.zoom pointing to canvas.zoom and a renderer keyed by shortcuts.zoom. The row layout looks up the renderer at shortcuts.zoom, but placing that alias inside an as: 'bar' group resolves it first and looks up the control using canvas.zoom. The custom control disappears when the alias is drawn in the bar.
- evidence: read
- severity: medium
- size: function
- cause: renderer lookup uses the resolved value path
- confidence: sure

## Split alias members bypass the renderer used by the main row
- where: packages/ui/src/components/Prefs/PrefsRow.tsx:211 (LeafRow)
- scenario: Give a scoped leaf an alias, register a renderer at the alias path, and open its split row. The main row uses the alias-path renderer, while each option looks up the target path and uses the built-in control or target renderer. All members should use the alias row's chosen control.
- evidence: read
- severity: medium
- size: function
- cause: split rendering drops the alias's display path
- confidence: sure

## Extra DOM ids can break group tab selection
- where: packages/ui/src/components/Prefs/GroupTabs.tsx:47 (GroupTabs)
- scenario: Provide a tab with id "fill" and attrs containing id "fill-tab" to identify it in the DOM. The spread changes the Tabs collection id to "fill-tab" while the selection and panel still use "fill". The strip should preserve its declared selection identity when handling extra attributes. The panel spread has the same problem.
- evidence: read
- severity: low
- size: line
- cause: extra attributes overwrite collection identity
- confidence: sure

## Fold controls record hidden changes while filtering
- where: packages/ui/src/components/Prefs/PrefsRail.tsx:119 (PrefsRail)
- scenario: Start on Canvas with its children expanded, filter to a matching child, and press Canvas's disclosure. The disclosure stores a closed fold but the filtered rail remains expanded. Clear the filter and Canvas unexpectedly collapses. The visible disclosure should not queue a change it cannot show.
- evidence: read
- severity: low
- size: function
- cause: fold writes remain enabled while expansion is forced
- confidence: sure

## Choosing a page resets scroll even when the controlled owner keeps the current page
- where: packages/ui/src/components/Prefs/RailLayout.tsx:72 (RailLayout)
- scenario: Scroll a long page and click a different rail entry while the owner keeps section fixed, for example while waiting for a confirmation. The visible page jumps to the top. The layout already resets scroll when the effective open page changes, so the rejected or pending request should leave the current reading position intact.
- evidence: read
- severity: low
- size: line
- cause: scroll reset runs on navigation request as well as page change
- confidence: sure

## RTL rail puts the divider and scrollbar clearance on the wrong edge
- where: packages/ui/src/components/Prefs/Prefs.module.css:230 (.rail)
- scenario: Render the rail form under dir="rtl" on a browser with overlay scrollbars. Flex places the rail on the right of the pane, but its divider and large right padding stay on the physical right. The divider should mark the boundary at the rail's left, and the scrollbar clearance should follow its inline end. The pane also pins its extra clearance to the physical right.
- evidence: read
- severity: low
- size: function
- cause: physical spacing and border on a direction-aware layout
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
