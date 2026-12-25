## A pending export closes the panel after the user changes export settings
- where: packages/labkit/src/annotations/ExportMenu.tsx:119 (ExportMenu)
- scenario: Start a PNG capture, then change the format to SVG while it is pending. The format control accepts the change, but the PNG completion closes the panel holding the new SVG settings. Completion should apply to the request's settings.
- evidence: read
- severity: low
- size: function
- cause: success guard tracks opening but ignores request identity
- confidence: sure

## A late calibration copy result erases the current run's copy status
- where: packages/labkit/src/annotations/calibration/CalibrationResults.tsx:101 (CalibrationResults)
- scenario: Copy a report, add another mark, and copy the new report while the first clipboard operation is pending. If the new copy resolves first, the first completion overwrites its status, and the run check then hides the current run's confirmation.
- evidence: read
- severity: low
- size: function
- cause: asynchronous completions share one result slot without an ordering guard
- confidence: sure

## Export bases that report a new content size leave existing marks at the old coordinates
- where: packages/labkit/src/annotations/capture.ts:239 (captureTarget)
- scenario: Use the capture test's target that declares 100×60 before capture and returns a 100×300 base. A mark at half height was fitted to y=30. The export grows to the new size but still draws that pose at y=30, where its half-height location should be y=150. Both composition routes use the existing poses.
- evidence: read
- severity: medium
- size: function
- cause: capture substitutes dimensions without reprojecting poses
- confidence: sure

## Changes made while an export base loads can appear over a picture from before those changes
- where: packages/labkit/src/annotations/capture.ts:238 (captureTarget)
- scenario: Start a capture whose async base callback takes a picture of the current instrument and then encodes it. Delete a mark while encoding is pending. The exported picture is from the click, but the deleted mark is gone because composition reads the live scene only after awaiting the base. The picture and marks should represent the same capture.
- evidence: read
- severity: medium
- size: design
- cause: capture holds a mutable scene across asynchronous work
- confidence: sure

## Undo skips the newest target edit when a bounded scene replaces its oldest entry
- where: packages/labkit/src/annotations/history.ts:68 (MarkHistory.observe)
- scenario: Follow two core scenes with historyLimit 2 using the exported MarkHistory. Make two edits on A, one on B, then another on A. A's third edit evicts its oldest entry, leaving its history depth at two. The global order records no A edit after B and Undo takes back B first.
- evidence: read
- severity: medium
- size: design
- cause: unchanged undo depth is treated as unchanged entry identity
- confidence: sure

## A new registration can inherit a removed registration's status vocabulary
- where: packages/labkit/src/annotations/labMarkStores.ts:59 (createLabMarkStores)
- scenario: Register a trial store with a meaning callback, release it, then register that same store again with the optional callback omitted. The new entry still returns the old callback and selection styling reads the removed vocabulary. Concurrent registrations of the same facade with distinct callbacks can also overwrite the callback recovered when a layer is released.
- evidence: read
- severity: low
- size: design
- cause: vocabulary is keyed by store rather than registration
- confidence: sure

## The freehand exercise accepts a circle with a line drawn across its center
- where: packages/labkit/src/annotations/calibration/score.ts:131 (geometry)
- scenario: A freehand mark follows the circle and also includes a segment connecting two opposite points on it, with no sample inside that segment. All sampled vertices are on the guide and the full trace covers the guide, so both checks pass even though part of the drawn polyline goes 36 content units off the guide.
- evidence: read
- severity: low
- size: function
- cause: forward distance samples vertices and omits segment interiors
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

<!-- done: 7 findings, files read: 29 -->
