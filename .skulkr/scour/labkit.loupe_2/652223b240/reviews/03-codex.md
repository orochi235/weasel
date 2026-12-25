## A canvas in an iframe is mapped as if its viewport began at the parent viewport origin
- where: packages/labkit/src/loupe/sourceLens.ts:59 (sourceBoxIn)
- scenario: A parent-page lens uses a same-origin iframe's canvas, with the frame at parent client x=300 and the canvas at iframe client x=20. For a parent host starting at x=0, the lens places the source at x=20 instead of x=320. Aiming over the actual canvas then reads a different pixel or falls outside the source.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: subtraction of client coordinates from different viewport coordinate systems
- confidence: sure

## A visibility-hidden canvas remains available for magnification and sampling
- where: packages/labkit/src/loupe/sourceLens.ts:57 (sourceBoxIn)
- scenario: A live canvas is temporarily hidden with CSS visibility: hidden while keeping its layout. It remains connected and has a nonzero content box, so the pixel source reports ready and the loupe still displays or samples its backing pixels. The documented source box for a canvas that is not shown has no area.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: layout geometry used as the sole visibility check
- confidence: sure

## A flattened host yields an invalid source box that can still pass the area check
- where: packages/labkit/src/loupe/sourceLens.ts:60 (sourceBoxIn)
- scenario: A host animates through scaleX(0) while its source canvas is a visible sibling elsewhere on the page. The host's measured x scale is zero and the source has positive client width, so the computed box has infinite width. hasArea accepts it and the pixel source reports ready even though the host has no invertible client-to-local mapping.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: unchecked division by the host scale
- confidence: sure

## Clearing the lens can leave old pixels on a rounded backing-store edge
- where: packages/labkit/src/loupe/sourceLens.ts:92 (drawSourceLens)
- scenario: A 101 CSS px lens at DPR 1.25 gets a 126 px backing store when rounded down, but at DPR 1.5 it gets a 152 px backing store when rounded up from 151.5. After an opaque draw, the source can temporarily return null while the canvas stays the same size. The transformed clear in the latter case ends at device x=151.5, leaving the backing edge only partially cleared instead of clearing the full lens.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: clearing the logical extent instead of the rounded device extent
- confidence: likely

## Files read
packages/labkit/src/loupe/sourceLens.ts

<!-- done: 4 findings, files read: 1 -->
