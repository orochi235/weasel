## A canvas inside a same-origin iframe is measured in the wrong viewport
- where: packages/labkit/src/loupe/sourceLens.ts:59 (sourceBoxIn)
- scenario: Pass a canvas inside a same-origin iframe positioned 300 px from the parent viewport's left edge, with a lens host in the parent document. A canvas at x=20 in the iframe is treated as being at x=20 in the parent viewport. The lens should locate it at x=320 before applying the host offset, even with an unbordered, unscaled iframe.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: direct subtraction of coordinates from different viewports
- confidence: sure

## A flattened lens host produces an invalid source rectangle
- where: packages/labkit/src/loupe/sourceLens.ts:60 (sourceBoxIn)
- scenario: Animate a host with an independently positioned source canvas through scaleX(0). The host has zero horizontal client scale, but the source has positive shown width. Dividing by the host scale gives an infinite width and a non-finite origin, and hasArea can accept the box. The source box should have no drawable area while host coordinates are undefined.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: unchecked division by host scale
- confidence: sure

## A visibility-hidden canvas still supplies pixels to a separate lens
- where: packages/labkit/src/loupe/sourceLens.ts:59 (sourceBoxIn)
- scenario: Toggle a mounted source canvas to visibility:hidden while keeping the lens host visible. Its content box retains its dimensions, so drawSourceLens still shows its backing pixels. The source box contract says an unshown canvas has no area.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: layout bounds used as the only visibility check
- confidence: sure

## Letterboxed canvases map the reticle to the wrong backing pixel
- where: packages/labkit/src/loupe/sourceLens.ts:59 (sourceBoxIn)
- scenario: Show a 200×100 backing canvas in a 200×200 CSS content box with object-fit:contain and centered object-position. The visible image spans y=50 through y=150, but the lens maps the full 200 px of height to the backing store. At y=60 it reads backing row 30 instead of row 10, and it reports pixels in the letterbox.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: content box assumed to equal the displayed bitmap bounds
- confidence: sure

## Mirrored canvases show pixels from the opposite side of the reticle
- where: packages/labkit/src/loupe/sourceLens.ts:61 (sourceBoxIn)
- scenario: Apply scaleX(-1) to a 200 px wide canvas with an untransformed lens host. At 20 px from the visible left edge, the lens reads near backing column 20 instead of near column 180 and renders neighboring pixels in their original order. A bounding rectangle with positive scale loses the reflection.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/sources/pixelSource.ts, packages/labkit/src/loupe/sources/captureRect.ts
- size: design
- cause: axis-aligned source box lacks orientation
- confidence: sure

## Files read
packages/labkit/src/loupe/sourceLens.ts

<!-- done: 5 findings, files read: 1 -->
