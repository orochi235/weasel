# ui.components.Badge.effects_2: saturation

Repeated blind reviews of the area `ui.components.Badge.effects_2` (12 files, 721 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: the next pass is expected to find fewer than 1 new defect (0.98). The next defect should cost about $0.27. `skulkr scour report ui.components.Badge.effects_2` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        0 |   0 |        0 |   0 |   0 |          – |      – |        – | $0.01 |        – |     0.1 |
|   2 | codex  |        8 |   8 |        8 |   8 |   0 |       22.0 |   14.0 |    77.8% | $0.17 |    $0.02 |     1.5 |
|   3 | codex  |       10 |   4 |       12 |   6 |   6 |       14.0 |    2.0 |    16.7% | $0.17 |    $0.03 |     1.5 |
|   4 | codex  |        7 |   1 |       13 |   5 |   4 |       15.3 |    2.3 |    13.0% | $0.16 |    $0.04 |     1.3 |
|   5 | codex  |        6 |   1 |       14 |   4 |   5 |       15.3 |    1.3 |     7.9% | $0.13 |    $0.05 |     1.0 |
|   6 | codex  |        3 |   3 |       17 |   7 |   5 |       21.1 |    4.1 |    16.0% | $0.26 |    $0.05 |     0.8 |
|   7 | codex  |        4 |   3 |       20 |   9 |   6 |       25.8 |    5.8 |    19.4% | $0.27 |    $0.06 |     1.1 |
|   8 | codex  |        4 |   1 |       21 |   8 |   7 |       25.0 |    4.0 |    15.2% | $0.27 |    $0.07 |     1.0 |
|   9 | codex  |        3 |   1 |       22 |   8 |   7 |       26.1 |    4.1 |    14.6% | $0.29 |    $0.08 |     1.5 |
|  10 | codex  |        3 |   1 |       23 |   8 |   8 |       26.6 |    3.6 |    13.6% | $0.26 |    $0.09 |     1.0 |
|  11 | codex  |        4 |   0 |       23 |   7 |   7 |       26.2 |    3.2 |    11.2% | $0.26 |    $0.10 |     2.0 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         6 |        9 |       10.9 |    1.9 |    11.3% |       – |
| all sources | Chao2     |        12 |       23 |       11.0 |    3.2 |    11.4% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                      | where                                                                            | first | codex | severity |
|-----|-------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Sheen exceeds its configured peak opacity and remains visible at zero intensity                             | packages/ui/src/components/Badge/effects/Sheen.tsx:41 (Sheen.Component)          |     2 |     4 | medium   |
| D2  | Sunbeam width jitter changes the configured gap between beams                                               | packages/ui/src/components/Badge/effects/Sunbeams.tsx:103 (Sunbeams.Component)   |     2 |     4 | medium   |
| D3  | Irregular bumps change size abruptly when crawl wraps                                                       | packages/ui/src/components/Badge/effects/bumps.ts:22 (nearestBump)               |     2 |     2 | medium   |
| D4  | Narrow spikes vanish between outline samples during crawl                                                   | packages/ui/src/components/Badge/effects/Spikes.tsx:53 (Spikes.offsetAt)         |     2 |     3 | medium   |
| D5  | Bevel bands paint over one another at square corners                                                        | packages/ui/src/components/Badge/effects/bevelBands.ts:34 (bevelBands)           |     2 |     3 | medium   |
| D6  | The glass bezel stops short of upward-facing polygon corners                                                | packages/ui/src/components/Badge/effects/glassStrokes.tsx:25 (upwardRunPaths)    |     2 |     2 | low      |
| D7  | The default effect spec accepts another effect's parameters                                                 | packages/ui/src/components/Badge/effects/index.ts:66 (BadgeEffectSpec)           |     2 |     3 | medium   |
| D8  | A zero-length wrapping range paints at the closing point                                                    | packages/ui/src/components/Badge/effects/rangeMask.ts:18 (rangeMask)             |     2 |     1 | low      |
| D9  | Dense spikes fail to return to the outline between neighboring spikes.                                      | packages/ui/src/components/Badge/effects/Spikes.tsx:51 (Spikes.offsetAt)         |     3 |     1 | low      |
| D10 | Formatting the diagnostic for an invalid light corner can throw.                                            | packages/ui/src/components/Badge/effects/lightCorner.ts:8 (lightCorner)          |     3 |     1 | low      |
| D11 | Null tint values pass validation and generate invalid paint.                                                | packages/ui/src/components/Badge/effects/mixPercent.ts:3 (mixPercent)            |     3 |     2 | low      |
| D12 | A bevel wider than the badge's inradius folds across the face.                                              | packages/ui/src/components/Badge/effects/bevelBands.ts:34 (bevelBands)           |     3 |     2 | medium   |
| D13 | A range ending at 1 excludes its endpoint at the perimeter seam.                                            | packages/ui/src/components/Badge/effects/rangeMask.ts:15 (rangeMask)             |     4 |     2 | low      |
| D14 | Zero-width spikes still protrude from the outline.                                                          | packages/ui/src/components/Badge/effects/Spikes.tsx:51 (Spikes.offsetAt)         |     5 |     1 | low      |
| D15 | Zero corner compensation still shortens diagonal spikes under the default scales                            | packages/ui/src/components/Badge/effects/Spikes.tsx:22 (BadgeSpikesEffectParams) |     6 |     1 | low      |
| D16 | Sunbeam angle jitter closes the configured gap away from the centerline                                     | packages/ui/src/components/Badge/effects/Sunbeams.tsx:89 (Sunbeams.Component)    |     6 |     3 | low      |
| D17 | Bevel bands cut across sharp corners between perimeter samples                                              | packages/ui/src/components/Badge/effects/bevelBands.ts:121 (bevelBands)          |     6 |     5 | medium   |
| D18 | Positive sunbeam angles lean left as the beams descend                                                      | packages/ui/src/components/Badge/effects/Sunbeams.tsx:93 (Sunbeams.Component)    |     7 |     3 | medium   |
| D19 | Corner compensation bows the sides of a triangular spike                                                    | packages/ui/src/components/Badge/effects/Spikes.tsx:92 (Spikes.offsetAt)         |     7 |     1 | low      |
| D20 | The glass bezel can miss the upward faces of repeated spikes                                                | packages/ui/src/components/Badge/effects/glassStrokes.tsx:36 (upwardRunPaths)    |     7 |     2 | low      |
| D21 | The glass highlight cuts across an upward-facing polygon tip instead of following the outline to the vertex | packages/ui/src/components/Badge/effects/glassStrokes.tsx:63 (upwardRunPaths)    |     8 |     3 | medium   |
| D22 | Bevel bands overlap at sharp corners                                                                        | packages/ui/src/components/Badge/effects/bevelBands.ts:115 (bevelBands)          |     9 |     1 | medium   |
| D23 | A crawling spike changes height as its center passes between outline samples                                | packages/ui/src/components/Badge/effects/Spikes.tsx:61 (Spikes.offsetAt)         |    10 |     2 | medium   |
