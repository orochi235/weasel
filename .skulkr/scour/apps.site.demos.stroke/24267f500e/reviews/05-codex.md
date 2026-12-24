## A long unbroken note pushes the pending column out of the storage table's viewport
- where: apps/site/demos/StorageDemo.module.css:24 (.table)
- scenario: Paste a long URL or a few hundred unbroken characters into Note. The cache column and then the localStorage column each contain the entire unbroken JSON string, so automatic table layout expands beyond the demo width and pushes the pending indicator off-screen. The values should wrap within their columns so the three states can be compared together.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: no wrapping rule for unbounded record text
- confidence: sure

## The cell counter can stay one load behind the node counter
- where: apps/site/demos/StreamingDemo.tsx:52 (StreamingDemo)
- scenario: On initial load or after a pan, the scene notification fires when the last batch of nodes is inserted. The tile stream records the cell as held in a later promise continuation, with no readout notification of its own. A render processed between those steps shows all the nodes but too few cells until another interaction refreshes it. Both counters should describe the same settled load.
- evidence: read
- severity: low
- fix: packages/core/src/core/stream/useSceneStream.ts, packages/core/src/core/stream/streamScene.ts
- size: design
- cause: cell count sampled on an earlier scene event
- confidence: likely

## The taper slider still writes five widths after the ribbon gains or loses anchors
- where: apps/site/demos/StrokeAndFillDemo.tsx:201 (PaintPanel)
- scenario: Open the ribbon in anchor-edit mode and delete an interior anchor. The path edit remaps the original widths to the four surviving anchors. Moving Taper then replaces that array with five entries, so the last surviving anchor gets the center width and the intended 4-unit endpoint width is ignored. The taper should use the current path's anchor count and keep both endpoints thin.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: fixed seed anchor count used for later edits
- confidence: sure

## The Width slider is ineffective on the ribbon and pressure strokes
- where: apps/site/demos/StrokeAndFillDemo.tsx:257 (PaintPanel)
- scenario: Select the initial ribbon or draw and select a pencil stroke, then drag Width from 4 to 20. The panel changes its number and commits a stroke edit, but every anchor has an explicit width and those widths still define the same ribbon. The demo should either provide an effective width edit for these strokes or omit the inapplicable control.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: fallback width presented as an effective width
- confidence: sure

## The taper slider can replace a different selected stroke's pressure samples
- where: apps/site/demos/StrokeAndFillDemo.tsx:201 (PaintPanel)
- scenario: Draw a pencil stroke, then marquee-select it and the original ribbon with the ribbon first in the selection. The panel shows the ribbon's Taper control, but setStrokeWidth applies the five ribbon widths to the entire selection, replacing the pencil stroke's pressure widths. This ribbon-specific control should affect only the ribbon it describes.
- evidence: read
- severity: medium
- fix: same file
- size: line
- cause: selection-wide action used for a ribbon-only field
- confidence: likely

## Overlapping PDF writes can leave an object URL unreleased
- where: apps/site/demos/StrokeTrimLabDemo.tsx:137 (PdfExport)
- scenario: Activate Write PDF again while the first export is pending. Both completions can create URLs before React commits either result, leaving only the last URL in state with an associated cleanup. Overlapping writes can also publish a completion or error from the earlier request after the later request has settled. Only the current request should publish a result, and every allocated URL should have a cleanup.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: concurrent completions share one react state slot
- confidence: sure

## The export pane can consume the trim trial's entire canvas width
- where: apps/site/demos/StrokeTrimLabDemo.module.css:3 (.trial)
- scenario: Narrow the lab's trial area to 22rem or less, such as when viewing a narrow split. The bounded export track can take all the available width while the flexible canvas track has a zero minimum, leaving no visible canvas to compare with the export. The layout should keep both surfaces usable at that width.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: sidebar track takes precedence over the zero-minimum canvas
- confidence: sure

## The stroke outline uses a grouped mark's local pose as its world pose
- where: apps/site/demos/StrokeWidthLabDemo.tsx:88 (outlineLayer)
- scenario: With Select, group two of the example strokes and move the group, then turn on the outline. The visible strokes follow the parent transform, but strokeToPath receives each child's local pose and the overlay is emitted directly in world coordinates. The outlines should follow the same parent transform as the strokes.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: parent transform omitted from outline geometry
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
