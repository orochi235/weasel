# labkit.loupe.lens.api: saturation

Repeated blind reviews of the area `labkit.loupe.lens.api` (24 files, 2299 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.48, or 40 occasions have run.
Stopped: D1 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.07. `skulkr scour report labkit.loupe.lens.api` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.01 |    $0.01 |     0.1 |
|   2 | codex  |       19 |  18 |       19 |  18 |   1 |       57.3 |   38.3 |    81.0% | $0.42 |    $0.02 |     3.1 |
|   3 | codex  |       23 |  11 |       30 |  17 |  12 |       38.0 |    8.0 |    22.6% | $0.37 |    $0.03 |     2.8 |
|   4 | codex  |       20 |   4 |       34 |  15 |   9 |       43.4 |    9.4 |    16.7% | $0.41 |    $0.04 |     3.0 |
|   5 | codex  |       15 |   4 |       38 |  16 |  10 |       48.2 |   10.2 |    15.2% | $0.33 |    $0.04 |     2.6 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         6 |       38 |       48.7 |   10.7 |    16.0% |       – |
| claude      | Chao2     |        18 |        0 |        0.0 |    0.0 |     0.0% |       – |
| all sources | Chao2     |        24 |       38 |        5.0 |   12.3 |    19.0% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                           | where                                                                    | first | codex | severity |
|-----|--------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------|------:|------:|----------|
| D1  | Difference view can highlight unchanged detail as a content change when captures are misaligned. | packages/labkit/src/loupe/lens/difference.ts:88                          |     1 |     5 | medium   |
| D2  | Difference throws when two valid captures cover different-sized boxes                            | packages/labkit/src/loupe/lens/difference.ts:95 (paintDifference)        |     2 |     3 | medium   |
| D3  | Relative base URLs in copied frame documents resolve against the wrong document                  | packages/labkit/src/loupe/lens/frameCopy.ts:59 (copyFrameDocument)       |     2 |     4 | medium   |
| D4  | Hit testing a mirrored iframe targets the opposite side of the story                             | packages/labkit/src/loupe/lens/intoFrames.ts:45 (intoFrames)             |     2 |     4 | low      |
| D5  | Follow overrides persist after their lens API is destroyed                                       | packages/labkit/src/loupe/lens/lensApi.ts:204 (watch)                    |     2 |     4 | medium   |
| D6  | Releasing a quick lens commits another writer's pose                                             | packages/labkit/src/loupe/lens/lensScene.ts:224 (keepHeldOps)            |     2 |     2 | medium   |
| D7  | A deleted quick lens preempts the latched lens until F2 is released                              | packages/labkit/src/loupe/lens/lensActionDefs.ts:307 (lensLifeActions)   |     2 |     1 | low      |
| D8  | The split seam hit strip intercepts input outside the lens ellipse                               | packages/labkit/src/loupe/lens/lensHitBoxes.ts:97 (hitBoxesOf)           |     2 |     4 | medium   |
| D9  | Updating the sampler sources closes the active toolbar lens                                      | packages/labkit/src/loupe/lens/useLabSwitch.ts:43 (useLabSwitch)         |     2 |     3 | medium   |
| D10 | Page-mode wheel input over inline text never reaches the scroll container                        | packages/labkit/src/loupe/lens/scrollByWheel.ts:86 (scrollByWheel)       |     2 |     4 | low      |
| D11 | Frame copies misalign the elements used to mirror scroll and form state                          | packages/labkit/src/loupe/lens/frameCopy.ts:62 (copyFrameDocument)       |     2 |     3 | medium   |
| D12 | Reverse flex scrollers reject wheel input that should scroll into their negative range           | packages/labkit/src/loupe/lens/scrollByWheel.ts:39 (canMove)             |     2 |     1 | low      |
| D13 | A lens can miss a body resize before the first observer delivery                                 | packages/labkit/src/loupe/lens/useLensRemeasure.ts:49 (useLensRemeasure) |     2 |     3 | low      |
| D14 | An existing scene selection does not focus its lens when the overlay mounts                      | packages/labkit/src/loupe/lens/useFocusReports.ts:37 (useFocusReports)   |     2 |     2 | medium   |
| D15 | Zoom keys skip the rim's stops for an ordinary custom factor                                     | packages/labkit/src/loupe/lens/lensActionDefs.ts:152 (stepped)           |     2 |     4 | medium   |
| D16 | Follow loses its stationary pointer anchor when the host camera moves                            | packages/labkit/src/loupe/lens/lensApi.ts:265 (createLensApi)            |     2 |     2 | medium   |
| D17 | The frame scheduler drops unrelated callbacks once one throws                                    | packages/labkit/src/loupe/lens/useFrameSchedule.ts:10 (useFrameSchedule) |     2 |     2 | low      |
| D18 | Canceling the key gesture writes existing quick lens moves to history                            | packages/labkit/src/loupe/lens/lensActionDefs.ts:340 (lensLifeActions)   |     2 |     2 | medium   |
| D19 | Presses in a portal in another window fail to identify the pressed lens                          | packages/labkit/src/loupe/lens/useFocusReports.ts:8 (pressedLens)        |     2 |     3 | low      |
| D20 | Copying a quirks-mode frame changes its layout mode.                                             | packages/labkit/src/loupe/lens/frameCopy.ts:54 (copyFrameDocument)       |     3 |     1 | low      |
| D21 | A deleted focused lens blocks actions in the lens fixture.                                       | packages/labkit/src/loupe/lens/lensApi.fixture.ts:27 (lensApiFixture)    |     3 |     2 | low      |
| D22 | A matching override from another writer can prevent a Follow hold from being published.          | packages/labkit/src/loupe/lens/lensApi.ts:217 (createLensApi)            |     3 |     2 | medium   |
| D23 | Scene listeners remain registered after the lens API is dropped.                                 | packages/labkit/src/loupe/lens/lensApi.ts:205 (createLensApi)            |     3 |     1 | medium   |
| D24 | Narrow square lenses collapse every zoom stop to the same point.                                 | packages/labkit/src/loupe/lens/lensZoomTrack.ts:38 (LINE.shape)          |     3 |     1 | medium   |
| D25 | Diagonally overlapping stretched lenses can draw a leader.                                       | packages/labkit/src/loupe/lens/lensScene.ts:72 (leaderPath)              |     3 |     1 | low      |
| D26 | A Follow reticle shows the old patch size throughout a body resize preview.                      | packages/labkit/src/loupe/lens/reticleFollower.ts:27 (resized)           |     3 |     1 | medium   |
| D27 | The pixel grid misses alpha-only antialiasing.                                                   | packages/labkit/src/loupe/lens/pixelGrid.ts:60 (softEdgeMask)            |     3 |     1 | medium   |
| D28 | Overscroll containment is ignored when a nested container has no scroll range.                   | packages/labkit/src/loupe/lens/scrollByWheel.ts:60 (holdsChain)          |     3 |     2 | medium   |
| D29 | Pointer movement inside a story iframe leaves the lab's opening point stale.                     | packages/labkit/src/loupe/lens/useLabBody.ts:36 (useLabBody)             |     3 |     1 | medium   |
| D30 | Scrolling within an open shadow root fails to trigger lens remeasurement.                        | packages/labkit/src/loupe/lens/useLensRemeasure.ts:39 (useLensRemeasure) |     3 |     2 | medium   |
| D31 | Compare can appear enabled while the host has no menu handler                                    | packages/labkit/src/loupe/lens/lensApi.ts:281 (createLensApi)            |     4 |     2 | low      |
| D32 | Resize preview moves a Follow reticle back to its stored location                                | packages/labkit/src/loupe/lens/reticleFollower.ts:27 (resized)           |     4 |     1 | medium   |
| D33 | Shrinking a round lens collapses its rim zoom to one point                                       | packages/labkit/src/loupe/lens/lensZoomTrack.ts:47 (zoomTrackOf)         |     4 |     1 | medium   |
| D34 | A stopped pointermove leaves new lenses aimed at an earlier location                             | packages/labkit/src/loupe/lens/useLabBody.ts:36 (useLabBody)             |     4 |     1 | low      |
| D35 | A Live lens copy can load a second iframe or embed when that element is the copy root.           | packages/labkit/src/loupe/lens/frameCopy.ts:28 (stillLoads)              |     5 |     1 | low      |
| D36 | Wheel input over a rotated story iframe is mapped to incorrect coordinates inside the frame.     | packages/labkit/src/loupe/lens/intoFrames.ts:41 (intoFrames)             |     5 |     1 | low      |
| D37 | Pinning a lens can persist another writer's preview pose.                                        | packages/labkit/src/loupe/lens/lensActionDefs.ts:197 (pinOps)            |     5 |     1 | low      |
| D38 | The Live lens misses story iframes inside open shadow roots.                                     | packages/labkit/src/loupe/lens/frameCopy.ts:19 (framedRootAt)            |     5 |     1 | low      |
