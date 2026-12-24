## Canceling a band drag leaves the canceled thresholds displayed
- where: apps/site/demos/QuantityDemo.tsx:145 (QuantityDemo)
- scenario: Drag a band seam and press Escape before releasing it. BandEditor cancels the edit, but the demo keeps supplying the last preview as its controlled value and printing it in the JSON readout. Both should return to the committed thresholds.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: missing preview reset on cancel
- confidence: sure

## Reset cannot reopen rectangle path edit after leaving it without a scene edit
- where: apps/site/demos/RectPathEditLabDemo.tsx:94 (RectPathEditTrial)
- scenario: On a fresh trial, leave path edit with Done or Escape, then press Reset. Leaving path edit changes the host without writing scene history, so the stored scene is null before and after Reset. The effect does not rerun and the opening handles stay closed. Reset should reopen the first rectangle every time.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: reset keyed to serialized scene instead of the scene reset event
- confidence: sure

## Reset retains selected anchor indices on the opening rectangle
- where: apps/site/demos/RectPathEditLabDemo.tsx:94 (RectPathEditTrial)
- scenario: Select an anchor on the first rectangle, move it, and press Reset. The scene restores the original geometry, but reopening FIRST on the same host preserves its anchor selection because createPathEditHost clears the selection only when its owner changes. The reset trial should have no anchors selected.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: reset restores the host target but leaves its anchor selection
- confidence: sure

## Failed resource warmup can produce a successful-looking incomplete raster
- where: apps/site/demos/RenderToPixelsDemo.tsx:73 (RenderToPixelsDemo)
- scenario: Open the demo when a font atlas fetch fails. warmRender rejects because a face the scene uses did not load. The empty catch converts that to success, so the two renders can omit the same text and the readout can still say identical: yes. The demo should surface the resource failure instead of showing the incomplete output as a successful raster.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: swallowed warmRender rejection
- confidence: sure

## Opening the raster demo permanently enrolls Arial for other canvases
- where: apps/site/demos/RenderToPixelsDemo.tsx:20 (module initialization)
- scenario: Visit the demo, then navigate to a canvas using a fallback policy other than canvas. Arial remains explicitly registered because the returned release callback was discarded. A later Arial request can still resolve through the dynamic atlas regardless of that canvas's fallback policy. The demo's hold should be released on unmount.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: an unreleased global font registration at import time
- confidence: sure

## Reset can reopen the repeat track while leaving the tile selected
- where: apps/site/demos/RepeatAlongLabDemo.tsx:63 (RepeatTrial)
- scenario: Leave path edit, select the original tile, and press Reset. The fresh scene has no selection, so the trial loader retains still-valid selection IDs, including the tile. The scene instance is reused, so useSelection's one-time seed does not reselect the track even though Reset reopens track path edit. Reset should restore the same track selection the demo starts with.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: opening selection seeded on mount instead of in the scene factory
- confidence: sure

## Resample stays enabled after the user clears the path selection
- where: apps/site/demos/ResampleLabDemo.tsx:35 (ResampleTrial)
- scenario: Leave anchor editing and click empty canvas to clear the path selection. The Resample button stays enabled, but the action requires at least one path operand and clicking the button has no effect. The button should reflect the action's availability.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: button triggers the action without reading its enabled state
- confidence: sure

## Registry table forces page-wide horizontal scrolling on phones
- where: apps/site/demos/RegistryDemo.module.css:5 (.demo)
- scenario: Open the demo in a 390px-wide viewport. The controls and table are laid out in a fixed 640px column, so the shadowed entries and their release controls can sit past the viewport and require scrolling the whole site horizontally. The controls should wrap to the available width, with any necessary table scrolling contained in the demo.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: fixed demo width without a viewport constraint
- confidence: sure

## Visibility demo pushes counters offscreen on narrow phones
- where: apps/site/demos/ReactDemo.module.css:5 (.demo)
- scenario: Open the demo at a 320px viewport width. The site adds horizontal content padding, leaving less than 320px for the fixed-width demo. Its right-aligned counters extend beyond the visible content, requiring a horizontal scroll to watch the numbers while operating the pane. The demo should fit the available content width.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: fixed demo width ignores page padding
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

<!-- done: 9 findings, files read: 11 -->
