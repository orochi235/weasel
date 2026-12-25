## Along disables pointer input on ordinary child controls
- where: packages/ui/src/components/Along/Along.module.css:4 (.along)
- scenario: Put a native button in an Along, relying on the documented fallback for unsupported controls. The button inherits pointer-events: none and clicks pass through it. The wrapper should be transparent while the button remains clickable.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Along/Along.module.css
- size: function
- cause: inherited pointer-events
- confidence: sure

## boxPoint skips the screen matrix for iframe SVGs
- where: packages/ui/src/components/Along/boxPoint.ts:10 (boxPoint)
- scenario: Mount a curved scrolling control into a same-origin iframe through a React portal and rotate its host. The SVG belongs to the iframe's SVGGraphicsElement constructor, so the outer realm's instanceof test fails and the bounding-box fallback loses the inverse rotation. Dragging should map through the SVG's screen matrix.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Along/boxPoint.ts
- size: line
- cause: realm-dependent SVG type check
- confidence: sure

## A full-turn span can collapse to a near-zero arc at a fractional center angle
- where: packages/ui/src/components/Along/arcInBox.ts:12 (arcInBox)
- scenario: Supply { at: 180.1, span: '360deg' } with the default clockwise direction. Wrapping the two independently calculated endpoints yields approximately 0.09999999999999432 and 0.10000000000002274. arcShape recognizes a full turn only at a zero wrapped difference, so this produces a near-zero sweep instead of a full circle.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Along/arcInBox.ts
- size: line
- cause: independently rounded full-turn endpoints
- confidence: sure

## CurvedLabel draws upside-down glyphs on the lower part of a full circle
- where: packages/ui/src/components/Along/CurvedLabel.tsx:66 (CurvedLabel)
- scenario: In the CurvedLabel story set Span to 360°, Align to Start, and keep Centered on at 0°. The start is at the bottom, while the run chooses its upright side at the top midpoint. Its lower placements are marked turned, but the spans use onRun, which ignores that flag. The story draws the start of the label upside down despite the component's upright-text promise.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Along/CurvedLabel.tsx
- size: design
- cause: whole-run orientation applied to every glyph
- confidence: sure

## CurvedLabel sends text off a full circle at the seam
- where: packages/ui/src/components/Along/CurvedLabel.tsx:62 (CurvedLabel)
- scenario: In the CurvedLabel story set Span to 360°, Align to Start and Offset to 100px. The first glyphs have negative distances on a closed track and extend straight along the start tangent. Moving a label back along the full circle should carry those glyphs around the seam.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Along/CurvedLabel.tsx
- size: line
- cause: open-end extension used on closed run
- confidence: sure

## CurvedLabel's story allows an inset that collapses the label's arc
- where: packages/ui/src/components/Along/CurvedLabel.stories.tsx:27 (Default)
- scenario: Set Box to 160px and Inset to 80px using the story controls. The fitted radius is zero and the label still takes its curved placement path. There is no arc to follow, so glyphs run along tangents at the center. The story should constrain the inset to a range that leaves an arc to demonstrate.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Along/CurvedLabel.stories.tsx
- size: line
- cause: independent size and inset ranges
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
