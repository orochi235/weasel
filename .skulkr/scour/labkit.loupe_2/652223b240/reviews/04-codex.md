## Canvas and host rectangles are subtracted across iframe coordinate systems

- where: packages/labkit/src/loupe/sourceLens.ts:59 (sourceBoxIn)
- scenario: Place a same-origin iframe 200 client px to the right of the parent host's content origin and a canvas 10 px inside the iframe viewport. The canvas is reported 10 px from the host origin instead of at least 210 px away, because its client rect is relative to the iframe. The lens and sampler consequently miss the canvas or read the wrong pixel. The existing cross-document test mocks both client rectangles as though they shared an origin.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/sourceLens.test.ts
- size: function
- cause: mixed viewport coordinates
- confidence: sure

## A flattened host yields an infinite source box for a visible canvas

- where: packages/labkit/src/loupe/sourceLens.ts:60 (sourceBoxIn)
- scenario: Collapse a lens host with CSS scaleX(0) while its source canvas remains visible in a sibling pane. The host's horizontal scale is zero, so a positive canvas width becomes Infinity and hasArea lets it through. The pixel source reports itself ready and attempts capture with invalid coordinates. A flattened host has no usable mapping and should yield an empty box.
- evidence: read
- severity: low
- fix: packages/labkit/src/loupe/sourceLens.test.ts
- size: line
- cause: division by a flattened host axis
- confidence: sure

## A canvas hidden with CSS visibility remains readable by the loupe

- where: packages/labkit/src/loupe/sourceLens.ts:58 (sourceBoxIn)
- scenario: Hide a connected canvas with visibility:hidden while keeping the lens host visible. Its content box keeps its layout dimensions and its backing pixels remain available. The loupe still displays and samples those pixels even though the documented behavior gives an unshown canvas no readable area.
- evidence: read
- severity: medium
- fix: packages/labkit/src/loupe/sourceLens.test.ts
- size: line
- cause: layout dimensions mistaken for visibility
- confidence: sure

## Files read

packages/labkit/src/loupe/sourceLens.ts

<!-- done: 3 findings, files read: 1 -->
