## Compound dialog conditions read stale values for other auto fields
- where: packages/labkit/src/controls/CompoundRow.tsx:122 (CompoundRow)
- scenario: A boolean with a stored default of false resolves to true in Auto mode, and a field inside an object's dialog uses a declarative showIf on that boolean. Panel rows evaluate visibility against the resolved true, but the dialog overlays its draft onto the stored config and evaluates the condition against false, hiding the field.
- evidence: read
- severity: medium
- fix: packages/labkit/src/controls/ControlRow.tsx
- size: function
- cause: draft overlays stored values instead of effective values
- confidence: sure

## A compound text-list dialog ignores renderers registered for individual entries
- where: packages/labkit/src/controls/CompoundRow.tsx:49 (CompoundControl)
- scenario: Register a renderer at 'tags.0' for a list of plain strings and open the Tags dialog. Its shortcut chooses PrefTextList because there is no renderer under 'string', so the first entry appears as the built-in input. PrefControl handles indexed renderer keys and would draw the registered control.
- evidence: read
- severity: medium
- size: function
- cause: text-list shortcut checks kind renderers only
- confidence: sure

## Matrix labels truncate early when there is no help icon
- where: packages/labkit/src/controls/ControlMatrix.less:120 (.lk-control-matrix__label-text)
- scenario: Give a narrow matrix a row such as 'Background' without a description, or use the default hover-only help for it. A label that fits the available column but needs the last 1.4em gets ellipsized because the CSS reserves icon space even though RowLabel renders no icon.
- evidence: read
- severity: low
- fix: packages/labkit/src/controls/MatrixRow.tsx
- size: function
- cause: unconditional reservation for an optional icon
- confidence: sure

## Reduced-motion mode still animates the matrix switch track
- where: packages/labkit/src/controls/ControlMatrix.less:235 (.lk-control-matrix__track)
- scenario: Turn on the OS reduced-motion preference and toggle Background in the Looks story. The thumb snaps immediately, while the track still transitions its background and border colors over the normal motion duration.
- evidence: read
- severity: low
- size: line
- cause: reduced-motion override only targets the thumb
- confidence: sure

## A resettable section inside a control bar loses its reset
- where: packages/labkit/src/controls/ControlBar.tsx:123 (ControlBar)
- scenario: Put a resettable section with a number setting inside a bar, change the number, and try to reset that section. The bar renders the section as a divider-delimited run, whose children include only the number control. The reset supplied by panelNode covers the outer bar only. A resettable section in a normal panel gets its own reset action.
- evidence: read
- severity: medium
- fix: packages/labkit/src/controls/panelNode.tsx, packages/ui/src/components/PrefsBar/barNodes.tsx
- size: design
- cause: inline runs carry no group actions
- confidence: sure

## Files read

packages/labkit/src/controls/AutoControls.stories.tsx
packages/labkit/src/controls/CompoundRow.tsx
packages/labkit/src/controls/ControlBar.tsx
packages/labkit/src/controls/ControlMatrix.less
packages/labkit/src/controls/ControlMatrix.stories.less
packages/labkit/src/controls/ControlMatrix.stories.tsx

<!-- done: 5 findings, files read: 6 -->
