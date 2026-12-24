## The sample key field accepts edits that the bench discards
- where: packages/prefs-editor/src/KindEditor/KindEditor.tsx:108 (KindEditor)
- scenario: Change the Attributes key from sample to another valid key and commit → AttributesPane validates and calls onRename, which is a no-op. The field can show the draft while the sample still uses its fixed key. The fixed key should be displayed without an editable rename control.
- evidence: read
- severity: medium
- fix: packages/prefs-editor/src/PrefSchemaEditor/AttributesPane.tsx
- size: function
- cause: editable key wired to a no-op
- confidence: sure

## Changing the sample kind in Attributes keeps the previous kind's value
- where: packages/prefs-editor/src/KindEditor/KindEditor.tsx:74 (KindEditor)
- scenario: Set the boolean sample to true and change Kind to number in Attributes → the bench passes true as the number sample's value. Picking number in the kinds list clears the same stale override. The attribute route should also discard or convert the old value.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: attribute commits preserve the override across kind changes
- confidence: sure

## The rating story reports several checked radio buttons at once
- where: packages/prefs-editor/src/KindEditor/KindEditor.stories.tsx:30 (rating)
- scenario: Open HostKind at its default rating of 3 → the radiogroup announces 1, 2, and 3 as checked even though the value is a single rating. Only 3 should be checked while the first three stars can remain filled.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: star fill predicate reused for radio selection
- confidence: sure

## The menu card cannot open for the story's custom rating kind
- where: packages/prefs-editor/src/KindEditor/Surfaces.tsx:78 (KIT_SURFACES menu draw)
- scenario: Open HostKind and activate the Menu button → the rating renderer never reaches this surface. BarMenu delegates to resolveSchemaMenu without customRows, so the custom leaf resolves to an empty menu despite the editor's renderer contract.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Bar/BarMenu.tsx
- size: design
- cause: no custom renderer path into the menu model
- confidence: sure

## The drag ghost always shows the default instead of the shared value
- where: packages/prefs-editor/src/KindEditor/Surfaces.tsx:87 (KIT_SURFACES ghost draw)
- scenario: Change the rating from its default of 3 to 5, then carry the ghost → both the resting and carried ghost still display 3. The adapter drops value and NodeGhost renders with an empty values map.
- evidence: read
- severity: medium
- fix: packages/prefs-editor/src/KindEditor/GhostSurface.tsx, packages/prefs-editor/src/PrefSchemaEditor/NodeGhost.tsx
- size: function
- cause: ghost receives only the leaf schema
- confidence: sure

## Disabled still lets the drag ghost pick up and follow the pointer
- where: packages/prefs-editor/src/KindEditor/GhostSurface.tsx:23 (GhostSurface)
- scenario: Turn on Disabled, then drag the ghost → the control drag still begins and moves the ghost. The nested form observes the hold, but the ghost's own pointer interaction ignores it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: control drag bypasses disabled context
- confidence: sure

## The properties card shows a unanimous rating while Mixed is on
- where: packages/prefs-editor/src/KindEditor/PanelSurface.tsx:47 (PanelSurface)
- scenario: Use HostKind and toggle Mixed on while rating is selected → the panel selects both nodes but writes the same rating to both because differingValue has no custom-kind branch. The panel thus reads a unanimous value even though the form has a mixed path.
- evidence: read
- severity: medium
- fix: packages/prefs/src/edit/kindBench.ts
- size: design
- cause: missing alternate value treated as an equal second value
- confidence: sure

## Editing both selected nodes to the first value removes the held mixed state
- where: packages/prefs-editor/src/KindEditor/PanelSurface.tsx:49 (PanelSurface)
- scenario: Give a number sample a value of 10 and turn on Mixed, so the two nodes differ. Enter 10 in the mixed properties control → SelectionPanel writes 10 to both, but the subscription compares only FIRST with 10 and emits nothing. No synchronization dependency changes, so the panel reads unanimous while the Mixed chip and the other mixed surfaces stay on.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: subscription observes only the first selected value
- confidence: sure

## Files read

packages/prefs-editor/src/KindEditor/GhostSurface.tsx
packages/prefs-editor/src/KindEditor/KindEditor.module.css
packages/prefs-editor/src/KindEditor/KindEditor.stories.module.css
packages/prefs-editor/src/KindEditor/KindEditor.stories.tsx
packages/prefs-editor/src/KindEditor/KindEditor.tsx
packages/prefs-editor/src/KindEditor/KindList.tsx
packages/prefs-editor/src/KindEditor/PanelSurface.tsx
packages/prefs-editor/src/KindEditor/Surfaces.tsx
packages/prefs-editor/src/KindEditor/useBench.ts
packages/prefs-editor/src/KindEditor/useKindsAnnex.tsx

<!-- done: 8 findings, files read: 10 -->
