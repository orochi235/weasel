## A canceled quadrant endpoint drag overwrites the stored octant endpoint
- where: apps/ui-lab/src/badge/compose/splineActions.ts:109 (splineEditorActions)
- scenario: Give the two octant endpoints different radii, switch to quadrant mode, drag an endpoint, and cancel the drag with a pointer cancellation. The action commits the original displayed anchor, whose radius in quadrant mode comes from the first slot. The write mirrors that radius into both slots. Switching back to octant reveals that the far endpoint changed even though the edit was canceled.
- evidence: read
- severity: medium
- fix: apps/ui-lab/src/badge/compose/OctantSplineEditor.tsx, apps/ui-lab/src/badge/compose/SplineRow.tsx
- size: design
- cause: cancellation commits a projected anchor instead of canceling the curve draft
- confidence: sure

## Preset thumbnails omit the active padding and label style
- where: apps/ui-lab/src/badge/compose/PresetsPanel.tsx:52 (PresetsPanel)
- scenario: Increase horizontal padding or switch the label font, then compare a preset thumbnail with the stage after loading it. The stage keeps those settings and draws different dimensions and typography, while the thumbnail uses Badge's defaults.
- evidence: read
- severity: low
- fix:
- size: function
- cause: thumbnail only forwards part of the appearance config
- confidence: sure

## Copy JSX drops the required children prop when the label is empty
- where: apps/ui-lab/src/badge/compose/snippet.ts:40 (composeSnippet)
- scenario: Clear the label with default type and label offset, then copy JSX. The stage passes an empty string inside its label span, but the copied JSX ends with an opening tag immediately followed by its closing tag. In TSX this supplies no children prop, which Badge requires.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: empty label emitted as raw JSX text
- confidence: sure

## Loading a preset can leave the previous stack's card selected
- where: apps/ui-lab/src/badge/compose/EffectsRow.tsx:76 (EffectsEditor)
- scenario: Load spiky, open its single Spikes card, then load sun. Both presets assign id 1 to a spikes effect, so the open card carries across even though its settings now belong to the new preset. Loading a preset with a different stack only hides the old selection, so loading spiky again can reopen it without a selection action.
- evidence: read
- severity: low
- fix: apps/ui-lab/src/badge/compose/PresetsPanel.tsx
- size: design
- cause: stack signature stands in for preset and history identity
- confidence: sure

## The plaque and postage presets diverge from the named shapes they claim to mirror
- where: apps/ui-lab/src/badge/compose/presets.ts:65 (LAB_PRESETS)
- scenario: Load plaque or postage in Compose and compare the outlines and effects with those names in the Shapes instrument. Compose plaque is chamfered and lacks the named plaque shape's sheen, and Compose postage punches perforations instead of the named postage shape's edge bites.
- evidence: read
- severity: low
- fix:
- size: function
- cause: copied preset recipes diverged from the named Badge shapes
- confidence: sure

## Files read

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
apps/ui-lab/src/badge/compose/splineActions.ts

<!-- done: 5 findings, files read: 12 -->
