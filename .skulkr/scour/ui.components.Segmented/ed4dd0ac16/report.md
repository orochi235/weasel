# ui.components.Segmented: saturation

Repeated blind reviews of the area `ui.components.Segmented` (10 files, 1741 lines) at the frozen commit
`ed4dd0ac16`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.37, or 40 occasions have run.
Stopped: D40 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.30. `skulkr ledger report ui.components.Segmented` rewrites this file from the ledger.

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
|   6 | codex  |        7 |   7 |       30 |  16 |   2 |       83.3 |   53.3 |    25.0% | $0.33 |    $0.06 |     1.3 |
|   7 | codex  |        7 |   2 |       32 |  13 |   7 |       42.3 |   10.3 |    16.2% | $0.34 |    $0.06 |     1.1 |
|   8 | codex  |        7 |   3 |       35 |  15 |   5 |       54.7 |   19.7 |    18.3% | $0.36 |    $0.07 |     1.2 |
|   9 | codex  |        6 |   3 |       38 |  18 |   5 |       66.8 |   28.8 |    20.8% | $0.40 |    $0.07 |     1.6 |
|  10 | codex  |        6 |   1 |       39 |  19 |   3 |       93.2 |   54.2 |    21.1% | $0.34 |    $0.08 |     1.2 |
|  11 | codex  |        9 |   9 |       48 |  28 |   3 |      166.8 |  118.8 |    28.6% | $0.49 |    $0.08 |     2.5 |
|  12 | codex  |        9 |   6 |       54 |  31 |   6 |      127.4 |   73.4 |    28.5% | $0.50 |    $0.08 |     2.4 |
|  13 | codex  |        8 |   0 |       54 |  26 |   8 |       93.0 |   39.0 |    21.9% | $0.44 |    $0.08 |     2.1 |
|  14 | codex  |       10 |   1 |       55 |  23 |  10 |       79.6 |   24.6 |    17.5% | $0.43 |    $0.09 |     2.0 |
|  15 | codex  |        8 |   3 |       58 |  26 |   8 |       97.4 |   39.4 |    19.0% | $0.46 |    $0.09 |     2.4 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       19 |       22.9 |    3.9 |    11.7% |       – |
| all sources | Chao2     |        15 |       58 |       15.0 |   39.4 |    19.0% |       – |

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
| D24 | A curved bar reserves drags that its sweep rejects, so the press neither scrolls nor sweeps         | packages/ui/src/components/Segmented/SegmentedBar.tsx:210 (ownsPress)                                      |     6 |     5 | medium   |
| D25 | Another finger's press corrupts sweep cancellation tracking                                         | packages/ui/src/components/Segmented/segmentSweep.tsx:183 (SegmentSweeper)                                 |     6 |     5 | medium   |
| D26 | A key press can unguard a canceled sweep before its pointer releases                                | packages/ui/src/components/Segmented/segmentSweep.tsx:87 (useSweepGuard)                                   |     6 |     1 | low      |
| D27 | Canceling a sweep after a reorder undoes changes to segments the sweep never touched                | packages/ui/src/components/Segmented/segmentSweep.tsx:179 (SegmentSweeper)                                 |     6 |     5 | medium   |
| D28 | Canceling an edit of a mixed segment can leave it off instead of restoring the mixed state          | packages/ui/src/components/Segmented/segmentSweep.tsx:180 (SegmentSweeper)                                 |     6 |     2 | medium   |
| D29 | A curved minimal bar drops its explicit height                                                      | packages/ui/src/components/Segmented/segmentsAlong.module.css:42 (.root variant rules)                     |     6 |     1 | low      |
| D30 | Forced colors hide keyboard focus on a curved mixed segment                                         | packages/ui/src/components/Segmented/segmentsAlong.module.css:133 (.root mixed forced-colors rule)         |     6 |     3 | medium   |
| D31 | A disabled sweep bar still consumes page-pan gestures, so touch drags on it do not scroll the page  | packages/ui/src/components/Segmented/SegmentedBar.tsx:208 (SegmentedBar)                                   |     7 |     1 | medium   |
| D32 | The toolbar's cross-axis arrow keys move focus and prevent page scrolling                           | packages/ui/src/components/Segmented/SegmentedBar.tsx:202 (SegmentedBar)                                   |     7 |     3 | low      |
| D33 | Reordering back to the original order resumes a sweep that had stopped                              | packages/ui/src/components/Segmented/segmentSweep.tsx:178 (SegmentSweeper)                                 |     8 |     1 | low      |
| D34 | Disabled selected segments on a curved well keep a fully saturated fill                             | packages/ui/src/components/Segmented/segmentsAlong.module.css:18 (disabled segment rule)                   |     8 |     1 | low      |
| D35 | Forced colors can hide the focus ring on selected minimal cells                                     | packages/ui/src/components/Segmented/segmentedControl.module.css:451 (minimal cell focus rule)             |     8 |     1 | low      |
| D36 | Hover replaces the selected label color on a default curved bar                                     | packages/ui/src/components/Segmented/segmentedControl.module.css:121 (segment hover rule)                  |     9 |     1 | medium   |
| D37 | A sweep can change its first segment after it becomes disabled                                      | packages/ui/src/components/Segmented/segmentSweep.tsx:189 (SegmentSweeper)                                 |     9 |     1 | medium   |
| D38 | A curved well keeps observing a detached first segment when cells are introduced                    | packages/ui/src/components/Segmented/segmentsAlong.tsx:132 (useWellEnds)                                   |     9 |     1 | low      |
| D39 | Turning sweep on or off remounts the entire bar                                                     | packages/ui/src/components/Segmented/SegmentedBar.tsx:264 (SegmentedBar)                                   |    10 |     1 | medium   |
| D40 | Removing sweep support during a drag throws from the active sweep                                   | packages/ui/src/components/Segmented/segmentSweep.tsx:215 (useSegmentSweepDrags)                           |    11 |     5 | medium   |
| D41 | A sweep can commit after the whole bar becomes disabled or read-only mid-drag                       | packages/ui/src/components/Segmented/segmentSweep.tsx:217 (useSegmentSweepDrags)                           |    11 |     5 | medium   |
| D42 | Space or Enter starts another edit while a sweep is active                                          | packages/ui/src/components/Segmented/SegmentedBar.tsx:217 (SegmentedBar)                                   |    11 |     4 | medium   |
| D43 | Refill checks the displayed selection instead of what the sweep will commit                         | packages/ui/src/components/Segmented/segmentSweep.tsx:219 (useSegmentSweepDrags)                           |    11 |     2 | medium   |
| D44 | Removing a swept segment mid-sweep can commit a value that is no longer an option                   | packages/ui/src/components/Segmented/segmentSweep.tsx:222 (useSegmentSweepDrags)                           |    11 |     3 | medium   |
| D45 | Changing between multiple and each mode mid-sweep abandons the old owner's preview                  | packages/ui/src/components/Segmented/segmentSweep.tsx:204 (useSegmentSweepDrags)                           |    11 |     3 | medium   |
| D46 | A sweep predicate that declines touch still prevents page panning                                   | packages/ui/src/components/Segmented/SegmentedBar.tsx:228 (SegmentedBar)                                   |    11 |     1 | medium   |
| D47 | A canceled touch sweep can swallow later taps after its release is missed                           | packages/ui/src/components/Segmented/segmentSweep.tsx:129 (useSweepGuard)                                  |    11 |     1 | medium   |
| D48 | Scroll chevrons change the corner radius of curved flat segments with slots                         | packages/ui/src/components/Segmented/segmentedControl.module.css:302 (flat segment corner selectors)       |    11 |     1 | low      |
| D49 | Canceling a sweep can suppress a click from a different pointer                                     | packages/ui/src/components/Segmented/segmentSweep.tsx:129 (useSweepGuard)                                  |    12 |     4 | low      |
| D50 | Refill previews newly inserted items that the sweep cannot commit or restore                        | packages/ui/src/components/Segmented/segmentSweep.tsx:221 (useSegmentSweepDrags)                           |    12 |     2 | medium   |
| D51 | Curved wells end early when the bar fits with a small overhang                                      | packages/ui/src/components/Segmented/segmentsAlong.tsx:100 (Well)                                          |    12 |     2 | low      |
| D52 | Forced-colors mixed focus styling misses buttons in cells                                           | packages/ui/src/components/Segmented/segmentedControl.module.css:492 (forced-colors mixed focus rule)      |    12 |     3 | low      |
| D53 | A sweeping parent bar blocks native touch panning from its after slot                               | packages/ui/src/components/Segmented/segmentedControl.module.css:39 (straight sweep touch-action rule)     |    12 |     2 | medium   |
| D54 | The mixed-selection story leaves italic mixed after a solo                                          | packages/ui/src/components/Segmented/SegmentedBar.stories.tsx:156 (MultipleWithMixed)                      |    12 |     2 | low      |
| D55 | A curved mixed segment with a slot loses its highlighted keyboard focus outline in forced colors    | packages/ui/src/components/Segmented/segmentsAlong.module.css:151 (mixed focus rule)                       |    14 |     1 | low      |
| D56 | Reordering the items mid-sweep renders the sweep draft on the wrong values                          | packages/ui/src/components/Segmented/segmentSweep.tsx:234 (useSegmentSweepDrags)                           |    15 |     1 | medium   |
| D57 | Releasing a sweep after the items change can select newly added items                               | packages/ui/src/components/Segmented/segmentSweep.tsx:220 (useSegmentSweepDrags)                           |    15 |     1 | medium   |
| D58 | Pointer tracking retains touches that were released while sweep is off                              | packages/ui/src/components/Segmented/segmentSweep.tsx:154 (usePressingPointers)                            |    15 |     1 | low      |
