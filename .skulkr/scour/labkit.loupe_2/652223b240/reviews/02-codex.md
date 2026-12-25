## A canvas inside an iframe is magnified at the wrong position in the parent page

- where: packages/labkit/src/loupe/sourceLens.ts:62 (sourceBoxIn)
- scenario: Place a same-origin iframe 300 CSS px from the left of the parent viewport, with its canvas 20 px from the left inside the iframe. A lens hosted in the parent subtracts its own client origin from 20 instead of from the canvas's parent-client position, shifting rendering and color picks by the iframe offset. The cross-document test supplies both rectangles in a common coordinate space and misses this case.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: subtraction across document-local client coordinate systems
- confidence: sure

## Flattening the lens host produces a nonfinite source box

- where: packages/labkit/src/loupe/sourceLens.ts:62 (sourceBoxIn)
- scenario: Collapse a stage with CSS scaleX(0) while a connected canvas is inside it. The host and canvas both have zero horizontal client scale. Source width divides zero by zero and becomes NaN instead of returning an empty rectangle.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unguarded division by host scale
- confidence: sure

## A rounded-up lens backing store can retain pixels after the frame disappears

- where: packages/labkit/src/loupe/sourceLens.ts:92 (drawSourceLens)
- scenario: At DPR 1.5, a 101 CSS px lens gets a 152 px backing store from attachFrameCell. A previous enlargement can paint through the last column because the source crop is rounded outward. When a captured source reports no frame, drawSourceLens clears only 151.5 backing px and can leave part of that column visibly stale. Clear the entire backing store in device coordinates as clearCell does.
- evidence: read
- severity: low
- fix:
- size: line
- cause: clearing the nominal CSS extent instead of the rounded backing extent
- confidence: likely

## A canvas using object-fit contain maps letterboxing to source pixels

- where: packages/labkit/src/loupe/sourceLens.ts:59 (sourceBoxIn)
- scenario: Put a square canvas backing store in a 400 × 200 CSS px canvas with object-fit: contain and default centered positioning. The displayed pixels span x=100 through x=300 within the canvas. The source box spans x=0 through x=400, so a pick at x=50 reports a pixel from the square and the lens stretches the image horizontally. Both should use the fitted image rectangle.
- evidence: read
- severity: low
- fix:
- size: function
- cause: content box assumed to equal the displayed bitmap rectangle
- confidence: sure

## Visibility-hidden canvases still supply pixels to the lens

- where: packages/labkit/src/loupe/sourceLens.ts:57 (sourceBoxIn)
- scenario: Hide a connected source canvas with visibility: hidden while keeping its layout space reserved. It retains its content box, so the Pixels source still reports ready and the lens shows the hidden canvas's backing pixels. The documented no-area behavior for a canvas that is not shown should apply.
- evidence: read
- severity: low
- fix:
- size: line
- cause: layout box used as the only visibility check
- confidence: sure

## Files read

packages/labkit/src/loupe/sourceLens.ts

<!-- done: 5 findings, files read: 1 -->
