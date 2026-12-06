# ui.components.Timeline.state: saturation

Repeated blind reviews of the area `ui.components.Timeline.state` (7 files, 698 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.48, or 40 occasions have run.
Stopped: D1 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.15. `skulkr scour report ui.components.Timeline.state` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.01 |    $0.01 |     0.1 |
|   2 | codex  |       11 |  11 |       12 |  12 |   0 |       45.0 |   33.0 |    84.6% | $0.27 |    $0.02 |     2.1 |
|   3 | codex  |       14 |   6 |       18 |  10 |   8 |       22.2 |    4.2 |    21.4% | $0.23 |    $0.03 |     2.1 |
|   4 | codex  |       12 |   4 |       22 |  11 |   5 |       31.1 |    9.1 |    21.6% | $0.25 |    $0.03 |     1.8 |
|   5 | codex  |       11 |   3 |       25 |  12 |   5 |       36.5 |   11.5 |    19.9% | $0.31 |    $0.04 |     2.5 |
|   6 | codex  |       10 |   0 |       25 |   8 |   7 |       28.8 |    3.8 |     9.7% | $0.20 |    $0.05 |     1.6 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| claude      | Chao2     |        38 |        2 |        3.0 |    1.0 |    94.9% |       – |
| codex       | Chao2     |         6 |       25 |       28.8 |    3.8 |     9.7% |       – |
| all sources | Chao2     |        44 |       25 |        6.0 |    4.5 |    12.2% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                         | where                                                                             | first | codex | severity |
|-----|------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------------------|------:|------:|----------|
| D1  | When the track list shifts during a drag, the drag's result is grafted onto a different track  | packages/ui/src/components/Timeline/keys.ts:58 (graftTrack)                       |     2 |     5 | high     |
| D2  | Unmounting a Timeline while a lane press is held leaves three capture listeners on window      | packages/ui/src/components/Timeline/timelineState.ts:139 (useKeyEditsHeldByPress) |     2 |     4 | medium   |
| D3  | Releasing a pointer in another window can leave keyboard keyframe edits suppressed.            | packages/ui/src/components/Timeline/timelineState.ts:143                          |     1 |     4 | medium   |
| D4  | Removing an earlier same-named timeline transfers its expansion state to a sibling.            | packages/ui/src/components/Timeline/lanes.ts:45 (buildLanes)                      |     2 |     4 | medium   |
| D5  | Undoing a Timeline edit can leave the wrong key selected.                                      | packages/ui/src/components/Timeline/timelineState.ts:60 (useKeyAndSegment)        |     2 |     1 | medium   |
| D6  | Retimed nested keys are drawn at the wrong parent time.                                        | packages/ui/src/components/Timeline/lanes.ts:61 (buildLanes)                      |     2 |     4 | medium   |
| D7  | A controlled key and a segment can remain selected simultaneously.                             | packages/ui/src/components/Timeline/timelineState.ts:89 (useKeyAndSegment)        |     2 |     4 | medium   |
| D8  | Dragging a key vertically from an off-center grab can change its time.                         | packages/ui/src/components/Timeline/useKeyDrag.ts:89 (useKeyDrag)                 |     2 |     5 | medium   |
| D9  | An active drag can overwrite a value committed by the inspector during the drag.               | packages/ui/src/components/Timeline/TimelineInspector.tsx:53 (TimelineInspector)  |     2 |     2 | medium   |
| D10 | At zero duration, the ruler and lane place time zero at different positions.                   | packages/ui/src/components/Timeline/timeScale.ts:22 (toPercent)                   |     2 |     1 | low      |
| D11 | Reordering equal-time keys can make the selected index point to a different key.               | packages/ui/src/components/Timeline/timelineState.ts:126 (trackReading)           |     2 |     3 | medium   |
| D12 | Lane playback bounds omit nested tracks’ out points.                                           | packages/ui/src/components/Timeline/lanes.ts:62 (buildLanes)                      |     2 |     3 | medium   |
| D13 | Pen eraser drags bypass the keyboard edit guard.                                               | packages/ui/src/components/Timeline/timelineState.ts:141 (useKeyEditsHeldByPress) |     3 |     1 | low      |
| D14 | Previewing a move at the original timestamp reorders coincident keys or events.                | packages/ui/src/components/Timeline/keys.ts:84 (moveKey)                          |     3 |     1 | low      |
| D15 | Folding away a dragged lane leaves its drag preview applied.                                   | packages/ui/src/components/Timeline/useKeyDrag.ts:116 (useKeyDrag)                |     3 |     3 | medium   |
| D16 | Escape cancels a commit-only drag without notifying the caller.                                | packages/ui/src/components/Timeline/useKeyDrag.ts:116 (useKeyDrag)                |     3 |     1 | medium   |
| D17 | Changing a value and its easing in a single inspector edit saves only the last write.          | packages/ui/src/components/Timeline/TimelineInspector.tsx:53 (TimelineInspector)  |     3 |     2 | medium   |
| D18 | A nearby snap stop can prevent a leftward drag from reaching the start of a nested track.      | packages/ui/src/components/Timeline/useKeyDrag.ts:71 (useKeyDrag)                 |     3 |     1 | low      |
| D19 | Replacing a track with one that shares its labels and times retains the old track's selection. | packages/ui/src/components/Timeline/timelineState.ts:126 (trackReading)           |     4 |     2 | medium   |
| D20 | Collapsing a lane during a drag can commit the dragged key at the start of the time window.    | packages/ui/src/components/Timeline/useKeyDrag.ts:57 (useKeyDrag)                 |     4 |     1 | medium   |
| D21 | A delayed key editor commit can overwrite a newer track list.                                  | packages/ui/src/components/Timeline/TimelineInspector.tsx:53 (TimelineInspector)  |     4 |     2 | medium   |
| D22 | An unbounded animation produces an unusable default time window.                               | packages/ui/src/components/Timeline/timelineState.ts:26 (useTimeWindow)           |     4 |     2 | medium   |
| D23 | A stale controlled selection reappears without a new selection prop.                           | packages/ui/src/components/Timeline/timelineState.ts:66 (useKeyAndSegment)        |     5 |     1 | medium   |
| D24 | Declining a key move can leave a different key selected.                                       | packages/ui/src/components/Timeline/timelineState.ts:85 (useKeyAndSegment)        |     5 |     2 | medium   |
| D25 | Releasing a lane press inside an iframe can leave keyboard editing locked.                     | packages/ui/src/components/Timeline/timelineState.ts:150 (useKeyEditsHeldByPress) |     5 |     2 | medium   |
