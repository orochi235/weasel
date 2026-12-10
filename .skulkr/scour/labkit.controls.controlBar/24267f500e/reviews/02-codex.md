## A hidden subgroup can leave an empty popover button in a control bar
- where: packages/labkit/src/controls/ControlBar.tsx:108 (ControlBar)
- scenario: Give a bar an always-visible toggle and a nested panel whose group has a false showIf. The toggle keeps the bar visible, and the hidden panel still has a button that opens an empty popover. The condition should remove the panel button.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/PrefsBar/barNodes.tsx
- size: function
- cause: Visibility is filtered only for leaves passed to the cell renderer.
- confidence: sure

## A disabled subgroup still opens from its control bar button
- where: packages/labkit/src/controls/ControlBar.tsx:108 (ControlBar)
- scenario: Give a nested panel inside an enabled bar an enableIf that evaluates to false. Its fields are disabled, but its button remains operable and opens the popover. The group condition should disable its trigger as it does for a compound leaf.
- evidence: read
- severity: low
- fix: packages/ui/src/components/PrefsBar/barNodes.tsx
- size: function
- cause: Group popover triggers receive no per-path enabled state.
- confidence: sure

## A strip still draws a separator whose showIf is false
- where: packages/labkit/src/controls/ControlBar.tsx:108 (ControlBar)
- scenario: Place a conditional separator between two visible controls in a bar and turn its showIf off. The divider remains because barNodeChildren renders it directly before the cell filter runs. The divider should disappear.
- evidence: read
- severity: low
- fix: packages/ui/src/components/PrefsBar/barNodes.tsx
- size: function
- cause: Separator nodes bypass the visibility filter.
- confidence: sure

## Conditions in a compound alias dialog keep reading committed values
- where: packages/labkit/src/controls/CompoundRow.tsx:50 (CompoundControl)
- scenario: Draw an alias into an external schema for an object whose second field has an enableIf reading the first field. Change the first field in the dialog and leave it open. The second field's enablement stays tied to the saved value until the draft is committed. It should update during the edit, as it does in the original field's dialog.
- evidence: read
- severity: medium
- fix: packages/labkit/src/controls/ControlRow.tsx, packages/labkit/src/config/visible.ts
- size: function
- cause: The external alias reuses condition callbacks that closed over the committed config.
- confidence: sure

## Paired toggle flags lose the sibling values their encodings need
- where: packages/labkit/src/controls/ControlBar.tsx:69 (ControlBar)
- scenario: Pair two toggle booleans in a bar and give one an encoding that reads a sibling setting and uses it to choose the stored representation when switched on. The standalone toggle receives the containing object, but the fused flag receives undefined for siblings. It can show the wrong pressed state or write the wrong representation as soon as it is paired.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: The companion context for fused flags omits siblings.
- confidence: sure

## ControlPanel showHidden cannot reveal a hidden leaf inside a bar
- where: packages/labkit/src/controls/ControlBar.tsx:108 (ControlBar)
- scenario: Render a panel with showHidden enabled and a bar containing both a normal leaf and a leaf marked hidden. The hidden leaf is absent even though the panel's visibility callback allows it. The same leaf outside a bar is visible.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/PrefsBar/barNodes.tsx
- size: function
- cause: Static hidden leaves are pruned before the panel's visibility callback runs.
- confidence: sure

## Matrix numbers can silently lose digits in narrow value columns
- where: packages/labkit/src/controls/ControlMatrix.less:184 (.lk-control-matrix__value.is-number)
- scenario: Put a value such as 12345.67 in a seven-column matrix in a 360px sidebar. A value column has about 36px before cell and button padding, so the text can exceed its content box. The hidden overflow clips the number without an ellipsis or a full-value tooltip. The readout should preserve all digits or visibly signal truncation and expose the full number.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: Fixed columns combine hidden overflow with unmarked clipping for numbers.
- confidence: sure

## Matrix stories force horizontal overflow on narrow viewports
- where: packages/labkit/src/controls/ControlMatrix.stories.less:6 (.lk-control-matrix-story)
- scenario: Open any matrix story in a 320px preview. The 360px wrapper exceeds the viewport even before the story's padded layout is applied, so rightmost columns extend beyond the preview. The wrapper should fit the available width while keeping its 360px width when space permits.
- evidence: read
- severity: low
- fix:
- size: line
- cause: Fixed story width without a container-width cap.
- confidence: sure

## The PlainGrid story opens an unwired editor for its Ease cells
- where: packages/labkit/src/controls/ControlMatrix.stories.tsx:143 (channel)
- scenario: Click the Ease cell showing 4 steps. The summary renders, but the cell opens a popover that reads “no control for ‘ease’” with no way to make an edit. The story should wire the custom leaf's editor or present the cell as read-only.
- evidence: read
- severity: low
- fix:
- size: function
- cause: The custom leaf supplies a cell summary but no renderer.
- confidence: sure

## Auto-capable fields lose their pin controls when drawn in a bar
- where: packages/labkit/src/controls/ControlBar.tsx:77 (ControlBar)
- scenario: Put a number with an auto resolver inside a ControlPanel bar and start it auto. Its bar field shows the computed value as an ordinary field. Editing pins it, but the bar provides no indication that it started auto and no way to return that field to auto. Outside the bar the same field has the auto readout and pin toggle.
- evidence: read
- severity: medium
- fix: packages/labkit/src/controls/panelNode.tsx
- size: function
- cause: The bar field path reduces the panel's auto-aware row to a bare field.
- confidence: sure

## Lifted matrix headers lose column alignment under an alternate panel motif
- where: packages/labkit/src/controls/ControlMatrix.less:52 (.lk-control-matrix-panel)
- scenario: Render a titled matrix with short column labels under a DefaultMotif that sets panel to divider(). The divider's heading rule takes the free width and its actions size to their content, so the column labels bunch at the right instead of lining up over the table's value columns.
- evidence: read
- severity: low
- fix: packages/ui/src/components/MotifFrame/motifs/divider.module.css
- size: function
- cause: The lifted header width depends on an actions-basis property the divider motif ignores.
- confidence: sure

## Files read

packages/labkit/src/controls/AutoControls.stories.tsx
packages/labkit/src/controls/CompoundRow.tsx
packages/labkit/src/controls/ControlBar.tsx
packages/labkit/src/controls/ControlMatrix.less
packages/labkit/src/controls/ControlMatrix.stories.less
packages/labkit/src/controls/ControlMatrix.stories.tsx

<!-- done: 11 findings, files read: 6 -->
