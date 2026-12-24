## Canceling a band drag leaves the canceled preview visible
- where: apps/site/demos/QuantityDemo.tsx:145 (QuantityDemo)
- scenario: Move a seam and press Escape. BandEditor cancels the drag, but the demo keeps the last onInput value in live and feeds it back to the editor and JSON readout. Both should return to the committed bands.
- evidence: read
- severity: medium
- fix: apps/site/demos/QuantityDemo.tsx
- size: line
- cause: missing onCancel preview cleanup
- confidence: sure

## Reset leaves the rectangle's anchors closed after a selection-only interaction
- where: apps/site/demos/RectPathEditLabDemo.tsx:94 (RectPathEditTrial)
- scenario: In a fresh trial press Done, then Reset without making a geometry edit. Scene state is null before and after Reset, so the effect never reopens the host even though Reset reloads the scene and selects the first rectangle. The first rectangle should reopen as it does in a fresh trial.
- evidence: read
- severity: medium
- fix: apps/site/demos/RectPathEditLabDemo.tsx
- size: function
- cause: reset detected by nullable serialization instead of the scene reset event
- confidence: sure

## A failed render warmup can yield an incomplete snapshot labeled identical
- where: apps/site/demos/RenderToPixelsDemo.tsx:73 (RenderToPixelsDemo)
- scenario: Open the demo where a required font asset fails to load. warmRender rejects, but the empty catch proceeds to two synchronous renders that can both omit the same text. The readout reports identical and hides the load failure instead of reporting that it could not render the full scene.
- evidence: read
- severity: medium
- fix: apps/site/demos/RenderToPixelsDemo.tsx
- size: line
- cause: warmup rejection swallowed before rendering
- confidence: sure

## Reset can restore the track without restoring its editable selection
- where: apps/site/demos/RepeatAlongLabDemo.tsx:63 (RepeatTrial)
- scenario: Close path edit, select the tile, and Reset. The fresh scene supplies no selection, so the reset retains the tile selection because that ID survives. The canvas reopens the track ID without selecting it, leaving the track masked by path edit's selection gate. A reset should put the track's anchors back up as on first entry.
- evidence: read
- severity: medium
- fix: apps/site/demos/RepeatAlongLabDemo.tsx
- size: line
- cause: opening selection seeded once by the hook instead of supplied by the fresh scene
- confidence: sure

## Files read

apps/site/demos/QuantityDemo.tsx
apps/site/demos/ReachLabDemo.tsx
apps/site/demos/ReactDemo.module.css
apps/site/demos/ReactDemo.tsx
apps/site/demos/RectPathEditLabDemo.module.css
apps/site/demos/RectPathEditLabDemo.tsx
apps/site/demos/RegistryDemo.module.css
apps/site/demos/RegistryDemo.tsx
apps/site/demos/RenderToPixelsDemo.tsx
apps/site/demos/RepeatAlongLabDemo.tsx
apps/site/demos/ResampleLabDemo.tsx

<!-- done: 4 findings, files read: 11 -->
