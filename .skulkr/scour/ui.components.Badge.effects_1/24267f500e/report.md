# ui.components.Badge.effects_1: saturation

Repeated blind reviews of the area `ui.components.Badge.effects_1` (10 files, 698 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.37, or 40 occasions have run.
Stopped: D18 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.30. `skulkr ledger report ui.components.Badge.effects_1` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.14 |    $0.14 |     0.1 |
|   2 | codex  |        6 |   6 |        7 |   7 |   0 |       17.5 |   10.5 |    75.0% | $0.29 |    $0.06 |     1.2 |
|   3 | codex  |        5 |   2 |        9 |   6 |   3 |       13.0 |    4.0 |    33.3% | $0.27 |    $0.08 |     0.9 |
|   4 | codex  |        5 |   2 |       11 |   7 |   2 |       20.2 |    9.2 |    34.6% | $0.30 |    $0.09 |     1.1 |
|   5 | codex  |        6 |   1 |       11 |   5 |   3 |       14.3 |    3.3 |    17.5% | $0.30 |    $0.12 |     1.2 |
|   6 | codex  |        5 |   2 |       13 |   7 |   2 |       23.2 |   10.2 |    23.3% | $0.26 |    $0.12 |     0.8 |
|   7 | codex  |        8 |   6 |       19 |  13 |   2 |       55.2 |   36.2 |    37.5% | $0.36 |    $0.10 |     2.3 |
|   8 | codex  |        6 |   3 |       22 |  13 |   5 |       36.8 |   14.8 |    30.0% | $0.36 |    $0.10 |     2.7 |
|   9 | codex  |        4 |   1 |       23 |  13 |   4 |       41.8 |   18.8 |    28.1% | $0.39 |    $0.12 |     3.0 |
|  10 | codex  |        4 |   2 |       25 |  15 |   3 |       58.8 |   33.8 |    30.6% | $0.34 |    $0.12 |     2.3 |
|  11 | codex  |        3 |   0 |       25 |  14 |   4 |       47.3 |   22.3 |    26.5% | $0.38 |    $0.14 |     2.8 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       12 |       21.8 |    9.8 |    26.6% |       – |
| all sources | Chao2     |        12 |       26 |       11.0 |   25.8 |    28.1% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                    | where                                                                                                                                          | first | codex | severity |
|-----|-------------------------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Irregular puff heights jump at each crawl-cycle wrap because the height is keyed to an index that shifts by one when phase wraps          | packages/ui/src/components/Badge/effects/Puffs.tsx:25                                                                                          |     – |     0 | low      |
| D2  | Irregular puff heights jump at a crawl-cycle wrap because the height variation is picked by a bump index that shifts when the phase wraps | packages/ui/src/components/Badge/effects/Puffs.tsx:25                                                                                          |     1 |     1 | –        |
| D3  | Metal retains bezel and rim highlights at zero specularity                                                                                | packages/ui/src/components/Badge/effects/Metal.tsx:85 (Metal.Component)                                                                        |     2 |     5 | low      |
| D4  | Perforations puts holes closer than requested when fewer than two fit                                                                     | packages/ui/src/components/Badge/effects/Perforations.tsx:32 (Perforations.Component)                                                          |     2 |     3 | medium   |
| D5  | Perforations can merge adjacent holes around tight corners                                                                                | packages/ui/src/components/Badge/effects/Perforations.tsx:31 (Perforations.Component)                                                          |     2 |     5 | medium   |
| D6  | Aqua and Metal gloss leave a flat highlight above the original box                                                                        | packages/ui/src/components/Badge/effects/Aqua.tsx:91 (Aqua.Component)                                                                          |     2 |     1 | low      |
| D7  | Bites can make a square corner self-intersect                                                                                             | packages/ui/src/components/Badge/effects/Bites.tsx:33 (Bites.offsetAt)                                                                         |     2 |     1 | medium   |
| D8  | Bevel2 skips the inner miter where adjacent faces share a shade                                                                           | packages/ui/src/components/Badge/effects/Bevel2.tsx:47 (Bevel2.Component)                                                                      |     2 |     1 | medium   |
| D9  | Perforations compute hole spacing from the original perimeter rather than the bloated one, so the spacing is wrong after bloat            | packages/ui/src/components/Badge/effects/Perforations.tsx:27 (Perforations.Component)                                                          |     3 |     2 | medium   |
| D10 | Deep bites can pass through the center of small circular badges                                                                           | packages/ui/src/components/Badge/effects/Bites.tsx:28 (Bites.offsetAt)                                                                         |     3 |     1 | medium   |
| D11 | Scallops draw sine lobes where their radius describes a half-circle                                                                       | packages/ui/src/components/Badge/effects/Scallops.tsx:30 (Scallops.offsetAt)                                                                   |     4 |     3 | low      |
| D12 | Metal changes shoulder brightness without moving the highlight stops                                                                      | packages/ui/src/components/Badge/effects/Metal.tsx:67 (Metal.Component)                                                                        |     4 |     2 | low      |
| D13 | Aqua and Metal lose their top gradient stop when the equator band reaches the top                                                         | packages/ui/src/components/Badge/effects/Aqua.tsx:86 (Aqua.Component), packages/ui/src/components/Badge/effects/Metal.tsx:90 (Metal.Component) |     5 |     2 | medium   |
| D14 | Metal's documented brass accent fails type checking against its params type                                                               | packages/ui/src/components/Badge/effects/Metal.tsx:18 (BadgeMetalEffectParams)                                                                 |     6 |     1 | low      |
| D15 | Bevel2's lighting comment reverses the direction of the brightest normal                                                                  | packages/ui/src/components/Badge/effects/Bevel2.tsx:44 (Bevel2.Component)                                                                      |     6 |     1 | low      |
| D16 | Bevel2's lightFrom doc describes the light origin as the CSS gradient angle, which it is not                                              | packages/ui/src/components/Badge/effects/Bevel2.tsx:11 (BadgeBevel2EffectParams.lightFrom)                                                     |     7 |     1 | low      |
| D17 | Perforations on opposite sides of a narrow neck overlap each other                                                                        | packages/ui/src/components/Badge/effects/Perforations.tsx:73 (holeCount)                                                                       |     7 |     4 | medium   |
| D18 | Bevel2 can change a face's shade after the light angle turns one full rotation                                                            | packages/ui/src/components/Badge/effects/Bevel2.tsx:45 (Bevel2.Component)                                                                      |     7 |     5 | medium   |
| D19 | Puffs can disappear when outline samples land between the peaks                                                                           | packages/ui/src/components/Badge/effects/Puffs.tsx:38 (Puffs.breaksAt)                                                                         |     7 |     3 | medium   |
| D20 | Rivets draws multiple layers of rivets when corner placements coincide                                                                    | packages/ui/src/components/Badge/effects/Rivets.tsx:60 (Rivets.Component)                                                                      |     7 |     1 | low      |
| D21 | Ranged bumps start deforming the badge outline before the range begins                                                                    | packages/ui/src/components/Badge/effects/Bites.tsx:30 (Bites.offsetAt)                                                                         |     7 |     1 | low      |
| D22 | Metal lets the backdrop show through a translucent accent                                                                                 | packages/ui/src/components/Badge/effects/Metal.tsx:72 (Metal.Component)                                                                        |     8 |     1 | low      |
| D23 | A tangent vertex steals the rivet from the true diagonal entry                                                                            | packages/ui/src/components/Badge/effects/Rivets.tsx:43 (cornerEntry)                                                                           |     8 |     2 | low      |
| D24 | Small scallops render as triangles when the sampling grid misses their shoulders                                                          | packages/ui/src/components/Badge/effects/Scallops.tsx:44 (Scallops.breaksAt)                                                                   |     8 |     1 | low      |
| D25 | Aqua and Metal lose the top gloss highlight on inset silhouettes                                                                          | packages/ui/src/components/Badge/effects/Aqua.tsx:91 (Aqua.Component), packages/ui/src/components/Badge/effects/Metal.tsx:95 (Metal.Component) |     9 |     1 | low      |
| D26 | Perforations reduce hole density for corners excluded by the range                                                                        | packages/ui/src/components/Badge/effects/Perforations.tsx:99 (Perforations.Component)                                                          |    10 |     1 | low      |
| D27 | Rivet inset is measured from chords that cut across outline corners                                                                       | packages/ui/src/components/Badge/effects/Rivets.tsx:26 (cornerEntry)                                                                           |    10 |     2 | low      |
