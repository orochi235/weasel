## An open effect card can carry over to a different preset

- where: apps/ui-lab/src/badge/compose/EffectsRow.tsx:77 (EffectsEditor)
- scenario: Load Spiky, open its Spikes effect, then load Sun → the open editor silently switches to Sun's different Spikes settings and remains open. Preset loads should clear the open card because the new stack reuses its ID.
- evidence: read
- severity: low
- fix: apps/ui-lab/src/badge/compose/PresetsPanel.tsx, apps/ui-lab/src/badge/compose/presets.ts
- size: design
- cause: preset stack identity reduced to reused IDs and types
- confidence: sure

## A closed effect card can reopen from stale selection after undo

- where: apps/ui-lab/src/badge/compose/EffectsRow.tsx:79 (EffectsEditor)
- scenario: Load Rough, open Bites, remove Spikes, and undo the removal → the two-card stack hides the open Bites body. Toggle Spikes off → the Bites body reopens with no press on its card number. The stack change should leave the editor closed until a card is selected again.
- evidence: read
- severity: low
- fix:
- size: function
- cause: invalidated selection retained and reattached by the next edit
- confidence: sure

## The spline editor clips the values of anchors near its right edge

- where: apps/ui-lab/src/badge/compose/OctantSplineEditor.tsx:102 (AnchorDot)
- scenario: Drag the first anchor outward to radius 71 → its readout begins at x=73.5 in a viewBox that ends at x=82, clipping the radius and weight. The readout should remain legible throughout the permitted drag range.
- evidence: read
- severity: low
- fix:
- size: function
- cause: fixed right-side label placement inside a clipped SVG viewport
- confidence: sure

## Canceling an anchor-count drag still changes the curve

- where: apps/ui-lab/src/badge/compose/SplineRow.tsx:40 (SplineRow)
- scenario: Move an interior anchor off its evenly spaced position, drag Anchors from 5 to 6, then press Escape → the slider sends 5 back through onInput, which redistributes the five anchors again and leaves the curve changed. Cancel should restore the original count and anchor slots.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: slider drafts rebuild the curve without retaining the pre-edit slots
- confidence: sure

## Powerline's puzzle edge cannot be selected in Compose

- where: apps/ui-lab/src/badge/baseParams.ts:45 (baseParams)
- scenario: Select the Powerline base and try to reproduce a Badge using puzzle on either edge → both edge selectors omit puzzle even though the base resolves it, so the named edge cannot be authored or exported through Compose.
- evidence: read
- severity: low
- fix:
- size: line
- cause: incomplete hard-coded edge choices
- confidence: sure

## The top of the Quatrefoil Lobe R slider has no effect

- where: apps/ui-lab/src/badge/baseParams.ts:18 (QUATREFOIL_PARAMS)
- scenario: With the default Quatrefoil settings, move Lobe R from 71 to 75 → the displayed value and exported parameter change while the lobe stays at the same radius. The renderer clamps it to 50 times the square root of 2, so the control should reflect the effective range.
- evidence: read
- severity: low
- fix:
- size: line
- cause: control maximum exceeds the geometry maximum
- confidence: sure

## Preset thumbnails omit padding and label styling that survive loading

- where: apps/ui-lab/src/badge/compose/PresetsPanel.tsx:38 (PresetsPanel)
- scenario: Increase horizontal padding and set an italic label and a Label X offset, then load Pill → the thumbnail shows a compact badge with an unshifted upright label, but the loaded badge keeps the wider padding and shifted italic text. Preset previews should use the retained settings to show the badge that pressing them will load.
- evidence: read
- severity: low
- fix:
- size: function
- cause: the thumbnail supplies only a subset of the retained appearance settings
- confidence: sure

## A slower clipboard result can overwrite feedback for the latest Copy JSX click

- where: apps/ui-lab/src/badge/compose/PresetsPanel.tsx:24 (PresetsPanel)
- scenario: Click Copy JSX, change the label, and click Copy JSX again before the first request finishes. If the second write resolves successfully before the first reports failure, the final failure clears the success message for the new snippet. Feedback should correspond to the newest copy request.
- evidence: read
- severity: low
- fix:
- size: function
- cause: asynchronous clipboard completions are applied without checking request order
- confidence: sure

## A touch swipe on empty spline space cannot scroll the controls

- where: apps/ui-lab/src/badge/compose/OctantSplineEditor.module.css:8 (.host)
- scenario: In the Compose controls on a touch device, start a vertical swipe over the empty part of the spline plot → the panel stays put even though there is no anchor to drag. A swipe started away from an editable dot should be available to the surrounding scroll area.
- evidence: read
- severity: low
- fix: apps/ui-lab/src/badge/compose/OctantSplineEditor.tsx
- size: function
- cause: touch-action none applies to the entire plot
- confidence: sure

## Spline anchor editing has no keyboard entry point

- where: apps/ui-lab/src/badge/compose/OctantSplineEditor.tsx:93 (AnchorDot)
- scenario: Tab through the settings of an Octant Spline using a keyboard → the Anchors count is reachable, but every anchor is an unfocusable SVG circle and the dispatcher has keyboard input disabled. A keyboard user can change the count but cannot select an anchor or edit its radius and weight.
- evidence: read
- severity: medium
- fix: apps/ui-lab/src/badge/compose/splineActions.ts
- size: design
- cause: anchor edits are exposed exclusively through pointer and wheel gestures
- confidence: sure

## Small caps has no visible effect on lowercase labels

- where: apps/ui-lab/src/badge/compose/composeConfig.ts:115 (composedLabelStyle)
- scenario: Enter a label such as McDonald and select small-caps → all letters stay full-height uppercase, just as in normal mode. Badge's inherited uppercase transformation removes the lowercase letters that small-caps would render as small capitals.
- evidence: read
- severity: low
- fix:
- size: line
- cause: inherited uppercase transformation overrides the label's source casing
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

<!-- done: 11 findings, files read: 13 -->
