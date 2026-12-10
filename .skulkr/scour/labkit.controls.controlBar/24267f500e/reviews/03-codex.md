## Bar popover buttons ignore their nested groups' conditions
- where: packages/labkit/src/controls/ControlBar.tsx:108 (ControlBar)
- scenario: Put a tab or panel inside a bar alongside an always-visible field, and give the nested group a false showIf. Its trigger can still appear and open. With a false enableIf, the trigger still opens even though its group should block input.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/PrefsBar/barNodes.tsx
- size: function
- cause: group conditions are only consulted for the outer bar and leaf cells
- confidence: sure

## Conditional separators stay visible in bars
- where: packages/labkit/src/controls/ControlBar.tsx:110 (ControlBar)
- scenario: Put a separator with a false showIf between two visible bar controls. The divider is still drawn because barNodeChildren emits separators before passing the remaining leaves to the visibility filter.
- evidence: read
- severity: low
- fix: packages/ui/src/components/PrefsBar/barNodes.tsx
- size: function
- cause: separator rendering bypasses leaf visibility
- confidence: sure

## Paired bar toggles lose sibling values during encoding
- where: packages/labkit/src/controls/ControlBar.tsx:69 (ControlBar)
- scenario: Place two paired toggle booleans in a bar, with one encoding that reads another field of its containing group to interpret its stored value. The fused toggle passes undefined as the siblings object when reading and writing, so it can show or store the wrong value, or throw if the encoding dereferences that object. The standalone Cell branch passes the actual siblings.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: record-backed flag context lacks siblings
- confidence: sure

## A bar ignores the panel's showHidden option
- where: packages/labkit/src/controls/ControlBar.tsx:108 (ControlBar)
- scenario: Render a ControlPanel with showHidden and a bar containing one ordinary field and one marked hidden. The hidden field is still absent because groupBarNodes removes it before the panel's visible callback can include it.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/PrefsBar/barNodes.tsx
- size: function
- cause: static leaf filtering precedes the panel's visibility policy
- confidence: sure

## Compound aliases into another schema evaluate conditions against saved values
- where: packages/labkit/src/controls/CompoundRow.tsx:50 (CompoundControl)
- scenario: Alias an external object with an enabled checkbox and a second field whose showIf reads that checkbox. Open the object dialog and toggle the checkbox in the draft. The second field stays in its initial visibility state until the change is saved and the dialog reopened. The external target leaf and condition callbacks were already built from the saved config, so they ignore the draft passed to CompoundControl.
- evidence: read
- severity: medium
- fix: packages/labkit/src/controls/ControlRow.tsx, packages/labkit/src/config/visible.ts
- size: function
- cause: external alias conditions are captured before the draft is substituted
- confidence: sure

## Matrix number cells silently clip digits
- where: packages/labkit/src/controls/ControlMatrix.less:180 (.lk-control-matrix__value.is-number)
- scenario: Show a numeric value such as 1234.56 in a seven-column sidebar matrix. Each button has only a fraction of the sidebar width. The no-wrap caption is clipped without an ellipsis, and the button's accessible name gives the setting name but omits the full value. A user can mistake the remaining digits for the value or has to open the editor to read it.
- evidence: read
- severity: medium
- fix: packages/labkit/src/controls/MatrixCell.tsx
- size: function
- cause: fixed-width numeric overflow has no full-value fallback
- confidence: likely

## Lifted matrix headers lose column alignment under a divider motif
- where: packages/labkit/src/controls/ControlMatrix.less:50 (.lk-control-matrix-panel)
- scenario: Give a titled matrix the divider motif directly or as the panel default. The motif sizes its actions to their intrinsic width and consumes the extra space with a rule. The heading grid therefore occupies a different width from the table's value columns and can put labels above the wrong columns. The sheet motif alone reads the basis set here.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/MotifFrame/motifs/divider.module.css
- size: design
- cause: lifted column layout depends on a sheet-specific CSS hook
- confidence: sure

## Matrix story frames overflow narrow previews
- where: packages/labkit/src/controls/ControlMatrix.stories.less:6 (.lk-control-matrix-story)
- scenario: Open a matrix story in a padded preview with less than 360px of available width. The fixed-width flex container extends beyond the preview, requiring horizontal scrolling or clipping the last columns. The frame can retain its intended sidebar size as a maximum while fitting the preview.
- evidence: read
- severity: low
- fix:
- size: line
- cause: fixed story width has no available-width cap
- confidence: sure

## PlainGrid offers an easing editor that cannot edit easing
- where: packages/labkit/src/controls/ControlMatrix.stories.tsx:143 (channel)
- scenario: Click the displayed “4 steps” easing cell in PlainGrid. It opens a dialog for the custom ease leaf, but its schema provides no editor, so ControlRow renders its unwired-control placeholder. The story gives users an edit button with no working edit.
- evidence: read
- severity: low
- fix:
- size: function
- cause: editable custom story leaf supplies a summary without a renderer
- confidence: sure

## Files read

packages/labkit/src/controls/AutoControls.stories.tsx
packages/labkit/src/controls/CompoundRow.tsx
packages/labkit/src/controls/ControlBar.tsx
packages/labkit/src/controls/ControlMatrix.less
packages/labkit/src/controls/ControlMatrix.stories.less
packages/labkit/src/controls/ControlMatrix.stories.tsx

<!-- done: 9 findings, files read: 6 -->
