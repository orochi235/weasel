## Canceling a band drag leaves the canceled boundaries on screen
- where: apps/site/demos/QuantityDemo.tsx:145 (QuantityDemo)
- scenario: Drag a seam to a new position and press Escape. BandEditor cancels the edit, but the demo clears its preview only on commit. Both the editor's value and the JSON readout continue to use the canceled boundaries instead of the committed ones.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: missing onCancel callback
- confidence: sure

## Reset can leave the rectangle's path edit closed
- where: apps/site/demos/RectPathEditLabDemo.tsx:94 (RectPathEditTrial)
- scenario: Open a fresh trial, click Done without changing the geometry, then Reset. The scene resets even though its stored snapshot was already null. The host effect depends on that snapshot and does not run again, so Reset fails to reopen the first rectangle as a fresh trial does.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: reset inferred from snapshot transition
- confidence: sure

## A failed font load can produce a successful render readout with text missing
- where: apps/site/demos/RenderToPixelsDemo.tsx:73 (RenderToPixelsDemo)
- scenario: Open the demo when a required font atlas fails to load. The warm-up rejection is swallowed and both synchronous renders can omit the same text. The demo reports identical pixels instead of forwarding the load failure to its existing error readout.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: swallowed warm-up rejection
- confidence: sure

## Done is disabled when path editing opens on an unselected rectangle
- where: apps/site/demos/RectPathEditLabDemo.tsx:59 (Panel)
- scenario: Exit the initial edit and double-click an unselected rectangle. The enter action can open the path under the pointer independently of selection, and anchor affordances include the open path even if it is unselected. The panel filters out that open id and disables Done despite there being an edit to close.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: edit state filtered by selection membership
- confidence: sure

## The registry demo forces horizontal scrolling on narrow screens
- where: apps/site/demos/RegistryDemo.module.css:5 (.demo)
- scenario: Open Registry on a 390px-wide phone. The site switches to its stacked layout, but the demo remains 640px wide. Its controls wrap against that fixed width and the shadowed column extends beyond the viewport, so inspecting and releasing shadowed values requires horizontal scrolling.
- evidence: read
- severity: low
- fix:
- size: line
- cause: fixed demo width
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

<!-- done: 5 findings, files read: 11 -->
