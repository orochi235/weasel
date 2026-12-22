# apps.ui-lab.src.along: saturation

Repeated blind reviews of the area `apps.ui-lab.src.along` (18 files, 1095 lines) at the frozen commit
`58ff868327`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.26, or 40 occasions have run.
Stopped: fewer than 1 defect per thousand lines estimated unseen (0.41). The next defect should cost about $0.14. `skulkr scour report apps.ui-lab.src.along` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        7 |   7 |        7 |   7 |   0 |          – |      – |        – | $0.39 |    $0.06 |     1.1 |
|   2 | codex  |        6 |   1 |        8 |   3 |   5 |        8.4 |    0.5 |     5.3% | $0.41 |    $0.10 |     1.2 |
|   3 | codex  |        7 |   1 |        9 |   2 |   3 |        9.4 |    0.4 |     4.0% | $0.38 |    $0.13 |     0.9 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         3 |        9 |        9.4 |    0.4 |     4.0% |       – |
| all sources | Chao2     |         3 |        9 |        3.0 |    0.4 |     4.0% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                        | where                                                                    | first | codex | severity |
|-----|---------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------|------:|------:|----------|
| D1  | Pointer moves from different targets or pointers are merged in the trace.                                     | packages/ui/src/components/Along/lab/useEventLog.ts:73 (useEventLog)     |     – |     0 | low      |
| D2  | The event log leaves pending claim checks after teardown.                                                     | packages/ui/src/components/Along/lab/useEventLog.ts:82 (useEventLog)     |     – |     0 | low      |
| D3  | The lab lists controls that Tab skips.                                                                        | packages/ui/src/components/Along/lab/useEventLog.ts:102 (tabOrder)       |     – |     0 | low      |
| D4  | Fractional station counts leave the final station short of the endpoint.                                      | packages/ui/src/components/Along/lab/trackGeometry.ts:103 (measureTrack) |     – |     0 | low      |
| D5  | The event log stays attached to the old element when its root is replaced.                                    | packages/ui/src/components/Along/lab/useEventLog.ts:90 (useEventLog)     |     – |     0 | low      |
| D6  | The whole-circle preset stacks two editing handles at the same point.                                         | packages/ui/src/components/Along/lab/trackGeometry.ts:57 (handlesFor)    |     – |     0 | low      |
| D7  | The displayed tab order stays stale when the Zoom slider is toggled                                           | apps/ui-lab/src/along/InputTraceView.tsx:34 (useTabOrder)                |     1 |     3 | medium   |
| D8  | Disabling focus logging can freeze the focused Tab stop                                                       | apps/ui-lab/src/along/InputTraceView.tsx:47 (InputTraceView)             |     1 |     1 | low      |
| D9  | Undoing a preset can leave the previous handles on the wrong arc                                              | apps/ui-lab/src/along/TrackGeometryView.tsx:92 (load)                    |     1 |     2 | medium   |
| D10 | Distinct nearby handles can turn a short arc into a whole circle                                              | apps/ui-lab/src/along/trackGeometry.ts:47 (specFromHandles)              |     1 |     3 | medium   |
| D11 | Focus departures describe the destination as the source                                                       | apps/ui-lab/src/along/useEventLog.ts:50 (detailOf)                       |     1 |     3 | low      |
| D12 | The Keys filter omits key releases                                                                            | apps/ui-lab/src/along/useEventLog.ts:23 (LOGGED)                         |     1 |     2 | low      |
| D13 | The curved label guide draws a circle outside the actual baseline                                             | apps/ui-lab/src/along/CurvedLabel.stories.module.css:7 (.box)            |     1 |     3 | low      |
| D14 | The Whole circle preset draws two stations on top of each other, the first and last landing on the same point | apps/ui-lab/src/along/trackGeometry.ts:113 (measureTrack)                |     2 |     2 | medium   |
| D15 | Ordinary right clicks add persistent picture marks                                                            | apps/ui-lab/src/along/LensRimView.tsx:77 (mark)                          |     3 |     1 | low      |
