## Box insertion discards the supplied label
- where: apps/guide-stoat/src/steps/20-schemas/BoxInsert.tsx:35 (BoxInsert)
- scenario: An insert binding using the declared params `{ kind: 'box', label: 'Review' }` creates a child labeled “Drawn”. The supplied label should become the child's text.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: hard-coded label text
- confidence: sure

## Resizing a box leaves its label centered in the old rectangle
- where: apps/guide-stoat/src/steps/20-schemas/Stoat.tsx:88 (label)
- scenario: Select Start and drag its right edge from 120 to 240 world units. The label still uses its separate 120-unit pose and sits 60 units from the left edge, while the new center is 120 units from that edge. Drawn boxes have the same problem because BoxInsert copies the initial bounds into the label. The resize action writes the selected box's pose and the label painter centers text in the child's own pose.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/20-schemas/BoxInsert.tsx, apps/guide-stoat/src/steps/20-schemas/drawBox.ts
- size: design
- cause: label geometry snapshots parent dimensions
- confidence: sure

## The grid snaps boxes to lines it does not draw
- where: apps/guide-stoat/src/steps/20-schemas/Stoat.tsx:143 (StoatEditor)
- scenario: Pan to expose the striped workspace left of the page, then drag Start there with Snap enabled and no nearby alignment target. The box can still jump to the 20-unit lattice in the striped area even though there are no grid lines there. The preset uses PAGE bounds for painting alone and offers unbounded fallback snap targets. The visible grid and its snap targets should cover the same area.
- evidence: read
- severity: medium
- fix: packages/guides/src/grid/preset.ts, packages/guides/src/sources/grid.ts
- size: design
- cause: page bounds constrain only grid painting
- confidence: sure

## The dispatch log hides how an open keymap consumed an input
- where: apps/guide-stoat/src/steps/20-schemas/DispatchLog.tsx:96 (DispatchLog)
- scenario: Open Arrange with A and press an unbound key that the open keymap swallows. The dispatcher records a handled input with `skipped: 'keymap'`. The log drops the record when no binding matched, and its heading at line 110 omits the skip reason even for a retained record. The log should show that the keymap handled the input without walking a binding.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: matched-only filter and omitted skip reason
- confidence: sure

## Dispatch records can grow the entire editor instead of scrolling in the log
- where: apps/guide-stoat/src/steps/20-schemas/Stoat.css:57 (.stoat-body)
- scenario: In a side-by-side frame tall enough for the stage and a short log, fill the log with dispatches that each have several candidate rows. The body's min-content height includes the main column's min-content height, which includes the log's contents because the log has only inline-size containment. The editor can grow past its frame and scroll as a whole instead of keeping the canvas and sidebar in place while the log scrolls.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: log block size contributes to ancestor minimum height
- confidence: likely

## Box insertion loses the minimum size before subsequent resizes
- where: apps/guide-stoat/src/steps/20-schemas/BoxInsert.tsx:29 (BoxInsert)
- scenario: A box tool binding supplies `minSize: { width: 100, height: 60 }`. The insert action applies the minimum during drawing and passes it to the dep. The dep drops it when creating the box data, so a later Select resize can shrink the box to the demo's 60-by-40 floor. The inserted box should retain its own minimum for future resizes.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/18-picking/model.ts
- size: function
- cause: per-box constraint omitted from stored data
- confidence: sure

## Box insertion ignores an explicit stroke width
- where: apps/guide-stoat/src/steps/20-schemas/BoxInsert.tsx:32 (BoxInsert)
- scenario: A box insert binding supplies a stroke width of 6. The insert action puts it in `extras.style.strokeWidth`, but the dep always commits a 2-unit outline. A supplied width should reach the stored stroke, with 2 as the fallback.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: hard-coded stroke width
- confidence: sure

## Files read

apps/guide-stoat/src/steps/20-schemas/BoxInsert.tsx
apps/guide-stoat/src/steps/20-schemas/DispatchLog.tsx
apps/guide-stoat/src/steps/20-schemas/GridField.tsx
apps/guide-stoat/src/steps/20-schemas/PrefsBar.tsx
apps/guide-stoat/src/steps/20-schemas/Stoat.css
apps/guide-stoat/src/steps/20-schemas/Stoat.tsx

<!-- done: 7 findings, files read: 6 -->
