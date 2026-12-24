## A long note expands the storage table past the demo

- where: apps/site/demos/StorageDemo.module.css:22 (.table)
- scenario: Paste a long unbroken token into Note. The cache cell and, after flush, the localStorage cell display it without break opportunities, so the table exceeds the 560px demo width. The values should wrap or scroll within the demo.
- evidence: read
- severity: low
- size: line
- cause: unbounded intrinsic table cell width
- confidence: sure

## The streaming hint promises eviction above a count the demo can sustain

- where: apps/site/demos/StreamingDemo.tsx:70 (StreamingDemo)
- scenario: Zoom out until the viewport and its surrounding ring want more than 64 cells. This stream disallows coarser levels and retains wanted cells past the retention target, so the readout can remain above 64. The hint should explain that wanted cells take priority over the retention target.
- evidence: read
- severity: low
- size: line
- cause: hint describes a retention target as an eviction threshold
- confidence: sure

## The ribbon's Taper control can overwrite another selected shape's anchor widths

- where: apps/site/demos/StrokeAndFillDemo.tsx:201 (PaintPanel)
- scenario: Select the ribbon first, then Shift-select the gradient swatch. Changing the ribbon's Taper applies the ribbon's five-entry width array to the swatch as well, changing its uniform border. Taper should target only the ribbon whose widths it displays.
- evidence: read
- severity: medium
- size: line
- cause: ribbon-specific edit uses the full selection
- confidence: sure

## Taper rebuilds widths for the original ribbon after its anchors change

- where: apps/site/demos/StrokeAndFillDemo.tsx:201 (PaintPanel)
- scenario: Enter anchor editing on the ribbon, insert an anchor before its final endpoint, then change Taper. The slider writes five widths to a path with six anchors. The fifth anchor now gets the endpoint width and the sixth falls back to base width. The taper should follow the current path's anchors.
- evidence: read
- severity: medium
- size: function
- cause: fixed width array tied to seed geometry
- confidence: sure

## Width does not resize the ribbon's body or the pencil trail

- where: apps/site/demos/StrokeAndFillDemo.tsx:257 (PaintPanel)
- scenario: Select the seeded ribbon or draw and select a pencil trail, then move Width. The readout changes base width, but the authored width at every anchor overrides it, leaving the stroke body the same thickness. The panel should expose a width edit that affects the stroke or explain that its anchor widths already determine thickness.
- evidence: read
- severity: medium
- size: function
- cause: uniform width control shown for fully specified vertex widths
- confidence: sure

## The export sidebar can consume the entire trim canvas column

- where: apps/site/demos/StrokeTrimLabDemo.module.css:3 (.trial)
- scenario: Open the lab with a trial area 22rem wide or narrower. The sidebar track can take the full width and the canvas track shrinks to zero, making the live half of the comparison unusable. The layout should give the canvas usable space at narrow widths.
- evidence: read
- severity: medium
- size: function
- cause: fixed sidebar maximum paired with a zero-minimum canvas
- confidence: sure

## Repeated PDF requests can leave an obsolete error beside a successful link

- where: apps/site/demos/StrokeTrimLabDemo.tsx:132 (PdfExport)
- scenario: Click Write PDF twice while the first export is pending. If one request fails and the other succeeds, both can publish their result under the same live flag, leaving an error and a PDF link visible together. Only the current request should publish its result.
- evidence: read
- severity: low
- size: function
- cause: concurrent exports share result state without request ownership
- confidence: likely

## The stroke outline stays on the old edge during a Girth drag

- where: apps/site/demos/StrokeWidthLabDemo.tsx:83 (outlineLayer)
- scenario: Turn on Show strokeToPath outline and drag a stroke edge with Girth. The canvas renders the action's preview data, but the outline reads the committed nodes directly. The magenta hairline shows the old stroke region until release, even though it is presented as the outline of the visible ribbon.
- evidence: read
- severity: medium
- size: function
- cause: outline layer bypasses preview-aware node reads
- confidence: sure

## Files read

apps/site/demos/StorageDemo.module.css
apps/site/demos/StorageDemo.tsx
apps/site/demos/StreamingDemo.module.css
apps/site/demos/StreamingDemo.tsx
apps/site/demos/StrokeAndFillDemo.tsx
apps/site/demos/StrokeMarkersDemo.tsx
apps/site/demos/StrokeTrimLabDemo.module.css
apps/site/demos/StrokeTrimLabDemo.tsx
apps/site/demos/StrokeWidthLabDemo.tsx

<!-- done: 8 findings, files read: 9 -->
