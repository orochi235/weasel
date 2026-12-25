## Export errors survive a change of annotation store
- where: packages/labkit/src/annotations/ExportMenu.tsx:86 (useCaptureRun)
- scenario: A mounted ExportMenu changes annotation providers after an export fails. If the next trial declares the same target ID, the old trial's error appears in the new trial for the same format and scale. The error should belong to the store that issued the capture.
- evidence: read
- severity: low
- size: function
- cause: error state keyed by target and settings alone
- confidence: sure

## Freehand scoring can pass a stroke with an off-guide chord
- where: packages/labkit/src/annotations/calibration/score.ts:131 (geometry)
- scenario: Trace the circle and then rapidly drag from the closing point across to the opposite edge so consecutive recorded points straddle the diameter. Both vertices are on the guide and the earlier loop covers it, so all three error checks can pass even though the painted chord travels 36 content units off the guide.
- evidence: read
- severity: medium
- size: function
- cause: forward error samples vertices only
- confidence: sure

## An earlier copy can erase feedback for the current calibration run
- where: packages/labkit/src/annotations/calibration/CalibrationResults.tsx:102 (CalibrationResults)
- scenario: Start copying a report, edit a mark, then copy again. If the second clipboard promise resolves first and the first resolves afterward, the old completion replaces the current copied message with a record that the current run filter hides.
- evidence: read
- severity: low
- size: function
- cause: clipboard completions overwrite state in resolution order
- confidence: sure

## PNG and SVG stretch the same raster base differently
- where: packages/labkit/src/annotations/capture.ts:70 (embedRasterBase)
- scenario: Export a 2:1 raster base over a square content box. PNG's drawImage stretches it to the square, while the generated SVG image defaults to xMidYMid meet and letterboxes it. A mark placed over a feature near the upper edge in PNG misses the feature in SVG.
- evidence: read
- severity: medium
- size: function
- cause: SVG image uses its default preserveAspectRatio
- confidence: sure

## A slow export can mix an earlier base with later marks
- where: packages/labkit/src/annotations/capture.ts:238 (captureTarget)
- scenario: A target's asynchronous base captures the picture when Export is clicked. Add or move a mark while the base is pending. The export walks the live scene after the await, so it can include marks made on a different picture from the one in the export.
- evidence: read
- severity: medium
- size: design
- cause: asynchronous capture keeps a live scene reference
- confidence: sure

## A base that supplies new content dimensions leaves marks in the old dimensions
- where: packages/labkit/src/annotations/capture.ts:239 (captureTarget)
- scenario: A target measures as 300×200 on screen, with a mark centered at (150,100). Its documented capture-time base returns content of 600×400. The export uses the larger view box but passes the original pose through, putting that mark a quarter of the way across and down instead of at the center.
- evidence: read
- severity: medium
- fix: packages/labkit/src/annotations/capture.ts, packages/labkit/src/annotations/markPictures.ts
- size: design
- cause: capture-time dimensions replace draw options without converting poses
- confidence: sure

## A direct scene undo leaves the undone coalescing group open
- where: packages/labkit/src/annotations/history.ts:81 (MarkHistory.observe)
- scenario: Restyle a selection spanning targets A and B with one coalesce key. Undo B's part through its scene, then issue another update to A with the same key. The subsequent write can still coalesce into A's old history entry despite the intervening undo, so another undo takes away the original A restyle as well as the new change.
- evidence: read
- severity: medium
- size: line
- cause: direct history moves leave the open group intact
- confidence: sure

## A mark in an unnamed target cannot be resolved from its own ID
- where: packages/labkit/src/annotations/markId.ts:8 (splitMarkId)
- scenario: Declare one target with id '' and add a mark to it. Add and query return IDs starting with '/', but get, update and remove reject those same IDs. The separator at offset zero still encodes the declared target.
- evidence: read
- severity: low
- size: line
- cause: zero separator offset treated as missing
- confidence: sure

## Re-registering a store can retain a released vocabulary
- where: packages/labkit/src/annotations/labMarkStores.ts:59 (createLabMarkStores)
- scenario: Register a store with a vocabulary function, release it, then register the same store without the optional vocabulary. The new registry entry still uses the prior vocabulary and can display prior status colors. Each registration should use its own vocabulary.
- evidence: read
- severity: low
- size: function
- cause: vocabulary stored by store identity across registration lifetimes
- confidence: sure

## Files read

packages/labkit/src/annotations/AnnotationOptions.less
packages/labkit/src/annotations/AnnotationOptions.stories.tsx
packages/labkit/src/annotations/AnnotationOptions.tsx
packages/labkit/src/annotations/AnnotationOverlay.tsx
packages/labkit/src/annotations/AnnotationTargets.tsx
packages/labkit/src/annotations/Annotations.less
packages/labkit/src/annotations/AnnotationsContext.ts
packages/labkit/src/annotations/ExportMenu.tsx
packages/labkit/src/annotations/MarkList.tsx
packages/labkit/src/annotations/calibration/Calibration.less
packages/labkit/src/annotations/calibration/Calibration.stories.tsx
packages/labkit/src/annotations/calibration/CalibrationPicture.tsx
packages/labkit/src/annotations/calibration/CalibrationResults.tsx
packages/labkit/src/annotations/calibration/calibrationInstrument.tsx
packages/labkit/src/annotations/calibration/condition.ts
packages/labkit/src/annotations/calibration/exercises.ts
packages/labkit/src/annotations/calibration/score.ts
packages/labkit/src/annotations/canvasTarget.ts
packages/labkit/src/annotations/capture.ts
packages/labkit/src/annotations/drawOne.ts
packages/labkit/src/annotations/frac.ts
packages/labkit/src/annotations/history.ts
packages/labkit/src/annotations/index.ts
packages/labkit/src/annotations/labMarkStores.ts
packages/labkit/src/annotations/labMarks.ts
packages/labkit/src/annotations/markContent.ts
packages/labkit/src/annotations/markData.ts
packages/labkit/src/annotations/markGesture.ts
packages/labkit/src/annotations/markId.ts

<!-- done: 9 findings, files read: 29 -->
