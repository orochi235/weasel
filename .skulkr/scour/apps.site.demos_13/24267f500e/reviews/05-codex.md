## Brush commits omit the pointer-up position
- where: apps/site/demos/SharedBrushSizeDemo.tsx:43 (brushTool)
- scenario: Release a fast stroke past the last pointer-move sample with at least one radius of unrecorded travel. The dots stop at the last sampled segment, and the eraser can miss a dot underneath the release point. Both operations should include the final segment to the release position.
- evidence: read
- severity: low
- size: line
- cause: pointer-up world point discarded
- confidence: sure

## Reset can leave the spacing trial with the wrong box selected
- where: apps/site/demos/SpacingHintsLabDemo.tsx:57 (SpacingTrial)
- scenario: Select the first box in the row, then reset the trial. The reset restores the seeded shapes but retains the first box's selection because its ID still exists. A fresh trial selects the stray box so the user can immediately drag it into the row. Reset should restore that same starting selection.
- evidence: read
- severity: low
- size: function
- cause: initial selection lives in a one-time hook seed instead of the reset scene factory
- confidence: sure

## Reset can open the seeded Spiro curve with a different node selected
- where: apps/site/demos/SpiroLabDemo.tsx:89 (SpiroTrial)
- scenario: Select the closed loop, then reset the trial. The trial reopens path edit on the wave through defaultPathEdit, while the scene reset preserves the still-valid selection of the loop. The one-time canvas selection seed cannot restore the wave selection that a fresh trial starts with.
- evidence: read
- severity: low
- size: function
- cause: path edit is reset but the opening selection lives outside the scene factory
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

<!-- done: 3 findings, files read: 12 -->
