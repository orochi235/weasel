## Export errors can follow the user to a different trial
- where: packages/labkit/src/annotations/ExportMenu.tsx:86 (useCaptureRun)
- scenario: A mounted export menu switches annotation providers while a capture is pending. If the two trials both declare a target named "picture" and the old capture fails, its error is shown against the new trial's target at the same format and scale. The error belongs to the old capture's store.
- evidence: read
- severity: low
- size: function
- cause: capture identity omits the store
- confidence: sure

## A late report copy can erase the current run's confirmation
- where: packages/labkit/src/annotations/calibration/CalibrationResults.tsx:102 (CalibrationResults)
- scenario: Start copying one run, edit a mark, and copy the new run. If the second clipboard promise settles first, its confirmation appears, then disappears when the first result overwrites it. The completion of the earlier copy should leave the current run's result alone.
- evidence: read
- severity: low
- size: function
- cause: completion writes are unordered
- confidence: sure

## A capture that measures a new content size leaves marks in the old coordinate system
- where: packages/labkit/src/annotations/capture.ts:239 (captureTarget)
- scenario: Extend the "grows" setup in capture.test.ts with a point at the vertical midpoint. The store fits its pose to the declared 100×60 box before calling captureTarget. The base then returns content 100×300. The export draws the point at y=30, placing it at 10% of the new box where its original fraction says 50%. Both output routes receive the original scene poses.
- evidence: read
- severity: medium
- fix: packages/labkit/src/annotations/markPictures.ts, packages/labkit/src/annotations/drawOne.ts
- size: function
- cause: measured content replaces output dimensions without transforming poses
- confidence: sure

## A slow image capture can export edits made after the request
- where: packages/labkit/src/annotations/capture.ts:192 (stackRaster)
- scenario: Download PNG with an image URL base that takes time to load, then move or delete a mark while the image loads. The renderer reads the live scene after the image and renderer warmup finish. The result can pair the later mark layout with the original draw options and base, instead of capturing the picture requested.
- evidence: read
- severity: medium
- fix: packages/labkit/src/annotations/markPictures.ts
- size: function
- cause: the capture retains a live scene across asynchronous work
- confidence: sure

## Marks on an empty-string target cannot be edited by their own IDs
- where: packages/labkit/src/annotations/markId.ts:8 (splitMarkId)
- scenario: Use the empty-string target supported by ExportMenu.test.tsx and add a mark. Its generated ID starts with a slash. Query lists it, but update, remove, and selection lookup reject its ID because the last slash is at index zero.
- evidence: read
- severity: medium
- size: line
- cause: the inverse rejects an empty target prefix
- confidence: sure

## Registrations of the same store overwrite each other's status vocabularies
- where: packages/labkit/src/annotations/labMarkStores.ts:43 (createLabMarkStores)
- scenario: Register a store under a trial ID, then temporarily register the same store again under that ID with a different meaning callback. Releasing the top registration restores the first layer but its entry still exposes the second callback. A top registration with the callback omitted also inherits the first callback even while it is active.
- evidence: read
- severity: low
- size: function
- cause: meaning is keyed by store identity instead of registration
- confidence: sure

## Pane-local undo leaves a coalescing group open after history has moved
- where: packages/labkit/src/annotations/history.ts:81 (MarkHistory.observe)
- scenario: Perform a keyed restyle across two targets, undo the latest target's part through the scene, then restyle under the same key while the burst is still active. The pane undo moves its order entry but leaves the group open. The next write reuses the old group and a global undo can take back both the post-undo edit and the surviving part of the earlier restyle.
- evidence: read
- severity: medium
- size: line
- cause: observed undo and redo do not break the open group
- confidence: sure

## A bulk scene history move records only one of the entries it crosses
- where: packages/labkit/src/annotations/history.ts:68 (MarkHistory.observe)
- scenario: Use the scene returned by openScene to jump back over several edits in one history notification, then redo through the annotation store. The scene has several redo entries, but the store moves only one entry from its undo ordering. It can stop offering redo while the scene has entries left.
- evidence: read
- severity: low
- size: function
- cause: depth changes are interpreted as single steps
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
