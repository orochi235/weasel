## A second touch replaces the only session that unmount cancels
- where: apps/site/demos/RoutingDemo.tsx:326 (onPointerDown)
- scenario: Start a drag with one finger, put a second finger on the SVG, then unmount with the first finger still held. Both presses open document listeners, but cleanup can only cancel the second session. Without a capture-loss notification, the first stays subscribed and can still dispatch into the unmounted demo until a later release or cancellation.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: one cleanup ref for multiple live pointers
- confidence: sure

## A click can recolor a different box from the one in the trace
- where: apps/site/demos/RoutingDemo.tsx:347 (onPointerDown)
- scenario: Move B next to A with a one-pixel gap and leave A selected. Press just inside A and release just inside unselected B without crossing the drag threshold. The press target routes to Recolor and the trace identifies A, but Recolor looks up the release point and changes B. Target matching and the action should refer to the same box.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: press-time target paired with release-time hit lookup
- confidence: sure

## Canceling a move leaves the drag's selection change behind
- where: apps/site/demos/RoutingDemo.tsx:160 (makeActions, move)
- scenario: Select A, start dragging unselected B, then press Escape. The session cancels and B returns to its starting position, but B stays selected and A's selection is lost. The move's cancellation should roll back the selection change it made on start as well.
- evidence: read
- severity: low
- fix:
- size: function
- cause: cancellation restores positions only
- confidence: sure

## An unclaimed pointer release can dispatch a click far from the press
- where: apps/site/demos/RoutingDemo.tsx:341 (onPointerDown)
- scenario: Press on a box and release well away from it when the release is the first sample beyond the four-pixel threshold. Only pointermove checks travel, so release routes a box click. The trace can report a handled Select with no selection change when the release lands in empty space.
- evidence: read
- severity: low
- fix:
- size: function
- cause: release bypasses the drag-distance check
- confidence: sure

## Reset leaves the Sand trial editing the wrong path
- where: apps/site/demos/SandLabDemo.tsx:94 (BrushTrial)
- scenario: Leave the scribble's path edit, then open the cog and reset the trial. The scene contents reload, but the external mode machine is still the same instance, and TrialSceneCanvas only reopens a path on reset when given defaultPathEdit. Reset should return to the opening scribble edit so the trial starts ready to brush again.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: opening path configured only at mode-machine mount
- confidence: likely

## The scale comparison overflows narrow demo pages
- where: apps/site/demos/ScaleDemo.module.css:5 (.demo)
- scenario: Open the scale demo on a 375-pixel-wide phone. The slider row and both axes still occupy 560 pixels, placing the right-hand positions and endpoint offscreen and forcing horizontal scrolling to compare the full range. The slider and plotted range should fit the available width together.
- evidence: read
- severity: low
- fix: apps/site/demos/ScaleDemo.tsx
- size: function
- cause: fixed wrapper and SVG widths
- confidence: sure

## Files read

apps/site/demos/RoutingDemo.tsx
apps/site/demos/RulersDemo.tsx
apps/site/demos/SandLabDemo.tsx
apps/site/demos/ScaleDemo.module.css
apps/site/demos/ScaleDemo.tsx

<!-- done: 6 findings, files read: 5 -->
