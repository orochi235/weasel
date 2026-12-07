# ui.components.Segmented: saturation

Repeated blind reviews of the area `ui.components.Segmented` (13 files, 1741 lines) at the frozen commit
`ed4dd0ac16`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.48, or 40 occasions have run.
Stopped: the next occasion's chance of a new finding is under 20% (15.0%). The next defect should cost about $0.12. `skulkr scour report ui.components.Segmented` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.01 |    $0.01 |     0.2 |
|   2 | codex  |       14 |  13 |       14 |  13 |   1 |       33.5 |   19.5 |    75.1% | $0.36 |    $0.03 |     2.2 |
|   3 | codex  |       11 |   3 |       17 |   8 |   8 |       19.7 |    2.7 |    14.8% | $0.31 |    $0.04 |     2.2 |
|   4 | codex  |       13 |   2 |       19 |   5 |   6 |       20.6 |    1.6 |     6.8% | $0.34 |    $0.05 |     2.8 |
|   5 | codex  |       12 |   4 |       23 |   9 |   2 |       39.2 |   16.2 |    15.0% | $0.36 |    $0.06 |     2.4 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       23 |       39.2 |   16.2 |    15.0% |       – |
| all sources | Chao2     |         5 |       23 |        5.0 |   16.2 |    15.0% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                              | where                                                                                                      | first | codex | severity |
|-----|-----------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Escape can revert the wrong segment and leave the original sweep change applied.                    | packages/ui/src/components/Segmented/segmentSweep.tsx:93                                                   |     1 |     3 | medium   |
| D2  | Numeric and string values can collide as segment keys                                               | packages/ui/src/components/Segmented/SegmentedBar.tsx:225 (SegmentedBar)                                   |     2 |     4 | medium   |
| D3  | A changing item list can make Alt-sweep toggle the wrong value or throw                             | packages/ui/src/components/Segmented/segmentSweep.tsx:109 (Dispatch)                                       |     2 |     3 | medium   |
| D4  | An outer bar's variant also styles segments inside its slot                                         | packages/ui/src/components/Segmented/segmentedControl.module.css:227 (minimal segment rules)               |     2 |     4 | medium   |
| D5  | Adding a slot changes icon-only segment padding throughout the row                                  | packages/ui/src/components/Segmented/segmentedControl.module.css:72 (icon segment padding)                 |     2 |     3 | low      |
| D6  | Disabling a slotted bar leaves its segment cells looking enabled                                    | packages/ui/src/components/Segmented/SegmentedBar.tsx:245 (SegmentedBar)                                   |     2 |     3 | medium   |
| D7  | Forced colors hide selection in minimal bars                                                        | packages/ui/src/components/Segmented/segmentedControl.module.css:454 (forced-colors selected rule)         |     2 |     4 | medium   |
| D8  | The arc lab brings back a mixed state after the user resolves it                                    | packages/ui/src/components/Segmented/lab/SegmentsArcView.tsx:48 (SegmentsArcView)                          |     2 |     4 | low      |
| D9  | Unmounting an active sweep can leave its document listeners behind                                  | packages/ui/src/components/Segmented/segmentSweep.tsx:52 (useSweepGuard)                                   |     2 |     3 | medium   |
| D10 | Sweep cancellation listens in the wrong window for a portaled bar                                   | packages/ui/src/components/Segmented/segmentSweep.tsx:129 (Dispatch)                                       |     2 |     2 | low      |
| D11 | A second pointer can disarm the click guard after Escape                                            | packages/ui/src/components/Segmented/segmentSweep.tsx:63 (useSweepGuard)                                   |     2 |     1 | low      |
| D12 | Touch sweeps on a short curved bar can turn into page scrolling                                     | packages/ui/src/components/Segmented/segmentsAlong.module.css:3 (curved root)                              |     2 |     3 | medium   |
| D13 | An overflowing curved bar starts scrolling from drags inside its slot                               | packages/ui/src/components/Segmented/segmentsAlong.tsx:60 (SegmentsAlong)                                  |     2 |     1 | medium   |
| D14 | A horizontal minimal bar ignores the height prop                                                    | packages/ui/src/components/Segmented/segmentedControl.module.css:216 (minimal root)                        |     2 |     4 | medium   |
| D15 | Flat selection styles hide the selected segment indicator in forced colors.                         | packages/ui/src/components/Segmented/segmentedControl.module.css:454 (forced-colors selected segment rule) |     3 |     3 | medium   |
| D16 | An Alt-sweep can change a segment that becomes disabled during the drag.                            | packages/ui/src/components/Segmented/segmentSweep.tsx:111 (Dispatch)                                       |     3 |     2 | medium   |
| D17 | A vertical momentary bar is announced as a horizontal toolbar.                                      | packages/ui/src/components/Segmented/segmentedRow.tsx:115 (SegmentedRow)                                   |     3 |     1 | low      |
| D18 | A non-sweeping bar blocks touch scrolling.                                                          | packages/ui/src/components/Segmented/segmentedControl.module.css:32 (.root)                                |     4 |     1 | medium   |
| D19 | Disabled curved segments remain visible past a scrolled end.                                        | packages/ui/src/components/Segmented/segmentedControl.module.css:107 (.segment disabled styling)           |     4 |     1 | low      |
| D20 | A mixed radio is announced as unchecked.                                                            | packages/ui/src/components/Segmented/SegmentedBar.tsx:163 (behaviorOf)                                     |     5 |     1 | medium   |
| D21 | Pointer cancellation can leave the bar blocking clicks until unrelated input arrives.               | packages/ui/src/components/Segmented/segmentSweep.tsx:60 (useSweepGuard)                                   |     5 |     1 | low      |
| D22 | Dragging a segment on an overflowing arc can scroll the bar and sweep segments in the same gesture. | packages/ui/src/components/Segmented/segmentsAlong.tsx:43 (SegmentsAlong)                                  |     5 |     1 | medium   |
| D23 | An explicit outer bar height overrides the smaller slot bar's default height.                       | packages/ui/src/components/Segmented/segmentedRow.tsx:105 (SegmentedRow)                                   |     5 |     1 | medium   |
