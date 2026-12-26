# apps.guide-stoat.src.steps.part3_2: saturation

Repeated blind reviews of the area `apps.guide-stoat.src.steps.part3_2` (21 files, 1421 lines) at the frozen commit
`2fdcc29f02`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.35, or 40 occasions have run.
Stopped: D11 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.31. `skulkr scour report apps.guide-stoat.src.steps.part3_2` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        5 |   5 |        5 |   5 |   0 |          – |      – |        – | $0.43 |    $0.09 |     2.6 |
|   2 | codex  |        6 |   3 |        8 |   5 |   3 |       10.1 |    2.1 |    20.7% | $0.48 |    $0.11 |     2.8 |
|   3 | codex  |        5 |   1 |        9 |   5 |   1 |       12.3 |    3.3 |    26.0% | $0.47 |    $0.15 |     3.0 |
|   4 | codex  |        8 |   1 |       10 |   3 |   3 |       11.1 |    1.1 |     7.5% | $0.54 |    $0.19 |     3.3 |
|   5 | codex  |        6 |   2 |       12 |   5 |   2 |       17.0 |    5.0 |    13.9% | $0.38 |    $0.19 |     2.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |        10 |       19 |       26.2 |    7.2 |    15.3% |       – |
| all sources | Chao2     |        10 |       19 |        5.0 |    7.2 |    15.3% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                 | where                                                                                         | first | codex | severity |
|-----|----------------------------------------------------------------------------------------|-----------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Scene links ignore box rotation                                                        | apps/guide-stoat/src/steps/33-routing-lab/routingScene.ts:23 (routeOf)                        |     – |     0 | medium   |
| D2  | Scene trials request automatic value quotes without supplying them                     | apps/guide-stoat/src/steps/33-routing-lab/sceneInstrument.tsx:15 (SceneBody)                  |     – |     0 | low      |
| D3  | The left pane can consume the right pane's entire drawable width                       | apps/guide-stoat/src/steps/37-views/Views.css:30 (.views-pane--left)                          |     – |     0 | medium   |
| D4  | The second view runs out of canvas when the split exceeds the available width          | apps/guide-stoat/src/steps/37-views/Views.tsx:22 (SPLIT)                                      |     – |     0 | medium   |
| D5  | The right session loses its canvas in a narrow embed                                   | apps/guide-stoat/src/steps/38-sessions/Sessions.css:32 (.sessions-pane--left)                 |     – |     0 | medium   |
| D6  | A positive horizontal gap can pick a stub longer than the gap                          | apps/guide-stoat/src/steps/33-routing-lab/route.ts:98 (route)                                 |     – |     0 | medium   |
| D7  | Auto stub values can exceed the range a reader can pin                                 | apps/guide-stoat/src/steps/33-routing-lab/config.ts:19 (routingConfig)                        |     – |     0 | low      |
| D8  | An elbow pinned away from an aligned destination doubles back through its source       | apps/guide-stoat/src/steps/33-routing-lab/route.ts:110 (route)                                |     – |     0 | medium   |
| D9  | An oversized pinned stub makes an elbow enter the destination through its body         | apps/guide-stoat/src/steps/33-routing-lab/route.ts:110 (route)                                |     – |     0 | medium   |
| D10 | Rounding an elbow can put the visible route through a box its construction line clears | apps/guide-stoat/src/steps/33-routing-lab/route.ts:204 (route)                                |     1 |     4 | medium   |
| D11 | The minimap extends past the left edge of a phone-width pane                           | apps/guide-stoat/src/steps/37-views/minimap.ts:14 (minimapRectIn)                             |     1 |     5 | medium   |
| D12 | Auto stub can turn inside a rotated destination even when the boxes are disjoint       | apps/guide-stoat/src/steps/33-routing-lab/route.ts:191 (route)                                |     1 |     1 | medium   |
| D13 | A selection made after the first page hide can disappear on the next visit             | apps/guide-stoat/src/steps/38-sessions/Sessions.tsx:73 (SessionsEditor)                       |     1 |     4 | medium   |
| D14 | Canceling a seam drag can overwrite the width remembered for a wider frame             | apps/guide-stoat/src/steps/37-views/Views.tsx:62 (ViewsEditor)                                |     1 |     5 | medium   |
| D15 | The split budgets four pixels for a five-pixel seam                                    | apps/guide-stoat/src/steps/37-views/split.ts:6 (paneBounds)                                   |     2 |     2 | low      |
| D16 | Dots turn into a moving alias pattern at the supported minimum zoom                    | apps/guide-stoat/src/steps/39-renderer/background.ts:35 (BACKGROUND_GLSL and BACKGROUND_WGSL) |     2 |     3 | medium   |
| D17 | A clear pinned-stub detour can cross its own first leg                                 | apps/guide-stoat/src/steps/33-routing-lab/route.ts:175 (elbow)                                |     2 |     1 | medium   |
| D18 | Straight routing can run inward through the chosen departure side                      | apps/guide-stoat/src/steps/33-routing-lab/route.ts:193 (route)                                |     3 |     2 | medium   |
| D19 | An aligned overlap makes the elbow retrace its first leg                               | apps/guide-stoat/src/steps/33-routing-lab/route.ts:175 (elbow)                                |     4 |     1 | medium   |
| D20 | Auto stub rounds a small positive gap down to zero                                     | apps/guide-stoat/src/steps/33-routing-lab/route.ts:191 (route)                                |     5 |     1 | low      |
| D21 | The narrow-frame assertion misses overflow on the left                                 | apps/guide-stoat/src/steps/37-views/testing/narrowFrame.tsx:20 (expectPanesFit)               |     5 |     1 | low      |
