# labkit.annotations.part2: saturation

Repeated blind reviews of the area `labkit.annotations.part2` (29 files, 2405 lines) at the frozen commit
`389968c2f3`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D25 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.23. `skulkr scour report labkit.annotations.part2` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |       10 |  10 |       10 |  10 |   0 |          – |      – |        – | $0.40 |    $0.04 |     1.6 |
|   2 | codex  |       10 |   5 |       15 |  10 |   5 |       20.0 |    5.0 |    25.0% | $0.41 |    $0.05 |     2.3 |
|   3 | codex  |        9 |   1 |       16 |   7 |   5 |       19.3 |    3.3 |    14.1% | $0.42 |    $0.08 |     2.7 |
|   4 | codex  |        9 |   1 |       17 |   6 |   4 |       20.4 |    3.4 |    10.9% | $0.38 |    $0.09 |     1.5 |
|   5 | codex  |       10 |   3 |       20 |   7 |   5 |       23.9 |    3.9 |    10.7% | $0.38 |    $0.10 |     1.6 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |        10 |       39 |       57.2 |   18.2 |    19.3% |       – |
| all sources | Chao2     |        10 |       39 |        5.0 |   18.2 |    19.3% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                       | where                                                                                                  | first | codex | severity |
|-----|--------------------------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | An annotation overlay retains its last visible rectangle after its target element is removed, leaving a transparent input area over the replacement content. | packages/labkit/src/annotations/overlayTile.ts and packages/labkit/src/annotations/overlayPlacement.ts |     – |     0 | medium   |
| D2  | Switching between overlapping serialized selection keys bypasses exclusive selection                                                                         | packages/labkit/src/annotations/markScenes.ts:71 (createMarkScenes)                                    |     – |     0 | low      |
| D3  | Removing the last annotation overlay can leave its marks in the shared buffer                                                                                | packages/labkit/src/annotations/overlayCanvas.ts:49 (useOverlayCanvas)                                 |     – |     0 | medium   |
| D4  | Canvas tool shortcuts can create a different kind of mark from the drag                                                                                      | packages/labkit/src/annotations/markTools.ts:71 (insertFactories)                                      |     – |     0 | medium   |
| D5  | Updating grouped marks interprets target fractions as parent-local positions                                                                                 | packages/labkit/src/annotations/markWrites.ts:75 (update)                                              |     – |     0 | medium   |
| D6  | A single stored stroke vertex is replaced by the pose diagonal                                                                                               | packages/labkit/src/annotations/paint.ts:49 (vertices)                                                 |     – |     0 | low      |
| D7  | Stored shape rounding shifts vertices on long marks before display                                                                                           | packages/labkit/src/annotations/markShape.ts:13 (shapeFor)                                             |     – |     0 | low      |
| D8  | Clipboard denial can leave a second rejection from a failed capture unhandled                                                                                | packages/labkit/src/annotations/saveCapture.ts:41 (copyCapture)                                        |     – |     0 | low      |
| D9  | Legacy line and stroke vertices stay in place when dragged after deferred migration.                                                                         | packages/labkit/src/annotations/markShape.ts:39 (migrateLegacyPoints)                                  |     – |     0 | medium   |
| D10 | Untitled stale text marks look identical to current ones.                                                                                                    | packages/labkit/src/annotations/paint.ts:126 (markCommands)                                            |     – |     0 | medium   |
| D11 | A throwing scene batch can leave a notification pending.                                                                                                     | packages/labkit/src/annotations/markScenes.ts:62 (hold)                                                |     – |     0 | low      |
| D12 | Marks drift when the target's intrinsic resolution changes.                                                                                                  | packages/labkit/src/annotations/markWrites.ts:50 (createMarkWrites, add)                               |     – |     0 | medium   |
| D13 | Replacing a target element in a child-only commit can leave the overlay attached to the old element.                                                         | packages/labkit/src/annotations/overlayTile.ts:14 (useOverlayTile)                                     |     – |     0 | medium   |
| D14 | A no-op update with a different key splits an undo burst.                                                                                                    | packages/labkit/src/annotations/markWrites.ts:81 (createMarkWrites, update)                            |     – |     0 | low      |
| D15 | Updating a point mark with vertices can give it nonzero bounds.                                                                                              | packages/labkit/src/annotations/markWrites.ts:60 (createMarkWrites.update)                             |     – |     0 | low      |
| D16 | Updating a mark's fractional geometry resets its rotation.                                                                                                   | packages/labkit/src/annotations/markWrites.ts:75 (createMarkWrites.update)                             |     – |     0 | medium   |
| D17 | The annotation overlay lets users create groups that its painter cannot draw.                                                                                | packages/labkit/src/annotations/markTools.ts:51 (useMarkTools)                                         |     – |     0 | medium   |
| D18 | Vector captures omit rotations applied through the annotation overlay.                                                                                       | packages/labkit/src/annotations/markTools.ts:50 (useMarkTools)                                         |     – |     0 | medium   |
| D19 | Pasting an ordinary Weasel shape into an annotation scene can break the scene.                                                                               | packages/labkit/src/annotations/markTools.ts:51 (useMarkTools)                                         |     – |     0 | medium   |
| D20 | Horizontal wheel handoff cannot scroll an RTL container left because it assumes non-negative scrollLeft                                                      | packages/labkit/src/annotations/wheelScroll.ts:18                                                      |     – |     0 | medium   |
| D21 | Mark reads round the bounding box before reconstructing vertices, so the vertices read back are shifted                                                      | packages/labkit/src/annotations/markReads.ts:55 (project)                                              |     1 |     4 | low      |
| D22 | A nested scroller consumes both wheel axes when it can only scroll one                                                                                       | packages/labkit/src/annotations/wheelScroll.ts:52 (scrollUnder)                                        |     1 |     4 | medium   |
| D23 | Text marks cannot enter the canvas text editor                                                                                                               | packages/labkit/src/annotations/markTools.ts:92 (insertFactories)                                      |     1 |     2 | medium   |
| D24 | Plain-text paste with the text tool creates an empty label                                                                                                   | packages/labkit/src/annotations/markTools.ts:92 (insertFactories)                                      |     1 |     4 | medium   |
| D25 | Newly mounted shadow scrollers never trigger a target refresh                                                                                                | packages/labkit/src/annotations/targetChanges.ts:87 (useTargetChanges)                                 |     1 |     5 | medium   |
| D26 | Wheel handoff skips scroll containers inside open shadow roots                                                                                               | packages/labkit/src/annotations/wheelScroll.ts:40 (scrollUnder)                                        |     1 |     5 | medium   |
| D27 | An explicit undefined and an omitted position value disagree about staleness                                                                                 | packages/labkit/src/annotations/staleness.ts:39 (isMarkStale)                                          |     1 |     3 | medium   |
| D28 | Hit tests and marquees use rounded geometry instead of the mark's exact geometry                                                                             | packages/labkit/src/annotations/store.ts:153 (createMarkStore.hitTest, createMarkStore.within)         |     1 |     1 | low      |
| D29 | Add accepts style fields that the chosen mark kind cannot draw                                                                                               | packages/labkit/src/annotations/types.ts:86 (AnnotationInit)                                           |     1 |     3 | low      |
| D30 | A wheel can move an ancestor before a nested scroller reaches its end                                                                                        | packages/labkit/src/annotations/wheelScroll.ts:21 (scrolls)                                            |     1 |     2 | low      |
| D31 | Removing a nested target can disable its remaining ancestor's scroll tracking                                                                                | packages/labkit/src/annotations/targetChanges.ts:82 (useTargetChanges)                                 |     2 |     2 | medium   |
| D32 | Wheel handoff refuses negative scroll offsets in reverse-flow columns                                                                                        | packages/labkit/src/annotations/wheelScroll.ts:19 (scrolls)                                            |     2 |     1 | medium   |
| D33 | Capture uses the new base dimensions but leaves marks in the old dimensions                                                                                  | packages/labkit/src/annotations/markPictures.ts:64 (capture)                                           |     2 |     2 | medium   |
| D34 | A capture can combine a base from before a resize with mark poses from after it                                                                              | packages/labkit/src/annotations/markPictures.ts:65 (capture)                                           |     2 |     1 | medium   |
| D35 | A target that disappears on its own stops being watched for reattachment                                                                                     | packages/labkit/src/annotations/targetChanges.ts:115 (useAttachWatch)                                  |     2 |     3 | medium   |
| D36 | Wheel handoff scrolls ancestors through an overscroll containment boundary                                                                                   | packages/labkit/src/annotations/wheelScroll.ts:47 (scrollUnder)                                        |     3 |     1 | medium   |
| D37 | Foreign scene shapes can enter the mark clipboard path because isMark accepts them                                                                           | packages/labkit/src/annotations/pasteMarks.ts:21 (isMark)                                              |     4 |     2 | medium   |
| D38 | Position snapshots change when the instrument mutates an object in place                                                                                     | packages/labkit/src/annotations/staleness.ts:19 (seenPosition)                                         |     5 |     1 | medium   |
| D39 | Geometry fallback can scroll the wrong overlapping child                                                                                                     | packages/labkit/src/annotations/wheelScroll.ts:26 (deepestAt)                                          |     5 |     1 | low      |
| D40 | A restored mark on an undeclared target cannot be moved despite having a saved content box                                                                   | packages/labkit/src/annotations/store.ts:130 (fitted)                                                  |     5 |     1 | medium   |
