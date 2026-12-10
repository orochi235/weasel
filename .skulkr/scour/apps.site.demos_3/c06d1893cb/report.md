# apps.site.demos_3: saturation

Repeated blind reviews of the area `apps.site.demos_3` (28 files, 2068 lines) at the frozen commit
`c06d1893cb`, with no fixes between them, from `claude`, `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Not stopped yet. The next defect should cost about $1.41. `skulkr scour report apps.site.demos_3` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | claude |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $1.17 |    $1.17 |     2.4 |
|   2 | claude |        1 |   1 |        2 |   2 |   0 |        2.5 |    0.5 |    33.3% | $1.34 |    $1.25 |     2.8 |
|   3 | claude |        1 |   0 |        2 |   1 |   1 |        2.0 |    0.0 |    16.7% | $1.00 |    $1.75 |     2.3 |
|   4 | claude |        1 |   1 |        3 |   2 |   1 |        3.4 |    0.4 |    37.5% | $1.64 |    $1.71 |     3.2 |
|   5 | claude |        2 |   0 |        3 |   1 |   1 |        3.0 |    0.0 |    11.1% | $1.11 |    $2.08 |     2.5 |
|   6 | codex  |        1 |   1 |        4 |   2 |   1 |        4.4 |    0.4 |    23.8% | $0.22 |    $1.62 |     0.1 |
|   7 | codex  |        1 |   1 |        5 |   3 |   1 |        6.3 |    1.3 |    33.8% | $0.14 |    $1.32 |     0.1 |
|   8 | codex  |        1 |   0 |        5 |   2 |   2 |        5.9 |    0.9 |    17.3% | $0.14 |    $1.35 |     0.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| claude         | Chao2     |         5 |        3 |        3.0 |    0.0 |    11.1% |       – |
| codex          | Chao2     |         3 |        2 |        2.0 |    0.0 |    16.7% |       – |
| all sources    | Chao2     |         8 |        5 |        8.0 |    6.0 |    54.5% |       – |
| claude × codex | Chapman   |         – |        5 |       11.0 |    6.0 |        – |       0 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                          | where                                                                                                  | first | claude | codex | severity |
|-----|-------------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------------------------|------:|-------:|------:|----------|
| D1  | DitherDemo's view stays on whole dots only for the dpr it opened at                                                                             | apps/site/demos/DitherDemo.tsx:93 (DitherDemo, `useState(() => openingView(180, ratio))` / `pickGrid`) |     1 |      1 |     0 | low      |
| D2  | EffectsDemo's blur-radius readout grows from one digit to two (9 to 10), which shifts the Vignette checkbox beside it                           | apps/site/demos/EffectsDemo.tsx:94 (EffectsDemo)                                                       |     2 |      3 |     0 | low      |
| D3  | DownloadLink labels a 1024-byte unit "kB" (should be KiB, or divide by 1000)                                                                    | apps/site/demos/DownloadLink.tsx:14 (DownloadLink)                                                     |     4 |      2 |     0 | low      |
| D4  | Selection export crops to a rectangle computed before the export, so a selection moved during async preparation is clipped or omitted           | apps/site/demos/ExportDemo.tsx:54                                                                      |     6 |      0 |     2 | low      |
| D5  | Overlapping FontFallbackDemo instances restore a stale global fallback policy on unmount, leaving another instance's temporary policy in effect | apps/site/demos/FontFallbackDemo.tsx:67 (FontFallbackDemo)                                             |     7 |      0 |     1 | low      |
