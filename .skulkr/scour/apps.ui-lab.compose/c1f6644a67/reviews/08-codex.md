## A stale effect selection reopens after the stack returns to its old shape
- where: apps/ui-lab/src/badge/compose/EffectsRow.tsx:77 (EffectsEditor)
- scenario: Add an effect and leave its settings open, then undo the addition and add an identically typed effect through Redo. Undo hides the settings, but Redo opens them again without a selection gesture because it restores the same IDs and types. An external stack replacement is supposed to clear the selection.
- evidence: read
- severity: low
- fix:
- size: function
- cause: stack mismatch hides selection without clearing it
- confidence: sure

## A preset can replace an effect while keeping its settings open
- where: apps/ui-lab/src/badge/compose/EffectsRow.tsx:76 (EffectsEditor)
- scenario: Load Spiky, open effect 1, then load Sun. Both presets contain one spikes effect with ID 1, so Sun inherits the open settings card for Spiky even though preset loads are supposed to clear that selection. Undoing a same-type parameter edit also bypasses the external-change check.
- evidence: read
- severity: low
- fix:
- size: function
- cause: IDs and types cannot distinguish external stack replacements
- confidence: sure

## Touch scrolling is blocked across the entire spline editor
- where: apps/ui-lab/src/badge/compose/OctantSplineEditor.module.css:8 (.host)
- scenario: On a touch screen, swipe vertically from empty space in the spline grid while scrolling through the params, or start the swipe in a disabled editor. No anchor takes the drag, but touch-action none blocks native scrolling over the entire editor anyway.
- evidence: read
- severity: medium
- fix: apps/ui-lab/src/badge/compose/OctantSplineEditor.tsx
- size: function
- cause: unconditional touch suppression on the whole host
- confidence: sure

## Canceling an anchor-count drag keeps the spline's anchors redistributed
- where: apps/ui-lab/src/badge/compose/SplineRow.tsx:40 (SplineRow)
- scenario: Move an interior anchor away from its default position, start dragging the Anchors slider from five to six, and press Escape. InlineRange sends the original count back through onInput. The row calls withAnchorCount again, so the count returns to five with evenly spaced anchors and the badge's outline still changed. Dragging back to the start and releasing also loses the custom positions.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: count drafts regenerate positions without retaining the original curve
- confidence: sure

## Anchor readouts are cut off near the cardinal edge
- where: apps/ui-lab/src/badge/compose/OctantSplineEditor.tsx:102 (AnchorDot)
- scenario: Drag the first anchor out to radius 71. Its readout starts at x=73.5 in a view box ending at x=82, leaving 8.5 units for the entire position and weight string. The SVG clips most of the label, including the weight.
- evidence: read
- severity: low
- fix:
- size: function
- cause: fixed rightward label offset without room at the viewport edge
- confidence: sure

## The spline's anchor editing commands are inaccessible from the keyboard
- where: apps/ui-lab/src/badge/compose/OctantSplineEditor.tsx:43 (Dispatch)
- scenario: Tab through the spline controls to edit an existing anchor using a keyboard. The count slider is reachable, but the SVG and dots have no focus target and the dispatcher only takes pointer, wheel, and context menu input. Position, weight, and which anchor to insert or remove cannot be edited this way.
- evidence: read
- severity: medium
- fix: apps/ui-lab/src/badge/compose/OctantSplineEditor.module.css
- size: design
- cause: anchor commands are exposed only as pointer gestures
- confidence: sure

## Small caps does not preserve capital and lowercase distinctions
- where: apps/ui-lab/src/badge/compose/composeConfig.ts:115 (composedLabelStyle)
- scenario: Enter a mixed-case label such as McDonald and select small-caps. The composed badge inherits Badge's text-transform uppercase, so lowercase letters reach the small-caps rendering as uppercase and the requested small capitals do not appear.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: variant caps applied while inheriting forced uppercase
- confidence: sure

## Preset thumbnails omit appearance settings that loading the preset retains
- where: apps/ui-lab/src/badge/compose/PresetsPanel.tsx:38 (PresetsPanel)
- scenario: Give the stage badge wide padding, set Label Y to 20, and increase Size Δ. The preset thumbnails stay at their default padding, label position, and font sizing. Loading Pill retains the current padding and type settings, so the result differs from its thumbnail.
- evidence: read
- severity: low
- fix: apps/ui-lab/src/badge/compose/ComposeInstrument.tsx
- size: function
- cause: thumbnails render a subset of the retained appearance
- confidence: sure

## JSX export changes tabs in the label into spaces
- where: apps/ui-lab/src/badge/compose/snippet.ts:13 (jsxText)
- scenario: Paste a label with an internal tab, such as A<TAB>B, and copy its JSX. The preview passes the original string to React, but the snippet emits the tab as raw JSX text, which Babel normalizes to a space. The exported label should carry the original string just as it does for a label containing a newline.
- evidence: read
- severity: low
- fix:
- size: line
- cause: JSX whitespace detection omits tabs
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
