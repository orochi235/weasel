## Selecting Background leaves a measurement picked
- where: apps/draw/src/LayersPanel.tsx:102 (LayersContent.onSelect)
- scenario: With annotations shown, pick a measurement and click Background. The document row becomes the only highlighted row, but the picked measurement remains active on the canvas. Clicking a regular content row uses the base selection handler and clears the measurement pick.
- evidence: read
- severity: low
- fix:
- size: line
- cause: Background bypasses annotation selection handling
- confidence: sure

## A measurement row opens selection commands for unrelated artwork
- where: apps/draw/src/LayersPanel.tsx:115 (LayersContent.onRowContextMenu)
- scenario: Select a rectangle, then right-click a measurement in Layers. Picking the measurement preserves the rectangle selection, and the row menu still opens the ordinary artwork selection menu. Choosing an enabled command such as Delete acts on the rectangle rather than the row that opened the menu.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: annotation picks and artwork selections share a context menu
- confidence: sure

## Canceling a swatch edit leaves the selection's paint action open
- where: apps/draw/src/ActiveSwatches.tsx:36 (ActiveSwatches)
- scenario: Select red and blue shapes, drag a fill control in the active swatch, then cancel. The swatch sends its original active paint through onInput and signals onCancel. The app handles only onInput, so the live setFill action keeps previewing one common fill over both shapes. A later commit or swatch unmount can keep that fill, where cancel should end the preview and restore each shape's original paint.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: missing onCancel wiring
- confidence: sure

## With Selection story cannot exercise Copy or Cut
- where: apps/draw/src/CommandBar.stories.tsx:24 (Actions)
- scenario: Open With Selection to see the selection-gated commands. Its three IDs have no corresponding scene nodes, and the decorator publishes no clipboard dep, so Copy and Cut stay disabled with the same missing prerequisite as in Empty Document. A selected fixture with clipboard wiring would exercise the selected state.
- evidence: read
- severity: low
- fix:
- size: function
- cause: selection fixture omits command dependencies
- confidence: sure

## The command bar's compound slot never renders
- where: apps/draw/src/CommandBar.tsx:42 (CommandBar)
- scenario: Select a compound path and look for the command bar's Release Compound Path control. The compound slot looks for an asset ID absent from COMMAND_ASSETS, so it always returns null. The action belongs to the Path group and can appear in the separate Path surface.
- evidence: read
- severity: low
- fix: apps/draw/src/surfaces/assets.tsx
- size: line
- cause: stale command slot after action grouping
- confidence: sure

## Files read

apps/draw/src/ActiveSwatches.tsx
apps/draw/src/App.tsx
apps/draw/src/CommandBar.stories.tsx
apps/draw/src/CommandBar.tsx
apps/draw/src/Editor.tsx
apps/draw/src/EditorStatusBar.tsx
apps/draw/src/LayersPanel.tsx
apps/draw/src/LoupeProvider.tsx
apps/draw/src/NoticesPublisher.tsx
apps/draw/src/RightSidebar.tsx
apps/draw/src/Toolbar.tsx

<!-- done: 5 findings, files read: 11 -->
