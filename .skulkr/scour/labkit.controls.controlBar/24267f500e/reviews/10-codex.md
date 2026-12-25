## Compound dialogs evaluate conditions against stale auto settings
- where: packages/labkit/src/controls/CompoundRow.tsx:122 (CompoundRow)
- scenario: A panel has an auto mode whose resolver returns `automatic` while the stored mode is `manual`. An object field inside a compound dialog has a declarative enableIf requiring automatic mode. The panel evaluates its conditions against the resolved mode, but the dialog overlays its draft on the stored config and disables the field. The dialog should use the effective mode while still substituting the draft for its own path.
- evidence: read
- severity: medium
- fix: packages/labkit/src/controls/CompoundRow.tsx, packages/labkit/src/controls/ControlRow.tsx
- size: function
- cause: raw config used as the dialog's condition input
- confidence: sure

## Matrix cells with a disabled reason retain enabled styling
- where: packages/labkit/src/controls/ControlMatrix.less:143 (disabled cell selectors)
- scenario: A matrix setting has a disabled reason and its enableIf becomes false. MatrixCell keeps the cell focusable with aria-disabled so the reason can be read. The dimming rules match only native :disabled and the hover rules also match the aria-disabled button, so the held cell still highlights as if editable.
- evidence: read
- severity: medium
- fix: packages/labkit/src/controls/ControlMatrix.less
- size: line
- cause: selectors omit aria-disabled
- confidence: sure

## Fixed-size switch tracks can extend into neighboring matrix cells
- where: packages/labkit/src/controls/ControlMatrix.less:199 (switch track)
- scenario: Open the seven-column Looks story in a padded mobile viewport where the available story width falls to about 200 px. After the 30% label column, each value column gets about 20 px before cell padding. The 20 px nonshrinking switch track is centered inside a still narrower button and overflows its cell. The switch should fit the available track or the grid should preserve a usable minimum column width.
- evidence: read
- severity: low
- fix: packages/labkit/src/controls/ControlMatrix.less
- size: function
- cause: fixed-size control in columns with no minimum
- confidence: likely

## Nested resettable groups lose their reset when flattened into a bar
- where: packages/labkit/src/controls/ControlBar.tsx:123 (ControlBar)
- scenario: Put a resettable section or nested bar with an editable number inside a non-resettable bar, then change the number. The nested group is flattened into a divider-delimited run and ControlBar appends only the outer group's reset. The nested group's declared reset is unavailable even though its fields are visible and editable.
- evidence: read
- severity: medium
- fix: packages/labkit/src/controls/ControlBar.tsx, packages/labkit/src/controls/panelNode.tsx, packages/ui/src/components/PrefsBar/barNodes.tsx
- size: design
- cause: inline runs have no slot for group reset content
- confidence: sure

## Matrix stories still inherit when their inherit prop is turned off
- where: packages/labkit/src/controls/ControlMatrix.stories.tsx:76 (useLooks)
- scenario: Pass inherit={false} to BesideControlPanel through its story args and change the Defaults border. The unpinned Window border still changes with Defaults because useLooks copies the fallback value into its config on every render. The matrix hides inheritance indicators and disables unpinning, while the supposedly independent column continues to inherit.
- evidence: read
- severity: low
- fix: packages/labkit/src/controls/ControlMatrix.stories.tsx
- size: function
- cause: story store ignores the forwarded inheritance mode
- confidence: sure

## Files read

packages/labkit/src/controls/AutoControls.stories.tsx
packages/labkit/src/controls/CompoundRow.tsx
packages/labkit/src/controls/ControlBar.tsx
packages/labkit/src/controls/ControlMatrix.less
packages/labkit/src/controls/ControlMatrix.stories.less
packages/labkit/src/controls/ControlMatrix.stories.tsx

<!-- done: 5 findings, files read: 6 -->
