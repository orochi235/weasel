## Reset drops the selected example box in the spacing lab
- where: apps/site/demos/SpacingHintsLabDemo.tsx:57 (SpacingTrial)
- scenario: Open the lab, then reset the trial. The purple box opens selected on first mount but comes back unselected after Reset. Reset should restore the same starting selection.
- evidence: read
- severity: low
- fix: apps/site/demos/SpacingHintsLabDemo.tsx
- size: function
- cause: selection seeded only when the hook first joins the scene, while Reset restores the factory selection on the same scene
- confidence: sure

## Brush strokes omit the final segment when release moves past the last move
- where: apps/site/demos/SharedBrushSizeDemo.tsx:43 (brushTool)
- scenario: Drag the eraser toward a dot and release with the pointer over its center after the last pointermove stopped outside the brush radius. The dot survives even though the released stroke reached it. The dispatcher samples the pointerup separately and usually ends an already active drag without feeding that sample to onMove, while the brush commits only its onMove trail.
- evidence: read
- severity: medium
- fix: apps/site/demos/SharedBrushSizeDemo.tsx
- size: line
- cause: commit ignores the release point
- confidence: sure

## Resizing the slide stage crops the current slide
- where: apps/site/demos/SlideNavigationDemo.tsx:54 (SlideNavigationDemo)
- scenario: Drag the right resize handle inward on the first slide. The stage gets narrower, but the camera still uses the fit computed for 640 × 360, so the right side is clipped. The current slide should fit the actual stage as it does after a successful navigation step.
- evidence: read
- severity: medium
- fix: apps/site/demos/SlideNavigationDemo.tsx
- size: function
- cause: page fit is computed once against the nominal stage size
- confidence: likely

## Reset reopens the Spiro wave in path edit without restoring its selection
- where: apps/site/demos/SpiroLabDemo.tsx:76 (SpiroTrial)
- scenario: Open the lab and reset after editing the wave. The canvas restores the opening path edit but the scene factory supplies an empty selection. The same scene is reused, so the canvas's initial selection is already consumed. Reset should restore the selected wave as well as its path edit.
- evidence: read
- severity: low
- fix: apps/site/demos/SpiroLabDemo.tsx
- size: function
- cause: opening selection lives in mount-only options rather than the scene factory
- confidence: sure

## Files read

apps/site/demos/SequenceDiagramDemo.tsx
apps/site/demos/ShapeBuilderLabDemo.tsx
apps/site/demos/ShapeToolsDemo.tsx
apps/site/demos/SharedBrushSizeDemo.tsx
apps/site/demos/SkinDemo.tsx
apps/site/demos/SliceDemo.tsx
apps/site/demos/SlideNavigationDemo.tsx
apps/site/demos/SmallCapsDemo.tsx
apps/site/demos/SnipLabDemo.tsx
apps/site/demos/SpacingHintsLabDemo.tsx
apps/site/demos/SpiroLabDemo.tsx
apps/site/demos/StickyNotesDemo.tsx

<!-- done: 4 findings, files read: 12 -->
