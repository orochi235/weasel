# ui.components.Along.textRuns: saturation

Repeated blind reviews of the area `ui.components.Along.textRuns` (16 files, 1361 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.48, or 40 occasions have run.
Stopped: the next occasion's chance of a new finding is under 20% (17.4%). The next defect should cost about $0.06. `skulkr scour report ui.components.Along.textRuns` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.01 |    $0.01 |     0.2 |
|   2 | codex  |       21 |  21 |       22 |  22 |   0 |      137.5 |  115.5 |    91.3% | $0.32 |    $0.02 |     2.8 |
|   3 | codex  |       20 |   4 |       26 |  12 |  14 |       29.4 |    3.4 |    13.8% | $0.27 |    $0.02 |     2.3 |
|   4 | codex  |       17 |   3 |       29 |  11 |   8 |       34.7 |    5.7 |    13.0% | $0.28 |    $0.03 |     2.2 |
|   5 | codex  |       17 |   3 |       32 |  14 |   3 |       58.1 |   26.1 |    17.1% | $0.32 |    $0.04 |     2.5 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         6 |       32 |       59.2 |   27.2 |    17.4% |       – |
| all sources | Chao2     |         6 |       32 |        5.0 |   27.2 |    17.4% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                          | where                                                                              | first | codex | severity |
|-----|---------------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Along-track item measurements lose fractional widths, which can shift control placement and change whether scrolling is needed. | packages/ui/src/components/Along/useItemLengths.ts:41                              |     1 |     1 | low      |
| D2  | Pointer moves from different targets or pointers are merged in the trace.                                                       | packages/ui/src/components/Along/lab/useEventLog.ts:73 (useEventLog)               |     2 |     4 | low      |
| D3  | The event log leaves pending claim checks after teardown.                                                                       | packages/ui/src/components/Along/lab/useEventLog.ts:82 (useEventLog)               |     2 |     2 | low      |
| D4  | The lab lists controls that Tab skips.                                                                                          | packages/ui/src/components/Along/lab/useEventLog.ts:102 (tabOrder)                 |     2 |     4 | low      |
| D5  | Fractional station counts leave the final station short of the endpoint.                                                        | packages/ui/src/components/Along/lab/trackGeometry.ts:103 (measureTrack)           |     2 |     3 | low      |
| D6  | Nested curved rows draw their labels twice.                                                                                     | packages/ui/src/components/Along/runText.ts:72 (bendText)                          |     2 |     4 | medium   |
| D7  | A wrapped label is redrawn as one line.                                                                                         | packages/ui/src/components/Along/runText.ts:75 (bendText)                          |     2 |     4 | medium   |
| D8  | Curved text keeps stale geometry after child-only style changes.                                                                | packages/ui/src/components/Along/runText.ts:49 (useRunText)                        |     2 |     4 | medium   |
| D9  | Curved text can point backward on a tightly curved track.                                                                       | packages/ui/src/components/Along/runText.ts:182 (lay)                              |     2 |     1 | low      |
| D10 | A replaced slot stops reporting height-only resizes.                                                                            | packages/ui/src/components/Along/runSlots.ts:139 (useRunSlotHost)                  |     2 |     1 | medium   |
| D11 | Padding and border changes can leave measured item widths stale.                                                                | packages/ui/src/components/Along/useItemLengths.ts:27 (rewatch)                    |     2 |     4 | medium   |
| D12 | An ancestor direction change leaves a memoized curved row in its old order.                                                     | packages/ui/src/components/Along/useRowRun.ts:10 (useInlineDirection)              |     2 |     4 | medium   |
| D13 | A partially overhanging slot can report the wrong inside edge.                                                                  | packages/ui/src/components/Along/runBend.ts:19 (insideOf)                          |     2 |     4 | medium   |
| D14 | Cancelling a row drag leaves explicit pointer capture held.                                                                     | packages/ui/src/components/Along/useRunScroll.ts:139 (useRunScroll)                |     2 |     4 | medium   |
| D15 | Horizontal trackpad scrolling loses its direction when there is vertical drift.                                                 | packages/ui/src/components/Along/useRunScroll.ts:107 (useRunScroll)                |     2 |     2 | medium   |
| D16 | Pinch-to-zoom over an overflowing row can scroll the row and block browser zoom.                                                | packages/ui/src/components/Along/useRunScroll.ts:103 (useRunScroll)                |     2 |     2 | medium   |
| D17 | A nested overflowing row can scroll both rows with one wheel event.                                                             | packages/ui/src/components/Along/useRunScroll.ts:103 (useRunScroll)                |     2 |     3 | medium   |
| D18 | A nested scrolling row opens competing pointer sessions.                                                                        | packages/ui/src/components/Along/useRunScroll.ts:124 (useRunScroll)                |     2 |     3 | medium   |
| D19 | An active drag jumps if the run reverses underneath it.                                                                         | packages/ui/src/components/Along/useRunScroll.ts:134 (useRunScroll)                |     2 |     1 | medium   |
| D20 | The pointer band covers portions omitted from a sliced run.                                                                     | packages/ui/src/components/Along/useRunRow.tsx:106 (RunBand)                       |     2 |     1 | low      |
| D21 | A zero-length row can consume scrolling without moving any item.                                                                | packages/ui/src/components/Along/useRunRow.tsx:67 (useRunRow)                      |     2 |     3 | medium   |
| D22 | Percentage gaps are interpreted as pixel counts.                                                                                | packages/ui/src/components/Along/useItemLengths.ts:97 (useRunGap)                  |     2 |     3 | low      |
| D23 | The event log stays attached to the old element when its root is replaced.                                                      | packages/ui/src/components/Along/lab/useEventLog.ts:90 (useEventLog)               |     3 |     1 | low      |
| D24 | Dragging across an open arc's gap can jump by the entire track length.                                                          | packages/ui/src/components/Along/useRunScroll.ts:191 (positionAt)                  |     3 |     3 | medium   |
| D25 | Disabled Along tabs fail to fade as they scroll off the run.                                                                    | packages/ui/src/components/Along/runRow.module.css:16 (item)                       |     3 |     1 | medium   |
| D26 | Replacing a Bar's root can disable wheel scrolling.                                                                             | packages/ui/src/components/Along/useRunScroll.ts:118 (useRunScroll)                |     3 |     1 | medium   |
| D27 | The whole-circle preset stacks two editing handles at the same point.                                                           | packages/ui/src/components/Along/lab/trackGeometry.ts:57 (handlesFor)              |     4 |     1 | low      |
| D28 | Nested controls in invisible overflow items can still receive pointer input.                                                    | packages/ui/src/components/Along/runRow.module.css:20 (.item[data-clipped='past']) |     4 |     1 | medium   |
| D29 | Dragging along a closed SVG path loses continuity after enough laps.                                                            | packages/ui/src/components/Along/useRunScroll.ts:188 (positionAt)                  |     4 |     1 | low      |
| D30 | A zero-length run initially hides every positive-width item.                                                                    | packages/ui/src/components/Along/useRunRow.tsx:67 (useRunRow)                      |     5 |     1 | low      |
| D31 | Focus following a pending jump uses two different scroll offsets in its calculation.                                            | packages/ui/src/components/Along/useRunScroll.ts:162 (useRunScroll)                |     5 |     1 | low      |
| D32 | The rule that hides a bent label can also hide its generated text.                                                              | packages/ui/src/components/Along/runText.module.css:3 (data-run-text-hides rule)   |     5 |     1 | low      |
