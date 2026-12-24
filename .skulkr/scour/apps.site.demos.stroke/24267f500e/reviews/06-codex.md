## A long unbroken note expands the storage table beyond the demo
- where: apps/site/demos/StorageDemo.module.css:26 (.table)
- scenario: Paste a long URL or token into Note. The cache and localStorage cells display the full JSON string with normal table wrapping, so an unbroken value can widen the table beyond the 560 px demo and push the pending indicator offscreen. The table should wrap or constrain long values while keeping the columns readable.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: unconstrained table cell content
- confidence: sure

## The streaming cell counter can trail the nodes by one completed load
- where: apps/site/demos/StreamingDemo.tsx:46 (StreamingDemo)
- scenario: Let the initial loads settle. Each cell inserts its 36 nodes and notifies the scene before TileStream records the cell as held in a subsequent promise reaction. A render from the scene notification can read the previous cell count alongside the new node count, with no notification when the held count catches up. The settled readout should account for the final cell without further interaction.
- evidence: read
- severity: medium
- fix: packages/core/src/core/stream/streamScene.ts, packages/tiles/src/stream.ts
- size: design
- cause: readout subscribed to a different mutation boundary
- confidence: likely

## Width slider changes a value the ribbon and pencil strokes do not use
- where: apps/site/demos/StrokeAndFillDemo.tsx:257 (PaintPanel)
- scenario: Select the seeded ribbon and drag Width from 4 to 20. All five anchors already have explicit widths, so setStrokeWidth changes the fallback and the readout while the ribbon keeps the same outline. The Width control should change the visible width or explicitly indicate that it edits a fallback.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: width control edits only the overridden fallback
- confidence: sure

## Editing the ribbon taper can replace another selected stroke's pressure samples
- where: apps/site/demos/StrokeAndFillDemo.tsx:198 (PaintPanel)
- scenario: Select the ribbon first, then add a pencil stroke to the selection. Drag Taper. Its visibility is based on the first selected node, but setStrokeWidth writes the five ribbon widths onto every selected stroke, replacing the pencil stroke's pressure profile. A ribbon-only control should leave the other strokes alone.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: single-node control invokes a selection-wide edit
- confidence: sure

## Repeated PDF writes can leak an object URL
- where: apps/site/demos/StrokeTrimLabDemo.tsx:137 (PdfExport)
- scenario: Start two PDF writes before the first finishes. If both promises resolve before React commits the URL state, both allocate object URLs but only the last URL reaches the cleanup effect. The overwritten URL stays allocated even after leaving the trial. Each allocated URL should have an owner that revokes it.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: concurrent requests allocate before URL ownership is established
- confidence: sure

## The outline uses group-local coordinates after moving a group
- where: apps/site/demos/StrokeWidthLabDemo.tsx:88 (outlineLayer)
- scenario: Enable Show strokeToPath outline, use Select to group two waves with the arrange shortcut, and move the group. The normal renderer composes the group transform, but the magenta outline is built from each child's local pose and does not follow the translated group. The outline should coincide with the rendered strokes.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: path transformation omits ancestor poses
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

<!-- done: 6 findings, files read: 9 -->
