# p-touch: saturation

Repeated blind reviews of the area `p-touch` (11 files, 1020 lines) at the frozen commit
`6be7338b8b`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D8 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.18. `skulkr scour report p-touch` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.16 |    $0.16 |     0.1 |
|   2 | codex  |        1 |   1 |        2 |   2 |   0 |        2.5 |    0.5 |    33.3% | $0.14 |    $0.15 |     0.1 |
|   3 | codex  |        6 |   6 |        8 |   8 |   0 |       26.7 |   18.7 |    87.5% | $0.30 |    $0.08 |     1.2 |
|   4 | codex  |        5 |   2 |       10 |   7 |   3 |       16.1 |    6.1 |    41.9% | $0.35 |    $0.10 |     1.6 |
|   5 | codex  |        6 |   4 |       14 |   9 |   4 |       22.1 |    8.1 |    36.8% | $0.37 |    $0.09 |     1.7 |
|   6 | codex  |        5 |   1 |       15 |   8 |   3 |       23.9 |    8.9 |    25.8% | $0.33 |    $0.11 |     1.3 |
|   7 | codex  |        6 |   1 |       16 |   8 |   3 |       25.1 |    9.1 |    20.9% | $0.40 |    $0.13 |     1.9 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         6 |       15 |       21.8 |    6.8 |    18.1% |       – |
| all sources | Chao2     |         7 |       16 |        7.0 |    9.1 |    20.9% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                                  | where                                                   | first | codex | severity |
|-----|-----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------|------:|------:|----------|
| D1  | Destination-dependent group composites rasterize onto a clear target in a separate run, so they never erase preceding native LBX objects and no skip reason is given                    | packages/p-touch/src/lbx/writeLbx.ts:145                |     1 |     1 | medium   |
| D2  | Groups with a non-default composite mode are rasterized onto a clear raster without the earlier editable objects as backdrop, so blends in the exported LBX label differ from the scene | packages/p-touch/src/lbx/writeLbx.ts:145                |     2 |     2 | medium   |
| D3  | Native strokes ignore the scene export's screen scale                                                                                                                                   | packages/p-touch/src/lbx/style.ts:78 (plainStroke)      |     3 |     1 | medium   |
| D4  | An eraser cannot erase earlier native objects                                                                                                                                           | packages/p-touch/src/lbx/writeLbx.ts:138 (collect)      |     3 |     2 | medium   |
| D5  | Rounded raster dimensions can extend an auto-length label past its requested length                                                                                                     | packages/p-touch/src/lbx/writeLbx.ts:226 (rasterObject) |     3 |     4 | medium   |
| D6  | A carried butt-capped line can disappear inside a rectangular clip                                                                                                                      | packages/p-touch/src/lbx/shapes.ts:105 (inkBox)         |     3 |     4 | medium   |
| D7  | Fully hidden paint can be reported as omitted content                                                                                                                                   | packages/p-touch/src/lbx/writeLbx.ts:176 (collect)      |     3 |     4 | low      |
| D8  | Text round-trip comparison discards the generated vertical alignment                                                                                                                    | packages/p-touch/src/pbt.fixture.ts:114 (shape)         |     3 |     5 | low      |
| D9  | One out-of-bounds carried object drops the other carried objects                                                                                                                        | packages/p-touch/src/lbx/writeLbx.ts:151 (collect)      |     4 |     1 | medium   |
| D10 | Carried lines with a taller pen can escape a clip                                                                                                                                       | packages/p-touch/src/lbx/shapes.ts:98 (inkBox)          |     4 |     2 | medium   |
| D11 | Fixed-length export sends rectangles crossing the leading edge through the raster-only path instead of keeping them native                                                              | packages/p-touch/src/lbx/writeLbx.ts:185 (collect)      |     5 |     1 | medium   |
| D12 | A carrier's own group transform and opacity are ignored                                                                                                                                 | packages/p-touch/src/lbx/writeLbx.ts:144 (collect)      |     5 |     1 | low      |
| D13 | An explicit default trim turns a fully drawn stroke into a raster requirement                                                                                                           | packages/p-touch/src/lbx/coverage.ts:17 (STROKE)        |     5 |     1 | low      |
| D14 | The text round-trip comparator drops strikeout, so a lost or changed strikeout goes unnoticed                                                                                           | packages/p-touch/src/pbt.fixture.ts:111 (shape)         |     5 |     3 | low      |
| D15 | The property-test round-trip projection drops rectangle fields, so a lost or changed rectangle property goes unnoticed                                                                  | packages/p-touch/src/pbt.fixture.ts:108 (shape)         |     6 |     1 | low      |
| D16 | The printable band can extend beyond the scene's tape when the printer has a different cassette                                                                                         | packages/p-touch/src/render.ts:25 (printableBand)       |     7 |     1 | medium   |
