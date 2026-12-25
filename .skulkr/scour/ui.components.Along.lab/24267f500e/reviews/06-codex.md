## Along disables pointer input on ordinary child controls
- where: packages/ui/src/components/Along/Along.module.css:4 (Along)
- scenario: Put a native button or link in Along, which documents that unsupported controls render as outside Along. The child inherits pointer-events: none and clicks pass through it unless the caller adds a CSS override.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Along/Along.tsx
- size: design
- cause: pointer-event suppression inherits into arbitrary children
- confidence: sure

## CurvedLabel renders glyphs upside down on the far side of a wide arc
- where: packages/ui/src/components/Along/CurvedLabel.tsx:66 (CurvedLabel)
- scenario: In the story, use a 360° arc centered on top, align start, and enter ordinary text. The first glyphs are near 6 o'clock and rotate nearly 180°, although the label promises upright text. The track flags these placements as turned and placeStyle supplies the half-turn, but onRun never applies it.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: uses onRun instead of uprightOnRun
- confidence: sure

## CurvedLabel sends text off a closed circle at its seam
- where: packages/ui/src/components/Along/CurvedLabel.tsx:62 (CurvedLabel)
- scenario: In the label story, choose 360°, start alignment, and a positive offset of 100 px. The leading letters run along a straight tangent outside the circle. A closed track continues around the seam and has arc positions for those letters.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: uses straight end extension on closed runs
- confidence: sure

## SVGs in another window lose matrix-based pointer mapping
- where: packages/ui/src/components/Along/boxPoint.ts:10 (boxPoint)
- scenario: Portal a GradientEditor or Plot2D into a same-origin iframe under a rotated container. Its SVG belongs to the iframe's SVGGraphicsElement constructor and fails the parent window's instanceof check. The axis-aligned fallback cannot undo rotation, so the pointer maps to the wrong handle or plot point.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: ambient constructor used for SVG realm detection
- confidence: sure

## A fractional center can collapse a full-circle arc into a near-zero sweep
- where: packages/ui/src/components/Along/arcInBox.ts:12 (arcInBox)
- scenario: Set a clockwise arc to { at: 180.1, span: '360deg' }, such as when a dial heading is animated. The independently wrapped endpoints are approximately 0.09999999999999432 and 0.10000000000002274. arcShape reads their tiny positive difference as the entire sweep because it recognizes a full turn only when the wrapped difference is exactly zero.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: independently rounded endpoints for a full turn
- confidence: sure

## CurvedLabel keeps stale spacing after a border or padding change
- where: packages/ui/src/components/Along/CurvedLabel.tsx:54 (CurvedLabel)
- scenario: Use className to add horizontal padding to the glyph spans on hover of an enclosing container. The absolutely positioned spans retain their intrinsic content widths, but their border boxes grow. CurvedLabel lays them out using border-box widths and watches only content-box changes, so the padded spans overlap until a later measurement.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: observed box differs from measured box
- confidence: sure

## Files read
packages/ui/src/components/Along/Along.module.css  
packages/ui/src/components/Along/Along.stories.module.css  
packages/ui/src/components/Along/Along.stories.tsx  
packages/ui/src/components/Along/Along.tsx  
packages/ui/src/components/Along/CurvedLabel.module.css  
packages/ui/src/components/Along/CurvedLabel.stories.module.css  
packages/ui/src/components/Along/CurvedLabel.stories.tsx  
packages/ui/src/components/Along/CurvedLabel.tsx  
packages/ui/src/components/Along/alongContext.ts  
packages/ui/src/components/Along/arcInBox.ts  
packages/ui/src/components/Along/boxPoint.ts  
packages/ui/src/components/Along/index.ts  
packages/ui/src/components/Along/layoutWidth.ts

<!-- done: 6 findings, files read: 13 -->
