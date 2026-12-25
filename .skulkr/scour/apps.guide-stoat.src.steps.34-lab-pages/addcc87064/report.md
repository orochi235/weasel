# apps.guide-stoat.src.steps.34-lab-pages: saturation

Repeated blind reviews of the area `apps.guide-stoat.src.steps.34-lab-pages` (12 files, 632 lines) at the frozen commit
`addcc87064`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D1 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.12. `skulkr scour report apps.guide-stoat.src.steps.34-lab-pages` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        5 |   5 |        5 |   5 |   0 |          – |      – |        – | $0.16 |    $0.03 |     1.1 |
|   2 | codex  |        5 |   1 |        6 |   2 |   4 |        6.3 |    0.3 |     4.0% | $0.32 |    $0.08 |     1.2 |
|   3 | codex  |        8 |   5 |       11 |   7 |   1 |       18.0 |    7.0 |    34.0% | $0.32 |    $0.07 |     1.4 |
|   4 | codex  |        5 |   2 |       13 |   9 |   0 |       40.0 |   27.0 |    36.1% | $0.29 |    $0.08 |     1.2 |
|   5 | codex  |        7 |   1 |       14 |   7 |   3 |       20.5 |    6.5 |    19.2% | $0.27 |    $0.10 |     1.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       14 |       20.5 |    6.5 |    19.2% |       – |
| all sources | Chao2     |         5 |       14 |        5.0 |    6.5 |    19.2% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                        | where                                                                            | first | codex | severity |
|-----|-------------------------------------------------------------------------------|----------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Auto stub jumps past the destination at small positive gaps                   | apps/guide-stoat/src/steps/34-lab-pages/route.ts:95 (route)                      |     1 |     5 | medium   |
| D2  | Two touch drags overwrite each other's box positions                          | apps/guide-stoat/src/steps/34-lab-pages/BoxHandles.tsx:38 (BoxHandle)            |     1 |     5 | medium   |
| D3  | Clicking a box fails to focus its arrow-key control                           | apps/guide-stoat/src/steps/34-lab-pages/BoxHandles.tsx:37 (BoxHandle)            |     1 |     3 | medium   |
| D4  | Rotating a scene box leaves its link attached to the old edge                 | apps/guide-stoat/src/steps/34-lab-pages/routingScene.ts:22 (routeOf)             |     1 |     4 | medium   |
| D5  | Pinning the scene page's auto levers changes the links immediately            | apps/guide-stoat/src/steps/34-lab-pages/sceneInstrument.tsx:17 (SceneBody)       |     1 |     1 | medium   |
| D6  | Routing settings skip duplicated links                                        | apps/guide-stoat/src/steps/34-lab-pages/routingScene.ts:74 (routeLinksWith)      |     2 |     1 | medium   |
| D7  | Returning Leaves by to Auto can leave its resolved value blank                | apps/guide-stoat/src/steps/34-lab-pages/BoxHandles.tsx:83 (BoxHandles)           |     3 |     1 | medium   |
| D8  | Zooming during a box drag detaches the box from the pointer                   | apps/guide-stoat/src/steps/34-lab-pages/BoxHandles.tsx:40 (BoxHandle)            |     3 |     2 | medium   |
| D9  | An elbow can double back through the source when its departure side is pinned | apps/guide-stoat/src/steps/34-lab-pages/route.ts:108 (route)                     |     3 |     2 | medium   |
| D10 | Corner radius changes leave marks on the old elbow looking current            | apps/guide-stoat/src/steps/34-lab-pages/routeMarks.ts:25 (ROUTE_MARKS)           |     3 |     2 | medium   |
| D11 | The scene page requests Auto readouts that it never supplies                  | apps/guide-stoat/src/steps/34-lab-pages/sceneInstrument.tsx:27 (sceneInstrument) |     3 |     1 | low      |
| D12 | Route handles bypass the dispatcher that arbitrates competing gestures        | apps/guide-stoat/src/steps/34-lab-pages/BoxHandles.tsx:35 (BoxHandle)            |     4 |     1 | low      |
| D13 | Route picture exports crop boxes moved past the starting frame                | apps/guide-stoat/src/steps/34-lab-pages/routeMarks.ts:22 (ROUTE_MARKS.targets)   |     4 |     1 | medium   |
| D14 | Changes to hidden levers mark an unchanged route stale                        | apps/guide-stoat/src/steps/34-lab-pages/routeMarks.ts:25 (ROUTE_MARKS.targets)   |     5 |     1 | low      |
