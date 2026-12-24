# apps.guide-stoat.src.steps.20-schemas_1: saturation

Repeated blind reviews of the area `apps.guide-stoat.src.steps.20-schemas_1` (10 files, 806 lines) at the frozen commit
`addcc87064`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.26. `skulkr scour report apps.guide-stoat.src.steps.20-schemas_1` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        5 |   5 |        5 |   5 |   0 |          – |      – |        – | $0.25 |    $0.05 |     1.5 |
|   2 | codex  |        6 |   3 |        8 |   5 |   3 |       10.1 |    2.1 |    20.7% | $0.37 |    $0.08 |     1.5 |
|   3 | codex  |        5 |   1 |        9 |   5 |   1 |       12.3 |    3.3 |    26.0% | $0.36 |    $0.11 |     1.5 |
|   4 | codex  |        6 |   2 |       11 |   5 |   3 |       14.1 |    3.1 |    16.2% | $0.36 |    $0.12 |     1.4 |
|   5 | codex  |        5 |   1 |       12 |   6 |   2 |       19.2 |    7.2 |    19.0% | $0.43 |    $0.15 |     1.8 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       12 |       19.2 |    7.2 |    19.0% |       – |
| all sources | Chao2     |         5 |       12 |        5.0 |    7.2 |    19.0% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                              | where                                                                   | first | codex | severity |
|-----|---------------------------------------------------------------------|-------------------------------------------------------------------------|------:|------:|----------|
| D1  | The dispatch log skips the wheel event that switches canvases       | apps/guide-stoat/src/steps/20-schemas/DispatchLog.tsx:79 (DispatchLog)  |     1 |     4 | medium   |
| D2  | Start's color slider reports blue for fills outside its palette     | apps/guide-stoat/src/steps/20-schemas/Stoat.tsx:223 (StoatEditor)       |     1 |     5 | medium   |
| D3  | Overview resizing bypasses the main canvas's box size limits        | apps/guide-stoat/src/steps/20-schemas/Stoat.tsx:273 (StoatEditor)       |     1 |     5 | medium   |
| D4  | Fractional major-line counts put accents between grid lines         | apps/guide-stoat/src/steps/20-schemas/PrefsBar.tsx:22 (AccentField)     |     1 |     1 | low      |
| D5  | The dispatch log collapses to zero height in a short window         | apps/guide-stoat/src/steps/20-schemas/Stoat.css:93 (.stoat-dispatches)  |     1 |     3 | medium   |
| D6  | Canceling the color slider can permanently replace Start's gradient | apps/guide-stoat/src/steps/20-schemas/Stoat.tsx:224 (StoatEditor)       |     2 |     2 | medium   |
| D7  | The Start color slider remains enabled after Start is deleted       | apps/guide-stoat/src/steps/20-schemas/Stoat.tsx:220 (StoatEditor)       |     2 |     2 | low      |
| D8  | The grid spacing example promises CSS units the field cannot read   | apps/guide-stoat/src/steps/20-schemas/GridField.tsx:4 (SPACING_DISPLAY) |     2 |     1 | low      |
| D9  | Sidebar resizing can push controls outside the frame                | apps/guide-stoat/src/steps/20-schemas/Stoat.css:57 (.stoat-side)        |     3 |     1 | medium   |
| D10 | The panel layout overflows ordinary narrow viewports                | apps/guide-stoat/src/steps/20-schemas/Stoat.css:49 (.stoat-body)        |     4 |     1 | medium   |
| D11 | Start's color slider attempts to update a locked node               | apps/guide-stoat/src/steps/20-schemas/Stoat.tsx:224 (StoatEditor)       |     4 |     1 | medium   |
| D12 | Resizing a box leaves its label centered in the old rectangle       | apps/guide-stoat/src/steps/20-schemas/Stoat.tsx:95 (label)              |     5 |     1 | medium   |
