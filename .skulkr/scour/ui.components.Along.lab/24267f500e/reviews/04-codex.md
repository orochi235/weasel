## A full-turn span can collapse to a nearly zero-length arc
- where: packages/ui/src/components/Along/arcInBox.ts:12 (arcInBox)
- scenario: Pass `{ at: 220.1, span: '360deg' }` in a 280 px square. Independent normalization produces a start of 40.099999999999994 and an end of 40.10000000000002. The clockwise sweep is a tiny positive angle, so arcShape creates an almost zero-length open track where the requested track is a full circle. Spans capped at 360 degrees take the same path.
- evidence: read
- severity: medium
- size: line
- cause: independently rounded endpoints used as a full-turn sentinel
- confidence: sure

## Pointer mapping skips the SVG inverse for controls portaled into an iframe
- where: packages/ui/src/components/Along/boxPoint.ts:10 (boxPoint)
- scenario: Render an Along control through a React portal into a same-origin iframe created by the host document, and rotate the control's containing box. Its SVG belongs to the iframe realm and fails the host's SVGGraphicsElement check. A drag is mapped through axis-aligned bounds instead of the SVG screen inverse, so the pointer reaches the wrong track position.
- evidence: read
- severity: medium
- size: line
- cause: SVG detection uses the executing realm's constructor
- confidence: sure

## A curved label leaves a full circle when offset crosses its seam
- where: packages/ui/src/components/Along/CurvedLabel.tsx:62 (CurvedLabel)
- scenario: In the label story, choose size 160, inset 40, span 360, align start and offset 40. The leading characters are placed backward in a straight line along the seam's tangent, though the closed track has circle positions for all of them. The characters stop following the curvature as soon as their centers cross the seam.
- evidence: read
- severity: medium
- size: line
- cause: closed label placement uses straight end extension
- confidence: sure

## Ordinary child controls lose pointer input inside Along
- where: packages/ui/src/components/Along/Along.module.css:4 (Along)
- scenario: Put a native `<button onClick={save}>Save</button>` inside Along. Its inherited pointer-events value becomes none, so a mouse click goes through it while keyboard activation still works. Along documents that controls outside the shape-aware list behave as they do outside Along.
- evidence: read
- severity: medium
- size: design
- cause: pointer passthrough inherits into ordinary children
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

<!-- done: 4 findings, files read: 13 -->
