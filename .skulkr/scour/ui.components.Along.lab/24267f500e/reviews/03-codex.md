## A full-turn span can collapse to a nearly zero-length arc at a fractional bearing
- where: packages/ui/src/components/Along/arcInBox.ts:12 (arcInBox)
- scenario: Configure a dial with `{ at: 180.1, span: '360deg' }`. Subtracting 180 gives approximately 0.09999999999999432, while adding 180 and wrapping gives approximately 0.10000000000002274. The resulting positive difference is treated as the sweep instead of a full turn, so the control track effectively disappears. The full-turn request should produce a closed circle at every bearing.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Along/arcInBox.ts
- size: line
- cause: independently rounded endpoints encode a full turn through exact equality
- confidence: sure

## SVGs in a same-origin iframe bypass the inverse screen matrix
- where: packages/ui/src/components/Along/boxPoint.ts:10 (boxPoint)
- scenario: Portal a Slider from the parent window into an iframe, as UI supports for popouts, and rotate the slider's ancestor. The SVG frame has a screen matrix, but is an instance of the iframe's SVGGraphicsElement. The parent-realm check rejects it and the bounding-box fallback cannot undo the rotation, so dragging to a visible tick can select a different value.
- evidence: read
- severity: medium
- size: line
- cause: instanceof checks the caller's realm
- confidence: sure

## Ordinary controls inside Along lose pointer input
- where: packages/ui/src/components/Along/Along.module.css:4 (.along)
- scenario: Put a native button inside Along alongside a curved label. The pointer-events rule is inherited by the button, so clicks pass through it even though the component documentation promises that other controls behave as they do outside Along. The button can still receive keyboard focus.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Along/Along.tsx
- size: design
- cause: pass-through container disables hit testing on children that do not opt back in
- confidence: sure

## CurvedLabel leaves the circle when its offset moves text across a full turn's seam
- where: packages/ui/src/components/Along/CurvedLabel.tsx:62 (CurvedLabel)
- scenario: In the label story, select 360 degrees, start alignment, and a positive 80 px offset with the default box. Characters shifted before the seam go straight along the endpoint tangent, so the label visibly breaks away from the circle. The offset should move text along the closed track across the seam.
- evidence: read
- severity: medium
- size: line
- cause: placement uses open-end extension on a closed run
- confidence: sure

## CurvedLabel can render upside-down text even at zero offset
- where: packages/ui/src/components/Along/CurvedLabel.tsx:66 (CurvedLabel)
- scenario: In the story, choose a full turn centered at 0 degrees with start alignment. The run picks upright orientation at the top, but the first letters near the bottom get rotations near 180 degrees. The span uses the base placement class, which ignores the upright correction provided for those positions.
- evidence: read
- severity: medium
- size: line
- cause: span does not apply the per-position upright rotation
- confidence: sure

## Border or padding changes can leave CurvedLabel's character widths stale
- where: packages/ui/src/components/Along/CurvedLabel.tsx:53 (CurvedLabel)
- scenario: Use the label's className to add horizontal padding to each character span in a highlighted state. The content width remains unchanged while the border box grows. The observer watches the content box, and changing the class alone does not rerun measurement, so character spacing and alignment still use the old widths.
- evidence: read
- severity: low
- size: line
- cause: observer watches a different box from the one measured
- confidence: sure

## Widths below half a CSS pixel are rounded to zero before checking computed style
- where: packages/ui/src/components/Along/layoutWidth.ts:10 (layoutWidth)
- scenario: Set the gap of a 300 px run row to 0.1%. The existing percentage-gap probe in useRunGap creates a block with width about 0.3 px. Its offsetWidth rounds to zero, so layoutWidth returns zero without reading the computed width. This drops the gap along the curved row while the straight CSS row can retain it.
- evidence: read
- severity: low
- size: line
- cause: early zero return conflates a missing layout box with a fractional width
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

<!-- done: 7 findings, files read: 13 -->
