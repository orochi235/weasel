## Compound dialog conditions read pinned values for auto settings
- where: packages/labkit/src/controls/CompoundRow.tsx:122 (CompoundRow)
- scenario: An object's detail field uses `showIf` on a sibling setting whose auto resolver produces true while its stored value is false. The panel evaluates conditions against the effective config, but the dialog substitutes its draft into the raw config, so the detail stays hidden. The condition should see the effective sibling alongside the draft.
- evidence: read
- severity: medium
- fix: packages/labkit/src/controls/ControlRow.tsx
- size: function
- cause: draft overlaid on raw config
- confidence: sure

## Resettable inline groups lose their reset in a bar
- where: packages/labkit/src/controls/ControlBar.tsx:123 (ControlBar)
- scenario: Put a resettable section inside an ordinary bar group and edit one of the section's fields. The section flattens into a divider-delimited run and only the outer group's reset slot is rendered. The section's declared reset has no control, although the same section renders a reset outside the bar.
- evidence: read
- severity: medium
- fix: packages/labkit/src/controls/panelNode.tsx, packages/ui/src/components/PrefsBar/barNodes.tsx
- size: design
- cause: flattened groups bypass heading resets
- confidence: sure

## Plain text list dialogs ignore renderers registered for individual entries
- where: packages/labkit/src/controls/CompoundRow.tsx:49 (CompoundControl)
- scenario: Give a ControlPanel a list of plain strings at `tags` and register a renderer at `tags.0`. Opening the list dialog renders its first entry as a standard text input. The shared PrefControl list dispatcher recognizes numeric entry renderer keys and would render the custom entry.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Prefs/renderLeaf.tsx, packages/ui/src/components/Prefs/index.ts
- size: function
- cause: text-list shortcut checks only kind renderer
- confidence: sure

## Matrix labels reserve help-icon space even when there is no help icon
- where: packages/labkit/src/controls/ControlMatrix.less:118 (row label styles)
- scenario: In a narrow matrix, a label with no description that fits the label column but needs the last 1.4em is ellipsized while that space stays empty. Labels without a help glyph should be able to use the full available width.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unconditional help space reservation
- confidence: sure

## Matrix switches spill outside their cells in narrow layouts
- where: packages/labkit/src/controls/ControlMatrix.less:199 (switch track styles)
- scenario: Open the seven-column Looks story in a 200px-wide preview. With 30 percent reserved for labels, the value columns are about 20px each. The switch still centers a nonshrinking 20px track inside a button whose usable width is smaller after cell padding, button padding and borders. The track spills into adjacent cells as the preview narrows, instead of staying within its own click target.
- evidence: read
- severity: low
- fix:
- size: function
- cause: fixed track width in a shrinking column
- confidence: likely

## Looks story promises inheritance for pinned cells in the Defaults column
- where: packages/labkit/src/controls/ControlMatrix.stories.tsx:91 (Looks)
- scenario: Follow the story's Option-click instruction on an edited Defaults cell. The setting stays pinned because Defaults is the fallback and ControlMatrix deliberately disallows unpinning that column. The instruction should identify the primitive columns as the ones that can inherit.
- evidence: read
- severity: low
- fix:
- size: line
- cause: story instruction omits fallback exception
- confidence: sure

## Files read

packages/labkit/src/controls/AutoControls.stories.tsx
packages/labkit/src/controls/CompoundRow.tsx
packages/labkit/src/controls/ControlBar.tsx
packages/labkit/src/controls/ControlMatrix.less
packages/labkit/src/controls/ControlMatrix.stories.less
packages/labkit/src/controls/ControlMatrix.stories.tsx
<!-- done: 6 findings, files read: 6 -->
