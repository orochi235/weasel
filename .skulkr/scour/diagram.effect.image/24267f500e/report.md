# diagram.effect.image: saturation

Repeated blind reviews of the area `diagram.effect.image` (8 files, 821 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.26, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.13. `skulkr scour report diagram.effect.image` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        2 |   2 |        2 |   2 |   0 |          – |      – |        – | $0.14 |    $0.07 |     0.1 |
|   2 | codex  |        4 |   4 |        6 |   6 |   0 |       13.5 |    7.5 |    71.4% | $0.35 |    $0.08 |     0.7 |
|   3 | codex  |        4 |   1 |        7 |   4 |   3 |        8.8 |    1.8 |    22.9% | $0.37 |    $0.12 |     0.8 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         2 |        5 |        5.3 |    0.3 |     6.3% |       – |
| all sources | Chao2     |        22 |        7 |        3.0 |    2.5 |    37.3% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                   | where                                                              | first | codex | severity |
|-----|--------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------|------:|------:|----------|
| D1  | Shipped Mask stage requires a `mask` input that no shipped stage produces, so it can never be connected                  | packages/diagram/src/effect/image/stageTypes.ts:28                 |     1 |     1 | –        |
| D2  | Bitmap preview stretches the source to the full preview rect, distorting images whose aspect ratio differs from the slot | packages/diagram/src/effect/image/valueKinds.ts:10                 |     1 |     1 | –        |
| D3  | The lab's Node gap control has no effect in the lanes look                                                               | packages/diagram/src/effect/lab/EffectLab.stories.tsx:81 (Lab)     |     2 |     2 | low      |
| D4  | The lab carries a picked stage across sample changes                                                                     | packages/diagram/src/effect/lab/EffectLab.stories.tsx:30 (LabView) |     2 |     2 | low      |
| D5  | The test card has a translucent seam between the bars and ramp                                                           | packages/diagram/src/effect/image/testCard.ts:10 (testCard)        |     2 |     1 | low      |
| D6  | Grouping the ends of an acyclic chain reverses one of its wires in lanes                                                 | packages/diagram/src/effect/laneColumns.ts:91 (place)              |     2 |     2 | medium   |
| D7  | The compact look exposes a Show params control that has no effect                                                        | packages/diagram/src/effect/lab/EffectLab.stories.tsx:80 (Lab)     |     3 |     1 | low      |
