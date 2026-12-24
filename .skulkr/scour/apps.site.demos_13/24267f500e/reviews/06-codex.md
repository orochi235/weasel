## Brush strokes omit the pointer-up position
- where: apps/site/demos/SharedBrushSizeDemo.tsx:45 (brushTool)
- scenario: Release a fast drag beyond the last delivered move sample. The dot brush leaves the final stretch empty and the eraser misses dots along that stretch because both receive a trail that stops at the last move.
- evidence: read
- severity: medium
- size: line
- cause: discarded release coordinates
- confidence: likely

## Reset can leave the spacing demo's sample box unselected
- where: apps/site/demos/SpacingHintsLabDemo.tsx:57 (SpacingTrial)
- scenario: Click empty space to clear the selection and then reset the trial. The boxes return to their starting positions, but the stray box stays unselected. Reset loads into the same scene, so the selection hook's one-time initial seed does not run again. The trial scene factory needs to select the stray box so Reset restores the opening state.
- evidence: read
- severity: low
- size: function
- cause: selection seeded only on first attachment
- confidence: sure

## The small-caps readout labels the fallback as a measured font ratio
- where: apps/site/demos/SmallCapsDemo.tsx:58 (SmallCapsDemo)
- scenario: Open the demo before the default face's atlas loads. The helper returns its 70% synthesis fallback while metrics are unavailable, but the readout claims that 70% came from the face's OS/2 table. If the face lacks either height, that claim persists after loading.
- evidence: read
- severity: low
- size: function
- cause: fallback and measured scale share an unconditional label
- confidence: sure

## Resizing the slide stage crops the current slide
- where: apps/site/demos/SlideNavigationDemo.tsx:54 (SlideNavigationDemo)
- scenario: Open the first slide and drag the stage's right or bottom resize handle inward. The camera retains the fit computed for 640 × 360, so the smaller viewport clips the slide. Page navigation fits against the new viewport size, so the same slide displays in full if you step away and back.
- evidence: read
- severity: medium
- size: function
- cause: one-time camera fit using fixed dimensions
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
