# apps.guide-stoat.src.steps.30-kit_3: saturation

Repeated blind reviews of the area `apps.guide-stoat.src.steps.30-kit_3` (20 files, 918 lines) at the frozen commit
`addcc87064`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D2 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.21. `skulkr scour report apps.guide-stoat.src.steps.30-kit_3` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        6 |   6 |        6 |   6 |   0 |          – |      – |        – | $0.20 |    $0.03 |     1.3 |
|   2 | codex  |        5 |   1 |        7 |   3 |   4 |        7.6 |    0.6 |     7.4% | $0.38 |    $0.08 |     1.5 |
|   3 | codex  |        6 |   2 |        9 |   5 |   0 |       15.7 |    6.7 |    23.5% | $0.35 |    $0.10 |     1.2 |
|   4 | codex  |        6 |   1 |       10 |   5 |   1 |       13.8 |    3.8 |    19.2% | $0.31 |    $0.12 |     1.1 |
|   5 | codex  |        4 |   1 |       11 |   6 |   1 |       17.0 |    6.0 |    20.5% | $0.29 |    $0.14 |     1.0 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       11 |       17.0 |    6.0 |    20.5% |       – |
| all sources | Chao2     |         5 |       11 |        5.0 |    6.0 |    20.5% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                | where                                                           | first | codex | severity |
|-----|---------------------------------------------------------------------------------------|-----------------------------------------------------------------|------:|------:|----------|
| D1  | Opening a foreign Weasel document can install data Stoat cannot render                | apps/guide-stoat/src/steps/30-kit/file.ts:29 (openFromFile)     |     1 |     1 | medium   |
| D2  | A link reverses direction when its boxes partially overlap                            | apps/guide-stoat/src/steps/30-kit/link.ts:30 (endsOf)           |     1 |     5 | medium   |
| D3  | Add box counts boxes made by unrelated tools and reuses surviving labels              | apps/guide-stoat/src/steps/30-kit/edits.ts:43 (addBox)          |     1 |     2 | low      |
| D4  | Canceling the color slider can replace a custom fill with blue                        | apps/guide-stoat/src/steps/30-kit/toolbars.tsx:107 (HistoryBar) |     1 |     5 | medium   |
| D5  | Start's color slider stays interactive after Start is deleted                         | apps/guide-stoat/src/steps/30-kit/toolbars.tsx:94 (HistoryBar)  |     1 |     4 | low      |
| D6  | An earlier Open can overwrite a later Open                                            | apps/guide-stoat/src/steps/30-kit/file.ts:29 (openFromFile)     |     1 |     5 | medium   |
| D7  | Duplicate can put a fifth box in a four-slot lane                                     | apps/guide-stoat/src/steps/30-kit/lane.ts:26 (LaneDrops)        |     2 |     1 | medium   |
| D8  | Direct Add box calls can overfill a lane past its slot capacity                       | apps/guide-stoat/src/steps/30-kit/edits.ts:42 (addBox)          |     3 |     1 | low      |
| D9  | A canceled color slider drag can merge with the next drag's history entry             | apps/guide-stoat/src/steps/30-kit/toolbars.tsx:108 (HistoryBar) |     3 |     1 | low      |
| D10 | Stoat cannot open documents saved before the Boxes rename                             | apps/guide-stoat/src/steps/30-kit/file.ts:29 (openFromFile)     |     4 |     1 | medium   |
| D11 | Start's color slider reports the first swatch when Start's fill is not in the palette | apps/guide-stoat/src/steps/30-kit/toolbars.tsx:94 (HistoryBar)  |     5 |     1 | low      |
