## An edit can reopen an effect card dismissed by undo
- where: apps/ui-lab/src/badge/compose/EffectsRow.tsx:80 (EffectsEditor)
- scenario: Start with one effect, add a second so it opens, then undo the add. The card is gone but its ID remains in opened. Duplicate the first card, which reuses the undone card's ID. The duplicate opens because emit attaches the old ID to the new stack signature. The duplicate should preserve the current selection, which is closed.
- evidence: read
- severity: low
- fix:
- size: function
- cause: stale selection carried forward by emit
- confidence: sure

## Loading a preset with matching effect IDs and types keeps the previous card open
- where: apps/ui-lab/src/badge/compose/EffectsRow.tsx:76 (EffectsEditor)
- scenario: Load Spiky, open its Spikes card, and load Sun. Both presets have stack signature 1:spikes, so the card stays open as its settings switch to Sun's. The editor's preset-replacement policy calls for closing the old card even when the preset reuses its ID.
- evidence: read
- severity: low
- fix:
- size: function
- cause: stack signature cannot identify a replacement with the same effect structure
- confidence: sure

## Canceling the anchor-count edit loses custom anchor positions
- where: apps/ui-lab/src/badge/compose/SplineRow.tsx:40 (SplineRow)
- scenario: Drag an interior anchor away from its evenly spaced position. Start adjusting the Anchors slider and press Escape. InlineRange sends the starting count back through onInput, which calls withAnchorCount and redistributes the active positions evenly. Cancel should restore the original curve, including each custom position.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: count-only restoration for a whole-curve draft
- confidence: sure

## Keyboard users cannot edit individual spline anchors
- where: apps/ui-lab/src/badge/compose/OctantSplineEditor.tsx:43 (Dispatch)
- scenario: Tab through the spline controls without a mouse. The anchor-count slider can receive focus, but the SVG dots are unfocusable and the dispatcher disables keyboard input. Changing an individual anchor's position or weight, inserting it at a chosen position, and choosing one to delete all require pointer input.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: anchor editing has only pointer bindings
- confidence: sure

## The small-caps option has no visible effect on lowercase labels
- where: apps/ui-lab/src/badge/compose/composeConfig.ts:115 (composedLabelStyle)
- scenario: Use a mixed-case label such as "Weasel Draw" and switch Caps from Normal to Small Caps. Badge applies inherited text-transform: uppercase, so the lowercase characters are already uppercase when the small-caps variant is applied. Small Caps should distinguish the lowercase letters from the original capitals.
- evidence: read
- severity: low
- fix:
- size: line
- cause: inherited uppercase transform masks the font variant
- confidence: sure

## Preset thumbnails use different padding from the badge they load
- where: apps/ui-lab/src/badge/compose/PresetsPanel.tsx:38 (PresetsPanel)
- scenario: Set horizontal padding to 30 and load the Pill preset. The preview on the stage keeps the selected padding, while the Pill thumbnail uses Badge's size defaults. The panel thus shows a much shorter pill with different proportions from the one its button loads under the current appearance settings.
- evidence: read
- severity: low
- fix:
- size: line
- cause: thumbnail omits the composed padding
- confidence: sure

## Copy JSX leaves clipboard failures unexplained
- where: apps/ui-lab/src/badge/compose/PresetsPanel.tsx:24 (PresetsPanel)
- scenario: Deny clipboard access, then press Copy JSX. The clipboard stays unchanged and the snippet opens without any status explaining that copying failed. The panel should report the failure so the user knows to copy from the text area.
- evidence: read
- severity: low
- fix:
- size: function
- cause: pending and failed clipboard results share the same state
- confidence: sure

## The editor clips the radius and weight labels of wide anchors
- where: apps/ui-lab/src/badge/compose/OctantSplineEditor.tsx:102 (AnchorDot)
- scenario: Drag the cardinal anchor out to radius 71. Its readout starts at x = 73.5 in a view box whose right edge is x = 82. With start-aligned text, the coordinate and weight readout extends past the SVG viewport and is clipped. The readout should stay visible throughout the allowed drag range.
- evidence: read
- severity: low
- fix:
- size: function
- cause: fixed rightward label placement near the viewport edge
- confidence: sure

## Touch users cannot start scrolling over the spline grid
- where: apps/ui-lab/src/badge/compose/OctantSplineEditor.module.css:7 (.host)
- scenario: On a phone, swipe vertically in the empty part of the spline grid to scroll the settings panel. The host's touch-action: none blocks native scrolling even when no anchor can take the drag. The grid fills the panel width, so users must find another surface to continue scrolling. The same restriction applies when the editor is disabled.
- evidence: read
- severity: medium
- fix: apps/ui-lab/src/badge/compose/OctantSplineEditor.tsx
- size: function
- cause: host-wide touch gesture suppression
- confidence: sure

## Files read

apps/ui-lab/src/App.tsx
apps/ui-lab/src/app.css
apps/ui-lab/src/badge/baseParams.ts
apps/ui-lab/src/badge/compose/Compose.module.css
apps/ui-lab/src/badge/compose/ComposeInstrument.tsx
apps/ui-lab/src/badge/compose/EffectsRow.tsx
apps/ui-lab/src/badge/compose/OctantSplineEditor.module.css
apps/ui-lab/src/badge/compose/OctantSplineEditor.tsx
apps/ui-lab/src/badge/compose/PresetsPanel.tsx
apps/ui-lab/src/badge/compose/SplineRow.tsx
apps/ui-lab/src/badge/compose/composeConfig.ts
apps/ui-lab/src/badge/compose/presets.ts
apps/ui-lab/src/badge/compose/snippet.ts

<!-- done: 9 findings, files read: 13 -->
