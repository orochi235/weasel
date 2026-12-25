## Export failures carry over to a different annotation store
- where: packages/labkit/src/annotations/ExportMenu.tsx:86 (useCaptureRun)
- scenario: A capture of the picture target fails, then the mounted menu receives another trial's annotation API with the same target ID, format and scale. The old failure still appears, including when the first capture rejects after the trial changes. The new trial has made no failing request.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: failure identity omits the store
- confidence: sure

## A successful export closes the panel after the user changes its settings
- where: packages/labkit/src/annotations/ExportMenu.tsx:121 (ExportMenu)
- scenario: Start a PNG export with an asynchronous base and switch to SVG while the export runs. The format controls accept the change, but the completed PNG closes the same panel, interrupting the user's next export.
- evidence: read
- severity: low
- fix:
- size: function
- cause: completion checks opening identity alone
- confidence: sure

## A sparse freehand stroke can pass with a chord outside the maximum error
- where: packages/labkit/src/annotations/calibration/score.ts:131 (geometry)
- scenario: Trace the circle guide closely except for one quick straight chord across a roughly 100-degree arc, also tracing that arc separately by doubling back. The recorded chord endpoints and remaining samples lie on the guide, and the separately traced arc keeps reverse coverage small. The chord midpoint is roughly 13 content units from the guide, yet the forward maximum only checks stored vertices and can pass the stroke.
- evidence: read
- severity: low
- fix:
- size: function
- cause: forward error omits segment interiors
- confidence: sure

## A base measured during capture changes the output box without moving its marks
- where: packages/labkit/src/annotations/capture.ts:239 (captureTarget)
- scenario: An instrument uses the documented CaptureSource.content override after rendering its picture for export. A scene fitted to a 200 by 100 target has a mark at its center. If the base reports 400 by 200, both export paths draw the mark around (100, 50), while the same fraction of the new picture is (200, 100).
- evidence: read
- severity: medium
- fix: packages/labkit/src/annotations/drawOne.ts, packages/labkit/src/annotations/markPictures.ts
- size: function
- cause: output dimensions override scene units
- confidence: sure

## Capture can combine an earlier base with marks edited during export
- where: packages/labkit/src/annotations/capture.ts:198 (stackRaster)
- scenario: Start exporting an image-backed target, then move a mark while the image loads. The capture reads the mark scene only after image loading and renderer warmup, so the exported mark can land at the new position over the picture selected at the earlier click. An SVG capture can read the same scene before those additional waits.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: deferred reads of the live scene
- confidence: sure

## Mark history misses a new edit at a scene's history limit
- where: packages/labkit/src/annotations/history.ts:68 (MarkHistory.observe)
- scenario: Follow a core scene configured with historyLimit 1 and a second scene. Make an edit on the first, then the second, then the first again. The first scene replaces its oldest entry while its history index stays at 1, so global undo takes back the second scene's edit before the latest edit.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: change classification relies on depth increasing
- confidence: sure

## Releasing a stacked mark-store registration can leave the wrong vocabulary active
- where: packages/labkit/src/annotations/labMarkStores.ts:59 (createLabMarkStores)
- scenario: Register the same annotation API twice under one trial ID with different vocabulary callbacks, then release the newer registration. The older registration becomes live again, but its entry still uses the newer registration's vocabulary. A second registration with no callback also inherits the first registration's callback while it is live.
- evidence: read
- severity: low
- fix:
- size: design
- cause: vocabulary keyed by store identity instead of registration
- confidence: sure

## An earlier clipboard request can erase feedback for a newer calibration report
- where: packages/labkit/src/annotations/calibration/CalibrationResults.tsx:101 (CalibrationResults)
- scenario: Click Copy report, edit a mark, then copy the updated report while the first clipboard request is pending. If the newer request completes first, its feedback appears. When the older request settles, it replaces that feedback with a record for the earlier run, so the current run's displayed feedback disappears.
- evidence: read
- severity: low
- fix:
- size: function
- cause: async completions overwrite feedback out of order
- confidence: likely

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

<!-- done: 8 findings, files read: 29 -->
