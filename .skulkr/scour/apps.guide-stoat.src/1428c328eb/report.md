# apps.guide-stoat.src: saturation

Repeated blind reviews of the area `apps.guide-stoat.src` (8 files, 186 lines) at the frozen commit
`1428c328eb`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: the next defect would cost about $0.62, over the limit of $0.34 (4× the $0.08 going rate). The next defect should cost about $0.62. `skulkr scour report apps.guide-stoat.src` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        2 |   2 |        2 |   2 |   0 |          – |      – |        – | $0.20 |    $0.10 |     1.0 |
|   2 | codex  |        3 |   1 |        3 |   1 |   2 |        3.1 |    0.1 |     4.0% | $0.43 |    $0.21 |     1.1 |
|   3 | codex  |        2 |   0 |        3 |   1 |   0 |        3.0 |    0.0 |     0.0% | $0.35 |    $0.33 |     0.8 |
|   4 | codex  |        4 |   4 |        7 |   5 |   0 |       14.5 |    7.5 |    39.0% | $0.36 |    $0.19 |     1.3 |
|   5 | codex  |        3 |   0 |        7 |   2 |   3 |        7.5 |    0.5 |     8.2% | $0.33 |    $0.24 |     1.3 |
|   6 | codex  |        3 |   0 |        7 |   2 |   0 |        7.8 |    0.8 |     8.4% | $0.28 |    $0.28 |     0.9 |
|   7 | codex  |        2 |   0 |        7 |   2 |   0 |        7.9 |    0.9 |     7.9% | $0.29 |    $0.32 |     1.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         4 |        4 |        4.0 |    0.0 |     0.0% |       – |
| all sources | Chao2     |         7 |        7 |        7.0 |    0.9 |     7.9% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                             | where                                                                | first | codex | severity |
|-----|------------------------------------------------------------------------------------|----------------------------------------------------------------------|------:|------:|----------|
| D1  | A failed chapter import leaves the Stoat page blank                                | apps/guide-stoat/src/main.tsx:32 (StepPicker)                        |     1 |     3 | medium   |
| D2  | The chapter picker is clipped in a narrow viewport                                 | apps/guide-stoat/src/page.css:18 (.stoat-steps)                      |     1 |     3 | low      |
| D3  | Figures with common non-Latin labels depend on the viewer's fonts                  | apps/guide-stoat/src/figure/main.ts:15 (figure font setup)           |     2 |     1 | medium   |
| D4  | A failed figure font download still publishes a figure that depends on local fonts | apps/guide-stoat/src/figure/renderFigure.ts:50 (renderFigure)        |     4 |     4 | medium   |
| D5  | A stale chapter chunk leaves an embedded chapter stuck on its error screen         | apps/guide-stoat/src/main.tsx:23 (App)                               |     4 |     3 | medium   |
| D6  | Figure validation skips typographic spaces outside the embedded face               | apps/guide-stoat/src/figure/figureGlyphs.ts:11 (assertGlyphsCovered) |     4 |     4 | low      |
| D7  | Chapter error text fails normal-size contrast against the app surface              | apps/guide-stoat/src/page.css:32 (.stoat-step-error)                 |     4 |     1 | low      |
