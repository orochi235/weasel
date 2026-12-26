# apps.guide-stoat.src.steps.30-kit_3: saturation

Repeated blind reviews of the area `apps.guide-stoat.src.steps.30-kit_3` (6 files, 918 lines) at the frozen commit
`addcc87064`, with no fixes between them, from `codex`, `carryover`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.35, or 40 occasions have run.
Stopped: the next defect would cost about $0.41, over the limit of $0.35 (4× the $0.09 going rate). The next defect should cost about $0.41. `skulkr scour report apps.guide-stoat.src.steps.30-kit_3` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source    | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|-----------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex     |        6 |   6 |        6 |   6 |   0 |          – |      – |        – | $0.20 |    $0.03 |     1.3 |
|   2 | codex     |        5 |   1 |        7 |   3 |   4 |        7.6 |    0.6 |     7.4% | $0.38 |    $0.08 |     1.5 |
|   3 | codex     |        6 |   2 |        9 |   5 |   0 |       15.7 |    6.7 |    23.5% | $0.35 |    $0.10 |     1.2 |
|   4 | codex     |        6 |   1 |       10 |   5 |   1 |       13.8 |    3.8 |    19.2% | $0.31 |    $0.12 |     1.1 |
|   5 | codex     |        4 |   1 |       11 |   6 |   1 |       17.0 |    6.0 |    20.5% | $0.29 |    $0.14 |     1.0 |
|   6 | carryover |        0 |   0 |       11 |   6 |   1 |       17.3 |    6.3 |    20.8% | $0.00 |    $0.14 |     0.0 |
|   7 | codex     |        3 |   3 |       14 |   9 |   1 |       29.4 |   15.4 |    28.9% | $0.48 |    $0.14 |     2.6 |
|   8 | codex     |        3 |   3 |       17 |  12 |   1 |       45.9 |   28.9 |    35.5% | $0.54 |    $0.15 |     2.8 |
|   9 | codex     |        3 |   0 |       17 |   9 |   4 |       26.0 |    9.0 |    22.5% | $0.45 |    $0.18 |     2.0 |
|  10 | codex     |        4 |   0 |       17 |   7 |   4 |       22.5 |    5.5 |    15.5% | $0.50 |    $0.21 |     2.4 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over              | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| carryover         | Chao2     |         1 |        0 |          – |      – |        – |       – |
| codex             | Chao2     |         4 |        6 |        6.1 |    0.1 |     2.6% |       – |
| all sources       | Chao2     |        10 |       17 |       10.0 |    5.5 |    15.5% |       – |
| codex × carryover | Chapman   |         – |       17 |       17.0 |    0.0 |        – |       0 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                | where                                                           | first | codex | carryover | severity |
|-----|---------------------------------------------------------------------------------------|-----------------------------------------------------------------|------:|------:|----------:|----------|
| D1  | Opening a foreign Weasel document can install data Stoat cannot render                | apps/guide-stoat/src/steps/30-kit/file.ts:29 (openFromFile)     |     1 |     1 |         0 | medium   |
| D2  | A link reverses direction when its boxes partially overlap                            | apps/guide-stoat/src/steps/30-kit/link.ts:30 (endsOf)           |     1 |     5 |         0 | medium   |
| D3  | Add box counts boxes made by unrelated tools and reuses surviving labels              | apps/guide-stoat/src/steps/30-kit/edits.ts:43 (addBox)          |     1 |     2 |         0 | low      |
| D4  | Canceling the color slider can replace a custom fill with blue                        | apps/guide-stoat/src/steps/30-kit/toolbars.tsx:107 (HistoryBar) |     1 |     5 |         0 | medium   |
| D5  | Start's color slider stays interactive after Start is deleted                         | apps/guide-stoat/src/steps/30-kit/toolbars.tsx:94 (HistoryBar)  |     1 |     4 |         0 | low      |
| D6  | An earlier Open can overwrite a later Open                                            | apps/guide-stoat/src/steps/30-kit/file.ts:29 (openFromFile)     |     1 |     5 |         0 | medium   |
| D7  | Duplicate can put a fifth box in a four-slot lane                                     | apps/guide-stoat/src/steps/30-kit/lane.ts:26 (LaneDrops)        |     2 |     1 |         0 | medium   |
| D8  | Direct Add box calls can overfill a lane past its slot capacity                       | apps/guide-stoat/src/steps/30-kit/edits.ts:42 (addBox)          |     3 |     1 |         0 | low      |
| D9  | A canceled color slider drag can merge with the next drag's history entry             | apps/guide-stoat/src/steps/30-kit/toolbars.tsx:108 (HistoryBar) |     3 |     1 |         0 | low      |
| D10 | Stoat cannot open documents saved before the Boxes rename                             | apps/guide-stoat/src/steps/30-kit/file.ts:29 (openFromFile)     |     4 |     1 |         0 | medium   |
| D11 | Start's color slider reports the first swatch when Start's fill is not in the palette | apps/guide-stoat/src/steps/30-kit/toolbars.tsx:94 (HistoryBar)  |     5 |     1 |         0 | low      |
| D12 | Sidebar fit keeps a stale scrollbar allowance when the frame width stays fixed        | apps/guide-stoat/src/steps/30-kit/sideFit.ts:29 (useSideFit)    |     7 |     3 |         0 | low      |
| D13 | File status can be hidden by the change it is meant to announce                       | apps/guide-stoat/src/steps/30-kit/toolbars.tsx:125 (FileBar)    |     7 |     2 |         0 | medium   |
| D14 | Turning off snapping to other boxes also disables Alt-hover measurement               | apps/guide-stoat/src/steps/30-kit/prefs.ts:33 (STOAT_PREFS)     |     7 |     1 |         0 | low      |
| D15 | The sidebar fit omits the resize seam's border from its width calculation             | apps/guide-stoat/src/steps/30-kit/sideFit.ts:7 (SEAM)           |     8 |     3 |         0 | low      |
| D16 | The overview overflows the stacked sidebar in a narrow frame                          | apps/guide-stoat/src/steps/30-kit/shell.ts:5 (OVERVIEW)         |     8 |     2 |         0 | low      |
| D17 | A file status update can reflow a dock row and move the canvas                        | apps/guide-stoat/src/steps/30-kit/toolbars.tsx:126 (FileBar)    |     8 |     2 |         0 | low      |
