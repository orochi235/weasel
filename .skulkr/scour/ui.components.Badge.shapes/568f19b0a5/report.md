# ui.components.Badge.shapes: saturation

Repeated blind reviews of the area `ui.components.Badge.shapes` (24 files, 1055 lines) at the frozen commit
`568f19b0a5`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D3 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.18. `skulkr scour report ui.components.Badge.shapes` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.21 |    $0.21 |     0.1 |
|   2 | codex  |        1 |   1 |        2 |   2 |   0 |        2.5 |    0.5 |    33.3% | $0.14 |    $0.18 |     0.1 |
|   3 | codex  |        5 |   5 |        7 |   7 |   0 |       21.0 |   14.0 |    85.7% | $0.30 |    $0.09 |     1.2 |
|   4 | codex  |        7 |   3 |       10 |   6 |   4 |       13.4 |    3.4 |    29.7% | $0.27 |    $0.09 |     1.2 |
|   5 | codex  |        7 |   3 |       13 |   9 |   0 |       41.8 |   28.8 |    40.3% | $0.28 |    $0.09 |     1.1 |
|   6 | codex  |        6 |   1 |       14 |   9 |   1 |       29.0 |   15.0 |    31.9% | $0.25 |    $0.10 |     1.0 |
|   7 | codex  |        6 |   0 |       14 |   8 |   1 |       26.0 |   12.0 |    23.3% | $0.26 |    $0.12 |     1.0 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         6 |       13 |       21.8 |    8.8 |    20.7% |       – |
| all sources | Chao2     |         7 |       14 |        7.0 |   12.0 |    23.3% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                         | where                                                                                                                                                    | first | codex | severity |
|-----|------------------------------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | The focus ring on a perforated badge is clipped by the body mask, so keyboard focus is invisible                                               | packages/ui/src/components/Badge/shapes/Perforated.tsx:64                                                                                                |     1 |     1 | medium   |
| D2  | A perforated badge's keyboard focus ring is drawn outside the body but under the body's mask, so it can be clipped away and focus is invisible | packages/ui/src/components/Badge/shapes/Perforated.tsx:64                                                                                                |     2 |     1 | –        |
| D3  | Perforated badges mask away the outer half of their outline stroke                                                                             | packages/ui/src/components/Badge/shapes/Perforated.tsx:61 (PerforatedComponent)                                                                          |     3 |     5 | medium   |
| D4  | Notched eccentricity is applied twice                                                                                                          | packages/ui/src/components/Badge/shapes/Notched.tsx:19 (notchedPath)                                                                                     |     3 |     5 | medium   |
| D5  | Perforation spacing can put holes closer together than their diameter                                                                          | packages/ui/src/components/Badge/shapes/Perforated.tsx:32 (PerforatedComponent)                                                                          |     3 |     5 | medium   |
| D6  | Solid wood badges hide their grain and knots                                                                                                   | packages/ui/src/components/Badge/shapes/Wood.tsx:13 (Wood.Component)                                                                                     |     3 |     1 | medium   |
| D7  | Receipt teeth can cut into long labels                                                                                                         | packages/ui/src/components/Badge/shapes/Receipt.tsx:53 (Receipt.insets)                                                                                  |     3 |     5 | medium   |
| D8  | A flat house roof with overhang retraces both eaves                                                                                            | packages/ui/src/components/Badge/shapes/House.tsx:24 (House.compose)                                                                                     |     4 |     1 | low      |
| D9  | The wood silhouette is shorter than an ordinary label                                                                                          | packages/ui/src/components/Badge/shapes/Wood.tsx:3 (Wood)                                                                                                |     4 |     3 | medium   |
| D10 | Shape-specific params typecheck when the shape is omitted and are silently ignored                                                             | packages/ui/src/components/Badge/shapes/index.ts:27 (BadgeShapeParams)                                                                                   |     4 |     1 | medium   |
| D11 | Notched erosion stops changing the outline before its documented maximum                                                                       | packages/ui/src/components/Badge/shapes/Notched.tsx:37 (Notched.Component)                                                                               |     5 |     2 | low      |
| D12 | Sparkler focus rings can merge with the body stroke on compact badges                                                                          | packages/ui/src/components/Badge/shapes/Sparkler.tsx:45 (Sparkler.Component)                                                                             |     5 |     1 | medium   |
| D13 | Starburst focus rings can merge with the body stroke on compact badges                                                                         | packages/ui/src/components/Badge/shapes/Starburst.tsx:66 (Starburst.Component)                                                                           |     5 |     1 | medium   |
| D14 | Vertical writing swaps the axes used to draw circular holes and corners in the Perforated and Shield badges                                    | packages/ui/src/components/Badge/shapes/Perforated.tsx:29 (PerforatedComponent), packages/ui/src/components/Badge/shapes/Shield.tsx:37 (ShieldComponent) |     6 |     1 | medium   |
