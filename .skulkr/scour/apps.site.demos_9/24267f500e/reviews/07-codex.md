## Canceling a band drag leaves its preview applied
- where: apps/site/demos/QuantityDemo.tsx:144 (QuantityDemo)
- scenario: Drag a band seam and press Escape. BandEditor cancels the drag, but the demo continues feeding the preview to the editor and showing it in the JSON because it only clears live state on commit. Both should return to the committed bands.
- evidence: read
- severity: medium
- size: line
- cause: missing onCancel callback
- confidence: sure

## Rectangle trial Reset can leave path editing closed
- where: apps/site/demos/RectPathEditLabDemo.tsx:94 (RectPathEditTrial)
- scenario: In a fresh trial, click Done and then Reset without changing geometry. The stored scene stays null across the reset, so the effect does not run and the first rectangle stays out of path edit. Reset should reopen it just as a new trial does.
- evidence: read
- severity: medium
- size: function
- cause: effect watches stored scene instead of scene reset
- confidence: sure

## Rectangle trial Reset keeps selected anchors from the previous edit
- where: apps/site/demos/RectPathEditLabDemo.tsx:94 (RectPathEditTrial)
- scenario: Edit the first rectangle and select an anchor on it, then Reset while it is still open. Restoring FIRST to the host does not clear anchors because FIRST already owns the selection. The fresh rectangle should open with no selected anchors.
- evidence: read
- severity: low
- size: line
- cause: reset restores the editing ID alone
- confidence: sure

## Repeat Along cannot reopen the track on Reset after deselection
- where: apps/site/demos/RepeatAlongLabDemo.tsx:63 (RepeatTrial)
- scenario: Clear the selection, then Reset. The scene is reused, so useSelection does not run its seed again. The replacement scene also supplies no selection. TrialSceneCanvas requests the opening path, but the canvas masks its handles while the track is unselected. A reset should bring back the track and its visible anchors.
- evidence: read
- severity: medium
- size: function
- cause: opening selection is seeded only on mount
- confidence: sure

## The pixel demo can report success after a required font fails to load
- where: apps/site/demos/RenderToPixelsDemo.tsx:73 (RenderToPixelsDemo)
- scenario: Open the demo while the baked font atlas request fails. warmRender rejects, but the empty catch continues to both synchronous renders. The two incomplete images can match and produce identical: yes. The warm-up failure should reach the demo's render failed readout.
- evidence: read
- severity: medium
- size: line
- cause: warm-up rejection swallowed
- confidence: sure

## The pixel demo leaves Arial enrolled after leaving the demo
- where: apps/site/demos/RenderToPixelsDemo.tsx:20 (module initialization)
- scenario: Open the demo and navigate to another demo. The import takes an explicit canvas-font hold and discards the disposer, so Arial remains explicitly enrolled in the shared font registry for the rest of the session. The demo should release its hold when it unmounts so subsequent canvases resolve Arial under their own fallback policy.
- evidence: read
- severity: low
- size: function
- cause: module-level font hold without disposal
- confidence: sure

## Resample stays enabled with no path to resample
- where: apps/site/demos/ResampleLabDemo.tsx:35 (ResampleTrial)
- scenario: Deselect the wave by clicking empty canvas, then click the still-enabled Resample button. The action refuses to run because there is no operand path, and the button gives no indication that selection is required. The control should reflect the action's availability.
- evidence: read
- severity: low
- size: line
- cause: plain button bypasses action availability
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

<!-- done: 7 findings, files read: 11 -->
