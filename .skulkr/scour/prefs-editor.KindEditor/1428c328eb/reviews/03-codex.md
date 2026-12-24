## Syncing the scratch panel adds phantom undo steps
- where: packages/prefs-editor/src/KindEditor/PanelSurface.tsx:45 (PanelSurface)
- scenario: Edit the string in Preferences form, then undo → the panel's prop-to-scene effect writes into FIRST while the previous scene subscription still captures the previous value. It calls onValue for the sync, committing a stale bench snapshot and clearing redo. A sync should never write back into history.
- evidence: read
- severity: high
- fix: packages/prefs-editor/src/KindEditor/PanelSurface.tsx
- size: function
- cause: prop synchronization emits through the edit subscriber
- confidence: sure

## The drag ghost always shows the default instead of the shared value
- where: packages/prefs-editor/src/KindEditor/Surfaces.tsx:87 (KIT_SURFACES)
- scenario: Set the sample string to hello in Preferences form → both the resting and carried ghosts still show the default because neither receives the bench value and NodeGhost supplies an empty values object. The bench promises the sample value on every surface.
- evidence: read
- severity: medium
- fix: packages/prefs-editor/src/KindEditor/GhostSurface.tsx, packages/prefs-editor/src/PrefSchemaEditor/NodeGhost.tsx
- size: function
- cause: ghost drops sample value
- confidence: sure

## Multiple stars announce themselves as the selected radio
- where: packages/prefs-editor/src/KindEditor/KindEditor.stories.tsx:29 (rating)
- scenario: Open HostKind with its default rating of 3 → radios 1, 2 and 3 all announce checked, even though each radio represents a distinct rating and only 3 is selected. The visual fill can remain cumulative.
- evidence: read
- severity: low
- fix: packages/prefs-editor/src/KindEditor/KindEditor.stories.tsx
- size: line
- cause: cumulative star fill reused as radio selection
- confidence: sure

## The Attributes pane offers a key rename that never takes effect
- where: packages/prefs-editor/src/KindEditor/KindEditor.tsx:108 (KindEditor)
- scenario: Change the sample's Key from sample to example and commit it → AttributesPane validates the rename and calls the supplied no-op, leaving the real key at sample. A fixed internal key should be presented as fixed.
- evidence: read
- severity: medium
- fix: packages/prefs-editor/src/PrefSchemaEditor/AttributesPane.tsx
- size: function
- cause: shared pane's editable key wired to a no-op
- confidence: sure

## Changing kind in Attributes retains the previous kind's edited value
- where: packages/prefs-editor/src/KindEditor/KindEditor.tsx:76 (editLeaf)
- scenario: Edit a string sample to hello, then choose number with the Attributes Kind picker → the bench now has a number leaf and still supplies hello to all surfaces. Choosing number in the Kinds list instead clears the value and starts from the new default.
- evidence: read
- severity: medium
- fix: packages/prefs-editor/src/KindEditor/KindEditor.tsx
- size: line
- cause: attribute path skips value reset on kind changes
- confidence: sure

## The Attributes picker can select a kind that has no bench entry
- where: packages/prefs-editor/src/KindEditor/KindEditor.tsx:67 (KindEditor)
- scenario: Choose alias in the Attributes Kind picker → the bench offers no matching selection in Kinds and its sample has no target for the alias to draw. The bench's own picker excludes alias for this reason.
- evidence: read
- severity: medium
- fix: packages/prefs-editor/src/KindEditor/KindEditor.tsx
- size: line
- cause: attributes and bench use different kind filters
- confidence: sure

## A host kind produces a Menu button that opens nothing
- where: packages/prefs-editor/src/KindEditor/Surfaces.tsx:78 (KIT_SURFACES)
- scenario: Open the HostKind rating story and press its Menu button → the renderer is ignored, the menu resolver receives no customRows and returns no entries for rating, and the trigger refuses to open. The card still presents itself as a working preview.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Bar/BarMenu.tsx
- size: design
- cause: menu has no host-kind rendering adapter or unsupported state
- confidence: sure

## Mixed does not produce a mixed node selection for compound or custom samples
- where: packages/prefs-editor/src/KindEditor/PanelSurface.tsx:47 (PanelSurface)
- scenario: Enable Mixed in the HostKind rating story → differingValue returns undefined, so the second scratch node receives the same rating as the first. Other surfaces receive the mixed flag while the inspector sees two equal values.
- evidence: read
- severity: medium
- fix: packages/prefs/src/edit/kindBench.ts
- size: design
- cause: unsupported alternate values fall back to identical data
- confidence: sure

## Disabled still lets the drag ghost be picked up
- where: packages/prefs-editor/src/KindEditor/GhostSurface.tsx:22 (GhostSurface)
- scenario: Turn on Disabled, then drag the ghost from its blank padding → its controls are held by context but the root drag still starts and follows the pointer. The Disabled toggle says every surface is held disabled.
- evidence: read
- severity: medium
- fix: packages/prefs-editor/src/KindEditor/GhostSurface.tsx
- size: function
- cause: carry binding bypasses disabled scope
- confidence: sure

## Opening and closing Kinds drops keyboard focus
- where: packages/prefs-editor/src/KindEditor/useKindsAnnex.tsx:21 (useKindsAnnex)
- scenario: Tab to Kinds and activate it with the keyboard, then activate Back to the schema → each action unmounts its focused button and neither moves focus to the corresponding navigation button in the new view. Keyboard navigation restarts from the document.
- evidence: read
- severity: medium
- fix: packages/prefs-editor/src/KindEditor/useKindsAnnex.tsx
- size: function
- cause: view replacement has no focus handoff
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

<!-- done: 10 findings, files read: 10 -->
