# labkit.annotations.panels: saturation

Repeated blind reviews of the area `labkit.annotations.panels` (10 files, 964 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.48, or 40 occasions have run.
Stopped: D1 has been found 8 times, so it goes to a spot fix first. The next defect should cost about $0.25. `skulkr scour report labkit.annotations.panels` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.01 |    $0.01 |     0.1 |
|   2 | codex  |        8 |   7 |        8 |   7 |   1 |       13.3 |    5.3 |    60.5% | $0.23 |    $0.03 |     1.6 |
|   3 | codex  |       11 |   5 |       13 |   7 |   5 |       16.3 |    3.3 |    20.4% | $0.33 |    $0.04 |     2.2 |
|   4 | codex  |       11 |   4 |       17 |   8 |   4 |       23.0 |    6.0 |    18.8% | $0.35 |    $0.05 |     2.4 |
|   5 | codex  |        8 |   1 |       18 |   8 |   3 |       26.5 |    8.5 |    16.4% | $0.31 |    $0.07 |     1.9 |
|   6 | codex  |        6 |   1 |       19 |   9 |   2 |       35.9 |   16.9 |    17.2% | $0.46 |    $0.09 |     1.6 |
|   7 | codex  |        6 |   0 |       19 |   9 |   2 |       36.4 |   17.4 |    15.2% | $0.47 |    $0.11 |     1.7 |
|   8 | codex  |        8 |   2 |       21 |  10 |   3 |       35.6 |   14.6 |    14.4% | $0.50 |    $0.13 |     1.8 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         9 |       21 |       35.8 |   14.8 |    14.5% |       – |
| all sources | Chao2     |         9 |       21 |        8.0 |   14.8 |    14.5% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                     | where                                                                                                      | first | codex | severity |
|-----|--------------------------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | The idle annotation overlay remains in the tab order and keeps its annotation keymap.                                                      | packages/labkit/src/annotations/AnnotationOverlay.tsx and packages/labkit/src/annotations/Annotations.less |     1 |     8 | medium   |
| D2  | Annotation Options previews share one target element ref                                                                                   | packages/labkit/src/annotations/AnnotationOptions.stories.tsx:7 (instrument)                               |     2 |     7 | medium   |
| D3  | Palette undo bursts can merge edits across changes of trial selection                                                                      | packages/labkit/src/annotations/AnnotationOptions.tsx:80 (selectionBar)                                    |     2 |     1 | low      |
| D4  | Targets that wait for a DOM ref never get an initial overlay                                                                               | packages/labkit/src/annotations/AnnotationTargets.tsx:79 (AnnotationTargets)                               |     2 |     6 | medium   |
| D5  | Removing a target element can leave its annotation hit box behind                                                                          | packages/labkit/src/annotations/AnnotationOverlay.tsx:94 (AnnotationOverlay)                               |     2 |     5 | medium   |
| D6  | An earlier export can dismiss a newly opened export panel                                                                                  | packages/labkit/src/annotations/ExportMenu.tsx:100 (ExportMenu)                                            |     2 |     6 | low      |
| D7  | An unrecognized saved status displays as if it were unset                                                                                  | packages/labkit/src/annotations/MarkList.tsx:63 (MarkList)                                                 |     2 |     7 | medium   |
| D8  | The options palette can put controls outside a narrow lab                                                                                  | packages/labkit/src/annotations/AnnotationOptions.less:5 (.lk-annotation-options)                          |     2 |     2 | medium   |
| D9  | Removing the last annotation overlay can leave its marks on the shared buffer.                                                             | packages/labkit/src/annotations/AnnotationOverlay.tsx:88 (AnnotationOverlay)                               |     3 |     1 | medium   |
| D10 | Overlapping annotation canvases erase each other's marks.                                                                                  | packages/labkit/src/annotations/AnnotationOverlay.tsx:139 (AnnotationOverlay)                              |     3 |     1 | medium   |
| D11 | Scrolling inside a target's shadow root leaves its declared view stale.                                                                    | packages/labkit/src/annotations/AnnotationTargets.tsx:64 (useTargetChanges)                                |     3 |     1 | low      |
| D12 | Export cannot capture a target with an empty string ID.                                                                                    | packages/labkit/src/annotations/ExportMenu.tsx:66 (useCaptureRun)                                          |     3 |     4 | low      |
| D13 | Export can keep an outdated target list after a DOM-only resize.                                                                           | packages/labkit/src/annotations/ExportMenu.tsx:98 (ExportMenu)                                             |     3 |     2 | medium   |
| D14 | Registering the annotation point shape affects unrelated scenes.                                                                           | packages/labkit/src/annotations/AnnotationOverlay.tsx:75 (AnnotationOverlay)                               |     4 |     2 | medium   |
| D15 | Restyling selections across trials requires multiple undo operations.                                                                      | packages/labkit/src/annotations/AnnotationOptions.tsx:89 (selectionBar)                                    |     4 |     1 | medium   |
| D16 | An obsolete saved status cannot be cleared directly.                                                                                       | packages/labkit/src/annotations/MarkList.tsx:63 (MarkList)                                                 |     4 |     5 | medium   |
| D17 | Annotation hooks call the API's subscribe method without its receiver.                                                                     | packages/labkit/src/annotations/AnnotationsContext.ts:14 (useMarkVersion)                                  |     4 |     1 | low      |
| D18 | A mark's status can override the color set through the selection palette.                                                                  | packages/labkit/src/annotations/AnnotationOptions.tsx:78 (selectionBar)                                    |     5 |     1 | medium   |
| D19 | An export failure is reported against the export settings as they are now, not the settings that run used, after the user has changed them | packages/labkit/src/annotations/ExportMenu.tsx:73 (useCaptureRun)                                          |     6 |     1 | low      |
| D20 | A target whose element is attached by a commit that changes only the body is never observed for changes                                    | packages/labkit/src/annotations/AnnotationTargets.tsx:49 (useTargetChanges)                                |     8 |     1 | medium   |
| D21 | Grouped mark-list edits can undo out of order when a trial edit lands between them                                                         | packages/labkit/src/annotations/MarkList.tsx:54 (MarkList)                                                 |     8 |     1 | medium   |
