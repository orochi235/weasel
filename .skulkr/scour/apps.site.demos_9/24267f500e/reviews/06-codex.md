## Canceling a band drag leaves the canceled values displayed
- where: apps/site/demos/QuantityDemo.tsx:145 (QuantityDemo)
- scenario: Move a band seam, then press Escape before releasing. The preview stored by onInput still drives the editor and JSON readout after cancellation. Both should return to the committed bands.
- evidence: read
- severity: medium
- size: line
- cause: missing onCancel callback
- confidence: sure

## The exactness probe accepts a rounded integer
- where: apps/site/demos/QuantityDemo.tsx:63 (PROPERTIES)
- scenario: Enter 1200000.001. The integer formatter round-trips to 1200000, but the 0.0012 tolerance labels the lossy result “exact here.”
- evidence: read
- severity: low
- size: line
- cause: relative tolerance masks formatting loss
- confidence: sure

## Double-clicking a different rectangle can leave it outside path edit
- where: apps/site/demos/RectPathEditLabDemo.tsx:98 (RectPathEditTrial)
- scenario: With the first rectangle selected, double-click the second as the demo hint suggests. The enter action can set the host to the second rectangle without selecting it. The canvas gates its active editing ID on selection, and the panel disables Done for that same mismatch. The double-click should open the second rectangle's anchors.
- evidence: read
- severity: medium
- fix: apps/site/demos/RectPathEditLabDemo.tsx, packages/path-tools/src/pathEdit/enterPathEdit.ts
- size: function
- cause: path edit target and scene selection can diverge
- confidence: likely

## Reset can leave rectangle path edit closed
- where: apps/site/demos/RectPathEditLabDemo.tsx:94 (RectPathEditTrial)
- scenario: Open a fresh trial, press Done, then Reset without making a geometry edit. The saved scene stays null throughout and the host stays mounted, so the effect does not run again. The reset scene should open on the first rectangle's anchors as a fresh trial does.
- evidence: read
- severity: medium
- size: function
- cause: reset inferred from a stored value that can stay null
- confidence: sure

## Reset can carry anchor selection into the fresh rectangle
- where: apps/site/demos/RectPathEditLabDemo.tsx:94 (RectPathEditTrial)
- scenario: Edit a corner of the first rectangle and leave it selected, then Reset. The host is retained and setting its editing ID to the same rectangle preserves its selected anchor indexes. The fresh rectangle should reopen without selected anchors.
- evidence: read
- severity: low
- size: function
- cause: reset reuses the host's anchor selection
- confidence: likely

## Opening the pixel demo permanently changes Arial resolution
- where: apps/site/demos/RenderToPixelsDemo.tsx:20 (module initialization)
- scenario: Visit the demo and navigate away. The module's explicit Arial enrollment stays held globally, so another canvas can still resolve Arial through the dynamic atlas even under a fallback policy that would otherwise disallow it. The enrollment should be released with the demo.
- evidence: read
- severity: low
- size: function
- cause: font registration release is discarded
- confidence: sure

## The pixel demo can report identical renders after a required font fails to load
- where: apps/site/demos/RenderToPixelsDemo.tsx:73 (RenderToPixelsDemo)
- scenario: Open the demo when the default baked font asset fails to load. warmRender rejects, but the empty catch runs the two headless renders anyway. Both can omit the same text and the readout can report identical with no failure. The demo should report the failed load or mark the snapshot incomplete.
- evidence: read
- severity: medium
- size: line
- cause: warm-up rejection swallowed before rendering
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
