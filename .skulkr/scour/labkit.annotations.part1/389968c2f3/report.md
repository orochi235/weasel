# labkit.annotations.part1: saturation

Repeated blind reviews of the area `labkit.annotations.part1` (29 files, 2743 lines) at the frozen commit
`389968c2f3`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.33. `skulkr scour report labkit.annotations.part1` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        9 |   9 |        9 |   9 |   0 |          – |      – |        – | $0.39 |    $0.04 |     1.4 |
|   2 | codex  |        8 |   2 |       11 |   5 |   6 |       12.0 |    1.0 |     8.7% | $0.42 |    $0.07 |     1.6 |
|   3 | codex  |        8 |   1 |       12 |   4 |   3 |       13.8 |    1.8 |     9.1% | $0.40 |    $0.10 |     1.5 |
|   4 | codex  |        7 |   0 |       12 |   2 |   4 |       12.4 |    0.4 |     2.7% | $0.39 |    $0.13 |     1.4 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |        12 |       33 |       42.4 |    9.4 |    11.3% |       – |
| all sources | Chao2     |        12 |       33 |        4.0 |    9.4 |    11.3% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                     | where                                                                                                      | first | codex | severity |
|-----|--------------------------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | The idle annotation overlay remains in the tab order and keeps its annotation keymap.                                                      | packages/labkit/src/annotations/AnnotationOverlay.tsx and packages/labkit/src/annotations/Annotations.less |     – |     0 | medium   |
| D2  | Annotation Options previews share one target element ref                                                                                   | packages/labkit/src/annotations/AnnotationOptions.stories.tsx:7 (instrument)                               |     – |     0 | medium   |
| D3  | Palette undo bursts can merge edits across changes of trial selection                                                                      | packages/labkit/src/annotations/AnnotationOptions.tsx:80 (selectionBar)                                    |     – |     0 | low      |
| D4  | Targets that wait for a DOM ref never get an initial overlay                                                                               | packages/labkit/src/annotations/AnnotationTargets.tsx:79 (AnnotationTargets)                               |     – |     0 | medium   |
| D5  | Removing a target element can leave its annotation hit box behind                                                                          | packages/labkit/src/annotations/AnnotationOverlay.tsx:94 (AnnotationOverlay)                               |     – |     0 | medium   |
| D6  | An earlier export can dismiss a newly opened export panel                                                                                  | packages/labkit/src/annotations/ExportMenu.tsx:100 (ExportMenu)                                            |     – |     0 | low      |
| D7  | An unrecognized saved status displays as if it were unset                                                                                  | packages/labkit/src/annotations/MarkList.tsx:63 (MarkList)                                                 |     – |     0 | medium   |
| D8  | The options palette can put controls outside a narrow lab                                                                                  | packages/labkit/src/annotations/AnnotationOptions.less:5 (.lk-annotation-options)                          |     – |     0 | medium   |
| D9  | Removing the last annotation overlay can leave its marks on the shared buffer.                                                             | packages/labkit/src/annotations/AnnotationOverlay.tsx:88 (AnnotationOverlay)                               |     – |     0 | medium   |
| D10 | Overlapping annotation canvases erase each other's marks.                                                                                  | packages/labkit/src/annotations/AnnotationOverlay.tsx:139 (AnnotationOverlay)                              |     – |     0 | medium   |
| D11 | Scrolling inside a target's shadow root leaves its declared view stale.                                                                    | packages/labkit/src/annotations/AnnotationTargets.tsx:64 (useTargetChanges)                                |     – |     0 | low      |
| D12 | Export cannot capture a target with an empty string ID.                                                                                    | packages/labkit/src/annotations/ExportMenu.tsx:66 (useCaptureRun)                                          |     – |     0 | low      |
| D13 | Export can keep an outdated target list after a DOM-only resize.                                                                           | packages/labkit/src/annotations/ExportMenu.tsx:98 (ExportMenu)                                             |     – |     0 | medium   |
| D14 | Registering the annotation point shape affects unrelated scenes.                                                                           | packages/labkit/src/annotations/AnnotationOverlay.tsx:75 (AnnotationOverlay)                               |     – |     0 | medium   |
| D15 | Restyling selections across trials requires multiple undo operations.                                                                      | packages/labkit/src/annotations/AnnotationOptions.tsx:89 (selectionBar)                                    |     – |     0 | medium   |
| D16 | An obsolete saved status cannot be cleared directly.                                                                                       | packages/labkit/src/annotations/MarkList.tsx:63 (MarkList)                                                 |     – |     0 | medium   |
| D17 | Annotation hooks call the API's subscribe method without its receiver.                                                                     | packages/labkit/src/annotations/AnnotationsContext.ts:14 (useMarkVersion)                                  |     – |     0 | low      |
| D18 | A mark's status can override the color set through the selection palette.                                                                  | packages/labkit/src/annotations/AnnotationOptions.tsx:78 (selectionBar)                                    |     – |     0 | medium   |
| D19 | An export failure is reported against the export settings as they are now, not the settings that run used, after the user has changed them | packages/labkit/src/annotations/ExportMenu.tsx:73 (useCaptureRun)                                          |     – |     0 | low      |
| D20 | A target whose element is attached by a commit that changes only the body is never observed for changes                                    | packages/labkit/src/annotations/AnnotationTargets.tsx:49 (useTargetChanges)                                |     – |     0 | medium   |
| D21 | Grouped mark-list edits can undo out of order when a trial edit lands between them                                                         | packages/labkit/src/annotations/MarkList.tsx:54 (MarkList)                                                 |     – |     0 | medium   |
| D22 | A partial freehand trace can pass a whole-curve exercise.                                                                                  | packages/labkit/src/annotations/calibration/score.ts (curveError and failure)                              |     – |     0 | medium   |
| D23 | Copy feedback from the previous report persists after the report changes.                                                                  | packages/labkit/src/annotations/calibration/CalibrationResults.tsx:67 (CalibrationResults)                 |     – |     0 | low      |
| D24 | A failed attempt can hide a passing retry.                                                                                                 | packages/labkit/src/annotations/calibration/score.ts:204 (scoreExercise)                                   |     – |     0 | medium   |
| D25 | Quantization can cause a rectangle at the two-pixel limit to fail.                                                                         | packages/labkit/src/annotations/calibration/score.ts:36 (markBox)                                          |     – |     0 | low      |
| D26 | Equivalent representations of blue can fail the color exercise.                                                                            | packages/labkit/src/annotations/calibration/score.ts:179 (styleChecks)                                     |     – |     0 | low      |
| D27 | Looking up a target after teardown retains a dead trial ID.                                                                                | packages/labkit/src/annotations/calibration/trialPictures.ts:10 (trialPictures.pictureFor)                 |     – |     0 | low      |
| D28 | Exported exercise labels lose the picture’s font.                                                                                          | packages/labkit/src/annotations/calibration/calibrationInstrument.tsx:53 (wholePicture)                    |     – |     0 | low      |
| D29 | A boundary stroke is assigned to two exercises                                                                                             | packages/labkit/src/annotations/calibration/score.ts:149 (inArea)                                          |     – |     0 | low      |
| D30 | A visible line can score as missing when it has no stored points                                                                           | packages/labkit/src/annotations/calibration/score.ts:108 (endsOf)                                          |     – |     0 | low      |
| D31 | The copied report omits the scrolled pane's visible bounds                                                                                 | packages/labkit/src/annotations/calibration/CalibrationResults.tsx:24 (calibrationReport)                  |     – |     0 | medium   |
| D32 | An abandoned trial render leaves its picture ref cached                                                                                    | packages/labkit/src/annotations/calibration/trialPictures.ts:8 (trialPictures)                             |     – |     0 | low      |
| D33 | At 3× zoom, some guides cannot be shown in full in the scrolled pane.                                                                      | packages/labkit/src/annotations/calibration/calibrationInstrument.tsx:70 (Stage)                           |     – |     0 | medium   |
| D34 | Two views of the same stored trial share a single picture ref.                                                                             | packages/labkit/src/annotations/calibration/trialPictures.ts:8 (pictureFor)                                |     – |     0 | low      |
| D35 | Equal offsets from the text dot get different pass results.                                                                                | packages/labkit/src/annotations/calibration/score.ts:160 (failure)                                         |     – |     0 | low      |
| D36 | SVG export reports success with NaN/Infinity dimensions for non-finite capture scales                                                      | packages/labkit/src/annotations/capture.ts:232                                                             |     – |     0 | low      |
| D37 | Export errors survive a change of annotation store                                                                                         | packages/labkit/src/annotations/ExportMenu.tsx:86 (useCaptureRun)                                          |     1 |     3 | medium   |
| D38 | Freehand scoring can pass a stroke with an off-guide chord                                                                                 | packages/labkit/src/annotations/calibration/score.ts:131 (geometry)                                        |     1 |     3 | medium   |
| D39 | An earlier copy can erase feedback for the current calibration run                                                                         | packages/labkit/src/annotations/calibration/CalibrationResults.tsx:102 (CalibrationResults)                |     1 |     4 | low      |
| D40 | PNG and SVG stretch the same raster base differently                                                                                       | packages/labkit/src/annotations/capture.ts:70 (embedRasterBase)                                            |     1 |     1 | medium   |
| D41 | A slow export can mix an earlier base with later marks                                                                                     | packages/labkit/src/annotations/capture.ts:238 (captureTarget)                                             |     1 |     4 | medium   |
| D42 | A base that supplies new content dimensions leaves marks in the old dimensions                                                             | packages/labkit/src/annotations/capture.ts:239 (captureTarget)                                             |     1 |     4 | medium   |
| D43 | A direct scene undo leaves the undone coalescing group open                                                                                | packages/labkit/src/annotations/history.ts:81 (MarkHistory.observe)                                        |     1 |     2 | medium   |
| D44 | A mark in an unnamed target cannot be resolved from its own ID                                                                             | packages/labkit/src/annotations/markId.ts:8 (splitMarkId)                                                  |     1 |     2 | medium   |
| D45 | Re-registering a store can retain a released vocabulary                                                                                    | packages/labkit/src/annotations/labMarkStores.ts:59 (createLabMarkStores)                                  |     1 |     4 | low      |
| D46 | A successful export closes the panel after the user has changed its settings                                                               | packages/labkit/src/annotations/ExportMenu.tsx:121 (ExportMenu)                                            |     2 |     2 | low      |
| D47 | Mark history misses a new edit when the scene is at its history limit                                                                      | packages/labkit/src/annotations/history.ts:68 (MarkHistory.observe)                                        |     2 |     2 | medium   |
| D48 | A bulk scene history move records only one of the entries it crosses                                                                       | packages/labkit/src/annotations/history.ts:68 (MarkHistory.observe)                                        |     3 |     1 | low      |
