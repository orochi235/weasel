# apps.guide-stoat.src.steps.30-kit_2: saturation

Repeated blind reviews of the area `apps.guide-stoat.src.steps.30-kit_2` (11 files, 960 lines) at the frozen commit
`addcc87064`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.29. `skulkr scour report apps.guide-stoat.src.steps.30-kit_2` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        5 |   5 |        5 |   5 |   0 |          – |      – |        – | $0.22 |    $0.04 |     1.5 |
|   2 | codex  |        6 |   3 |        8 |   5 |   3 |       10.1 |    2.1 |    20.7% | $0.46 |    $0.08 |     2.1 |
|   3 | codex  |        5 |   1 |        9 |   4 |   3 |       10.8 |    1.8 |    14.3% | $0.39 |    $0.12 |     1.5 |
|   4 | codex  |        6 |   1 |       10 |   5 |   0 |       17.5 |    7.5 |    19.5% | $0.34 |    $0.14 |     1.5 |
|   5 | codex  |        5 |   1 |       11 |   5 |   1 |       15.0 |    4.0 |    16.8% | $0.35 |    $0.16 |     1.3 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       11 |       15.0 |    4.0 |    16.8% |       – |
| all sources | Chao2     |         5 |       11 |        5.0 |    4.0 |    16.8% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                  | where                                                                  | first | codex | severity |
|-----|-------------------------------------------------------------------------|------------------------------------------------------------------------|------:|------:|----------|
| D1  | The overview bypasses the minimum resize size                           | apps/guide-stoat/src/steps/30-kit/Stoat.tsx:245 (StoatEditor)          |     1 |     5 | medium   |
| D2  | Hiding a page leaves its paper and caption visible                      | apps/guide-stoat/src/steps/30-kit/Stoat.tsx:103 (StoatEditor)          |     1 |     5 | medium   |
| D3  | Connection drags snap to hidden boxes                                   | apps/guide-stoat/src/steps/30-kit/centers.ts:17 (BOX_CENTERS.collect)  |     1 |     4 | medium   |
| D4  | A modified click on a connection handle falls through the claimed press | apps/guide-stoat/src/steps/30-kit/connect.ts:116 (connectContribution) |     1 |     3 | low      |
| D5  | A clean Paste leaves the previous omission message on screen            | apps/guide-stoat/src/steps/30-kit/clipboard.ts:38 (useStoatClipboard)  |     1 |     2 | low      |
| D6  | Add box stays enabled when the lane is locked                           | apps/guide-stoat/src/steps/30-kit/Stoat.tsx:143 (StoatEditor)          |     2 |     1 | medium   |
| D7  | Recolor attempts to edit locked boxes                                   | apps/guide-stoat/src/steps/30-kit/commands.ts:93 (commandsOf)          |     2 |     1 | medium   |
| D8  | Resizing an opening box leaves its label centered in the old bounds     | apps/guide-stoat/src/steps/30-kit/document.ts:42 (label)               |     2 |     3 | medium   |
| D9  | A non-box hit can block a connection to a box underneath                | apps/guide-stoat/src/steps/30-kit/connect.ts:58 (boxAt)                |     3 |     1 | medium   |
| D10 | The paste status attributes all omissions to the first reason           | apps/guide-stoat/src/steps/30-kit/clipboard.ts:19 (omissionNote)       |     4 |     1 | low      |
| D11 | Setting zoom to 100% jumps away from the current page                   | apps/guide-stoat/src/steps/30-kit/commands.ts:76 (commandsOf)          |     5 |     1 | medium   |
