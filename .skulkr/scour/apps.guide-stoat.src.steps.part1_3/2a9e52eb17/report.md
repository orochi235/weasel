# apps.guide-stoat.src.steps.part1_3: saturation

Repeated blind reviews of the area `apps.guide-stoat.src.steps.part1_3` (18 files, 1027 lines) at the frozen commit
`2a9e52eb17`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.29. `skulkr scour report apps.guide-stoat.src.steps.part1_3` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |       12 |  12 |       12 |  12 |   0 |          – |      – |        – | $0.23 |    $0.02 |     1.8 |
|   2 | codex  |        5 |   0 |       12 |   6 |   6 |       13.5 |    1.5 |    11.1% | $0.32 |    $0.05 |     1.5 |
|   3 | codex  |        7 |   1 |       13 |   6 |   2 |       19.0 |    6.0 |    18.0% | $0.42 |    $0.07 |     2.1 |
|   4 | codex  |        7 |   2 |       15 |   8 |   2 |       27.0 |   12.0 |    21.4% | $0.29 |    $0.08 |     1.2 |
|   5 | codex  |        5 |   0 |       15 |   7 |   3 |       21.5 |    6.5 |    15.6% | $0.38 |    $0.11 |     1.7 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       15 |       21.5 |    6.5 |    15.6% |       – |
| all sources | Chao2     |         5 |       15 |        5.0 |    6.5 |    15.6% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                           | where                                                                        | first | codex | severity |
|-----|----------------------------------------------------------------------------------|------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Grouping can make Delete box remove an older box                                 | apps/guide-stoat/src/steps/08-selection/edits.ts:46 (deleteBox)              |     1 |     5 | medium   |
| D2  | Add box can place a new box on an occupied slot                                  | apps/guide-stoat/src/steps/08-selection/edits.ts:28 (addBox)                 |     1 |     4 | medium   |
| D3  | A second touch can erase the first box's drag                                    | apps/guide-stoat/src/steps/33-routing-lab/BoxHandles.tsx:39 (BoxHandle)      |     1 |     5 | medium   |
| D4  | Hidden boxes still intercept canvas drags                                        | apps/guide-stoat/src/steps/33-routing-lab/BoxHandles.tsx:91 (BoxHandles)     |     1 |     1 | medium   |
| D5  | A positive horizontal gap can pick a stub longer than the gap                    | apps/guide-stoat/src/steps/33-routing-lab/route.ts:98 (route)                |     1 |     5 | medium   |
| D6  | Auto stub values can exceed the range a reader can pin                           | apps/guide-stoat/src/steps/33-routing-lab/config.ts:19 (routingConfig)       |     1 |     1 | low      |
| D7  | Scene links ignore box rotation                                                  | apps/guide-stoat/src/steps/33-routing-lab/routingScene.ts:23 (routeOf)       |     1 |     2 | medium   |
| D8  | Scene trials request automatic value quotes without supplying them               | apps/guide-stoat/src/steps/33-routing-lab/sceneInstrument.tsx:15 (SceneBody) |     1 |     1 | low      |
| D9  | The left pane can consume the right pane's entire drawable width                 | apps/guide-stoat/src/steps/37-views/Views.css:30 (.views-pane--left)         |     1 |     5 | medium   |
| D10 | Returning a setting to Auto can leave its quote blank                            | apps/guide-stoat/src/steps/33-routing-lab/BoxHandles.tsx:86 (BoxHandles)     |     1 |     2 | medium   |
| D11 | Clicking a box handle does not focus it for arrow-key movement                   | apps/guide-stoat/src/steps/33-routing-lab/BoxHandles.tsx:38 (BoxHandle)      |     1 |     1 | low      |
| D12 | An elbow pinned away from an aligned destination doubles back through its source | apps/guide-stoat/src/steps/33-routing-lab/route.ts:110 (route)               |     1 |     2 | medium   |
| D13 | Arrow keys settle an in-flight pointer drag and their movement can be lost       | apps/guide-stoat/src/steps/33-routing-lab/BoxHandles.tsx:65 (BoxHandle)      |     3 |     1 | low      |
| D14 | Path readout reports group-local coordinates as world coordinates                | apps/guide-stoat/src/steps/24-paths/PathReadout.tsx:26 (PathReadout)         |     4 |     1 | medium   |
| D15 | An oversized pinned stub makes an elbow enter the destination through its body   | apps/guide-stoat/src/steps/33-routing-lab/route.ts:110 (route)               |     4 |     1 | medium   |
