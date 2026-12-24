## Both brushes discard the final segment of an established drag
- where: apps/site/demos/SharedBrushSizeDemo.tsx:43 (brushTool)
- scenario: After a move has started the brush action, release with the pointer beyond its last move sample. The dispatcher sends that position to onEnd and does not replay it as a move for an already-started drag. The eraser can leave dots near the release, and the drawing brush can miss stamps along the final segment.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: release point omitted from committed trail
- confidence: sure

## Reset can reopen the spacing trial with the wrong box selected
- where: apps/site/demos/SpacingHintsLabDemo.tsx:57 (SpacingTrial)
- scenario: Select the green box and reset the trial. The factory creates the original boxes with an empty selection, so the reset loader preserves the green box's selection because its ID still exists. The selection hook seeds the purple box only once per live scene. The reset should restore the purple box selected on first open.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: initial selection belongs to the hook instead of the resettable scene factory
- confidence: sure

## The slide demo does not enable the pan its description calls for
- where: apps/site/demos/SlideNavigationDemo.tsx:62 (SlideNavigationDemo)
- scenario: Try the documented pan between slide steps with the wheel or Space-drag. The canvas enables only the text feature, so the standard viewport actions are disabled by the view feature gate. The presentation keys still work because their contribution uses the view dependency directly.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: missing view preset
- confidence: sure

## Resizing the slide stage crops the current slide until another navigation action fits a page
- where: apps/site/demos/SlideNavigationDemo.tsx:54 (SlideNavigationDemo)
- scenario: Drag the stage's right resize handle inward on Slide 1. Its 320-unit width remains scaled for the original 640-pixel canvas, so the right side is clipped even though the readout still shows Slide 1. The camera should refit the displayed slide when the stage size changes.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: one-time fit uses nominal stage dimensions
- confidence: sure

## The checkout sequence sends a confirmation after a declined card
- where: apps/site/demos/SequenceDiagramDemo.tsx:28 (DATA)
- scenario: Follow the declined section of the card alternative. The API returns 402 and skips the order insert, yet the common continuation sends Confirmation to the shopper. The decline branch should report failure, with order confirmation reachable only on acceptance.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: success response outside the accepted branch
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

<!-- done: 5 findings, files read: 12 -->
