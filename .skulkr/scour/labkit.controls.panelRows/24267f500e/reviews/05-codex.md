## Typing back the starting value is mistaken for canceling an auto edit
- where: packages/labkit/src/controls/panelAuto.ts:96 (draftPinning)
- scenario: An auto numeric row shows 1 over stored value 4. Type 7, type 1, then continue typing 12. The draft of 1 is treated as cancellation and forwards 4 while unpinning the row. An in-progress edit should keep forwarding the typed values, even when one equals its starting value.
- evidence: read
- severity: medium
- fix: packages/labkit/src/controls/ControlPanel.tsx, packages/labkit/src/controls/ControlRow.tsx, packages/labkit/src/controls/fields.tsx
- size: design
- cause: value equality used as a cancellation signal
- confidence: sure

## Group commits leave stale child draft records
- where: packages/labkit/src/controls/panelAuto.ts:88 (usePanelWrites)
- scenario: A custom control drafts a change to auto field group.a. A reset of its group through the source before the edit settles commits at group and leaves group.a's draft record alive. A later canceled edit at group.a can restore the value stored before the group reset, or leave the row pinned if its new starting value differs from the stale one.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: exact-path draft cleanup for subtree writes
- confidence: sure

## A lifted control loses its validation message and changed marker
- where: packages/labkit/src/controls/panelHeadings.tsx:33 (liftedControl)
- scenario: Declare a boolean with .heading() and pass an error and a changed path for it to ControlPanel. The leaf is removed from the body, and the heading renders only the control. Its alert and changed marker disappear even though the field remains editable.
- evidence: read
- severity: medium
- fix: packages/labkit/src/controls/panelRows.tsx
- size: function
- cause: heading scope drops row status
- confidence: sure

## A section and a group can share the same fold key
- where: packages/labkit/src/controls/panelHeadings.tsx:70 (sectionKey)
- scenario: Place a group at path details and an unrelated root leaf in a section labeled details. Both headings report details to onCollapse and read the same entry in collapsed, so a controlled collapse toggle folds both. Two distinct headings should be independently foldable.
- evidence: read
- severity: medium
- fix: packages/labkit/src/controls/ControlPanel.tsx
- size: design
- cause: group paths and section labels share a key namespace
- confidence: sure

## Auto-dependent row conditions read the value hidden beneath Auto
- where: packages/labkit/src/controls/panelRows.tsx:73 (conditionsAt)
- scenario: Let an auto enum resolve to advanced while the stored value is basic. A row with showIf or enableIf checking for advanced is hidden or disabled even while the panel's enum shows advanced. The condition should follow the effective setting.
- evidence: read
- severity: medium
- fix: packages/labkit/src/controls/labSource.ts
- size: function
- cause: condition evaluation uses raw config
- confidence: sure

## Hiding the first tab can change the active tab
- where: packages/labkit/src/controls/panelRows.tsx:122 (rowsFor)
- scenario: Open the third of three adjacent tabs. Change a setting that hides only the first tab. The strip gets the second tab's path as its new React key and remounts, selecting the second tab even though the third is still visible.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: tab strip keyed by first visible tab
- confidence: sure

## Divider groups ignore the requested row packing
- where: packages/labkit/src/controls/panelNode.tsx:110 (groupRow)
- scenario: Render a group with .as('section') and two numeric inputs in a wide ControlPanel with pack="one-up". The group removes pack from the fold props and passes bare rows into Subpanel's two-column body. The inputs still appear side by side.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Properties/Subpanel.tsx
- size: function
- cause: divider body has no pack setting
- confidence: sure

## A section that shares a group's title removes the group's reset button
- where: packages/labkit/src/controls/panelNode.tsx:158 (nodeRow)
- scenario: Declare a named Advanced group with .resettable().section('Advanced') and change one of its settings. The group is flattened to avoid a repeated heading, and its reset action is discarded. The remaining Advanced heading should offer the group's reset.
- evidence: read
- severity: medium
- fix: packages/labkit/src/controls/panelRows.tsx
- size: function
- cause: heading deduplication discards actions
- confidence: sure

## Reset can unpin a row whose Auto toggle was withheld to prevent a cyclic resolver
- where: packages/labkit/src/controls/rowAuto.ts:123 (rowReset)
- scenario: A starts auto and reads B, while B starts pinned and has an auto resolver that reads A. Pin A, unpin B, then reset A. The Auto toggle on A is unavailable because both resolvers would cycle, but Reset performs the same unpin and the next panel render throws.
- evidence: read
- severity: high
- fix: packages/labkit/src/controls/labSource.ts
- size: design
- cause: reset bypasses auto cycle preflight
- confidence: sure

## A controlled auto mark affects a leaf that never opted into Auto
- where: packages/labkit/src/controls/rowAuto.ts:71 (useRowAuto)
- scenario: Reuse saved controlled auto paths after removing .auto() from a numeric leaf. The row still shows an auto readout and can display its default in place of its stored setting. A stale mark for a leaf without auto must be ignored.
- evidence: read
- severity: medium
- fix: packages/labkit/src/config/autoConfig.ts, packages/labkit/src/controls/ControlPanel.tsx
- size: function
- cause: auto membership is used without an opt-in check
- confidence: sure

## Pairing removes the per-field reset for edited settings
- where: packages/labkit/src/controls/rows.tsx:100 (PairedRow)
- scenario: Put two ordinary numeric settings in a pair and change only one. The paired row renders only a bare control for each setting, with no Reset action for the changed setting. The same setting rendered alone can be reset to its default.
- evidence: read
- severity: medium
- fix: packages/labkit/src/controls/panelNode.tsx
- size: function
- cause: paired cells bypass reset wiring
- confidence: sure

## Reordering settings clears local Auto pins
- where: packages/labkit/src/controls/panelAuto.ts:18 (schemaShape)
- scenario: Pin an initially auto setting in an uncontrolled panel, then rerender with the same schema leaves and defaults in a different display order. Joining the paths in traversal order changes the shape key, so the setting becomes auto again despite only moving on screen.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: local auto identity depends on display order
- confidence: sure

## Lifting an auto-capable setting into a heading removes its Auto toggle
- where: packages/labkit/src/controls/panelHeadings.tsx:33 (liftedControl)
- scenario: Declare a boolean with .auto().heading() under a named group. Changing the heading switch pins the leaf, but there is no way on the heading to unpin it again. The same boolean as an ordinary row has an Auto toggle.
- evidence: read
- severity: medium
- fix: packages/labkit/src/controls/panelRows.tsx
- size: function
- cause: lifted control bypasses auto row state
- confidence: sure

## Files read
packages/labkit/src/controls/matrixTarget.ts
packages/labkit/src/controls/panelAuto.ts
packages/labkit/src/controls/panelHeadings.tsx
packages/labkit/src/controls/panelNode.tsx
packages/labkit/src/controls/panelPaths.ts
packages/labkit/src/controls/panelRows.tsx
packages/labkit/src/controls/rowAuto.ts
packages/labkit/src/controls/rows.tsx
<!-- done: 13 findings, files read: 8 -->
