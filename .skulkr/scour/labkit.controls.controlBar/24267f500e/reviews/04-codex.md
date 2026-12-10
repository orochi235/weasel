## Conditional groups leave their opener or dividers in the control bar
- where: packages/labkit/src/controls/ControlBar.tsx:108 (ControlBar)
- scenario: Put a nested panel behind a false show condition and leave a sibling button visible. The nested panel still gets a clickable opener with an empty body. A conditional inline section similarly leaves its dividers behind. The group's chrome should disappear with the group.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: visibility filtering only visits ordinary leaf cells
- confidence: sure

## Disabled nested panels still have enabled bar openers
- where: packages/labkit/src/controls/ControlBar.tsx:108 (ControlBar)
- scenario: Set enableIf false on a nested panel of an otherwise enabled bar. Its descendants become disabled but the BarPopover button can still be opened. The nested panel's opener should honor the panel's enabled state.
- evidence: read
- severity: low
- fix: packages/ui/src/components/PrefsBar/barNodes.tsx
- size: function
- cause: group enablement is never passed to the popover
- confidence: sure

## Conditional separators stay visible in the control bar
- where: packages/labkit/src/controls/ControlBar.tsx:110 (ControlBar)
- scenario: Give a separator a show condition and toggle it off between two visible controls. The separator stays in place because barNodeChildren emits it before calling cells. The separator should follow its show condition.
- evidence: read
- severity: low
- fix:
- size: function
- cause: separators bypass the leaf visibility filter
- confidence: sure

## The panel's showHidden option cannot reveal hidden bar leaves
- where: packages/labkit/src/controls/ControlBar.tsx:108 (ControlBar)
- scenario: Enable showHidden on ControlPanel with a hidden field beside a visible field in a bar. The hidden field remains absent while the same field in a regular group appears. groupBarNodes removes it before ControlBar's visibility callback can admit it.
- evidence: read
- severity: low
- fix: packages/ui/src/components/PrefsBar/barNodes.tsx
- size: function
- cause: unconditional hidden filtering precedes panel visibility
- confidence: sure

## Auto-capable scalar controls lose their auto toggle in a bar
- where: packages/labkit/src/controls/ControlBar.tsx:76 (ControlBar)
- scenario: Move an auto gap number from a normal panel group to a bar. Editing still pins the value, but neither the standalone bar field nor a fused flag cell offers the row's way to unpin it or shows that the current value is automatic. The auto state should stay visible and reversible.
- evidence: read
- severity: medium
- fix: packages/labkit/src/controls/panelNode.tsx
- size: function
- cause: bar cells bypass the row's auto handling
- confidence: sure

## Compound aliases into another schema keep evaluating against the saved value
- where: packages/labkit/src/controls/CompoundRow.tsx:50 (CompoundControl)
- scenario: Alias an external object with an On checkbox and a Soft field shown only while the object's On setting is true. Open the alias with On false and check it. Soft stays hidden until Done commits the object because the given alias targets were built against saved config. The dialog should reveal Soft as soon as the draft changes, as it does when editing the object directly.
- evidence: read
- severity: medium
- fix: packages/labkit/src/controls/ControlRow.tsx
- size: function
- cause: external alias conditions bypass draft-aware evaluation
- confidence: sure

## Compound dialogs stay editable when their row becomes disabled
- where: packages/labkit/src/controls/CompoundRow.tsx:102 (CompoundRow)
- scenario: Open a compound dialog while its row is enabled, then have the host update a setting that makes the row's function-valued enableIf false. The trigger is disabled but the already-open dialog still accepts edits and Done can commit them. The row's disabled state should prevent further edits and commits.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: row disablement reaches the trigger only
- confidence: sure

## Narrow numeric matrix cells silently cut off displayed values
- where: packages/labkit/src/controls/ControlMatrix.less:179 (.lk-control-matrix__value.is-number)
- scenario: Render a multi-column matrix in a sidebar with a value such as 1234.56 or a unit-bearing decimal. At 360px with seven columns the default layout gives each value about 36px before cell and button padding. A wider formatted number is hard-clipped with no overflow marker, and the button's accessible label names the setting without its value. Users should be able to recover the full displayed value without guessing what was clipped.
- evidence: read
- severity: medium
- fix: packages/labkit/src/controls/MatrixCell.tsx
- size: function
- cause: fixed tracks and clipped text with no full-value readout
- confidence: likely

## The matrix story overflows a viewport narrower than its fixed frame
- where: packages/labkit/src/controls/ControlMatrix.stories.less:6 (.lk-control-matrix-story)
- scenario: Open any matrix story in a 320px-wide viewport or resize the preview pane below 360px. The frame remains 360px wide even before story padding, pushing columns offscreen. It should shrink to the available width.
- evidence: read
- severity: low
- fix:
- size: line
- cause: fixed frame width without an available-width cap
- confidence: sure

## The editable timing story opens an unwired Ease editor
- where: packages/labkit/src/controls/ControlMatrix.stories.tsx:143 (channel)
- scenario: Click any Ease cell in PlainGrid. Its custom summary makes it look like an editable cell, but the popover falls back to ControlRow and shows an unwired control because the story supplies no renderer or dialog for the custom ease kind. The story should provide a working editor for the values it advertises as editable.
- evidence: read
- severity: low
- fix:
- size: function
- cause: custom leaf declares its summary without an editor
- confidence: sure

## Fused bar toggles lose the sibling values their encodings need
- where: packages/labkit/src/controls/ControlBar.tsx:69 (ControlBar)
- scenario: Define two adjacent paired boolean toggles, with one encoding that reads a sibling mode to interpret its stored value. Draw the toggle alone and Cell passes that sibling context. Fuse it into the pair and FlagBar decodes and writes with undefined siblings, so the same toggle can display the opposite state or store an incorrect value. Pairing should preserve its encoding context.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: fused-cell context omits siblings
- confidence: sure

## Files read

packages/labkit/src/controls/AutoControls.stories.tsx
packages/labkit/src/controls/CompoundRow.tsx
packages/labkit/src/controls/ControlBar.tsx
packages/labkit/src/controls/ControlMatrix.less
packages/labkit/src/controls/ControlMatrix.stories.less
packages/labkit/src/controls/ControlMatrix.stories.tsx

<!-- done: 11 findings, files read: 6 -->
