# apps.site.icons: saturation

Repeated blind reviews of the area `apps.site.icons` (15 files, 1730 lines) at the frozen commit
`fb21e432a3`, with no fixes between them, from `claude`, `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Stopped: fewer than 1 defect per thousand lines estimated unseen (0.06). The next defect should cost about $5.71. `skulkr scour report apps.site.icons` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | claude |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.89 |    $0.89 |     1.4 |
|   2 | claude |        2 |   2 |        3 |   3 |   0 |        4.5 |    1.5 |    50.0% | $0.56 |    $0.49 |     1.2 |
|   3 | claude |        1 |   0 |        3 |   2 |   1 |        3.3 |    0.3 |    33.3% | $0.58 |    $0.68 |     1.2 |
|   4 | claude |        2 |   2 |        5 |   4 |   1 |        7.3 |    2.3 |    57.1% | $0.49 |    $0.51 |     1.1 |
|   5 | claude |        0 |   0 |        5 |   4 |   1 |        7.4 |    2.4 |    59.3% | $0.18 |    $0.54 |     0.7 |
|   6 | claude |        2 |   0 |        5 |   2 |   3 |        5.6 |    0.6 |    15.6% | $0.58 |    $0.66 |     1.2 |
|   7 | codex  |        0 |   0 |        5 |   2 |   3 |        5.6 |    0.6 |    16.7% | $0.21 |    $0.70 |     0.1 |
|   8 | codex  |        1 |   0 |        5 |   1 |   4 |        5.1 |    0.1 |     5.2% | $0.13 |    $0.73 |     0.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| claude         | Chao2     |         6 |        5 |        5.6 |    0.6 |    15.6% |       – |
| codex          | Chao2     |         2 |        1 |        1.0 |    0.0 |     0.0% |       – |
| all sources    | Chao2     |         8 |        5 |        8.0 |    0.1 |     5.2% |       – |
| claude × codex | Chapman   |         – |        5 |        5.0 |    0.0 |        – |       1 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                           | where                                                                                                        | first | claude | codex | severity |
|-----|------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------------------------------|------:|-------:|------:|----------|
| D1  | Live numeric readouts under demo controls change width as their value changes, shifting the controls beside them | apps/site/canvas-kit-demo.css:331 (`.ckd-control output`; same shape at `.ckd-paint-rows output`, line ~836) |     1 |      2 |     0 | low      |
| D2  | Release-filter badge set misses eleven published packages, so their chips render with no badge                   | apps/site/icons/packages.mjs:37 (PACKAGES)                                                                   |     2 |      2 |     0 | low      |
| D3  | `?backend=` validates against a hand-copied backend list that drifts from `CanvasBackend`                        | apps/site/canvasBackend.ts:3 (BACKENDS)                                                                      |     2 |      1 |     0 | low      |
| D4  | "Created" and "Last modified" date columns are left-aligned instead of right-aligned                             | apps/site/WhatsNew.tsx:43 (WhatsNew columns)                                                                 |     4 |      2 |     0 | low      |
| D5  | ageOf calls a future-dated timestamp "today"                                                                     | apps/site/isoDay.ts:19 (ageOf)                                                                               |     4 |      1 |     1 | low      |
