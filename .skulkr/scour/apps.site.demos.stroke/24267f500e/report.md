# apps.site.demos.stroke: saturation

Repeated blind reviews of the area `apps.site.demos.stroke` (9 files, 1017 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: fewer than 1 defect per thousand lines estimated unseen (0.63). The next defect should cost about $0.11. `skulkr scour report apps.site.demos.stroke` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.14 |    $0.14 |     0.1 |
|   2 | codex  |        1 |   0 |        1 |   0 |   1 |        1.0 |    0.0 |     0.0% | $0.14 |    $0.28 |     0.1 |
|   3 | codex  |        0 |   0 |        1 |   0 |   1 |        1.0 |    0.0 |     0.0% | $0.00 |    $0.28 |     0.0 |
|   4 | codex  |        8 |   8 |        9 |   8 |   1 |       19.5 |   10.5 |    73.8% | $0.36 |    $0.07 |     1.6 |
|   5 | codex  |        8 |   3 |       12 |   6 |   6 |       14.4 |    2.4 |    22.2% | $0.37 |    $0.08 |     1.6 |
|   6 | codex  |        6 |   0 |       12 |   3 |   6 |       12.6 |    0.6 |     6.9% | $0.37 |    $0.11 |     1.5 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         3 |       11 |       11.6 |    0.6 |     5.1% |       – |
| all sources | Chao2     |         7 |       12 |        6.0 |    0.6 |     7.5% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                                               | where                                                    | first | codex | severity |
|-----|------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------|------:|------:|----------|
| D1  | PDF export link keeps the last object URL after trim controls change (or a later write fails), so “Open the PDF” opens an export made with earlier settings and nothing shows which settings it used | apps/site/demos/StrokeTrimLabDemo.tsx:144                |     1 |     2 | low      |
| D2  | A long note expands the storage table past the demo                                                                                                                                                  | apps/site/demos/StorageDemo.module.css:22 (.table)       |     4 |     3 | low      |
| D3  | The streaming hint promises eviction above a count the demo can sustain                                                                                                                              | apps/site/demos/StreamingDemo.tsx:70 (StreamingDemo)     |     4 |     1 | low      |
| D4  | The ribbon's Taper control can overwrite another selected shape's anchor widths                                                                                                                      | apps/site/demos/StrokeAndFillDemo.tsx:201 (PaintPanel)   |     4 |     3 | medium   |
| D5  | Taper rebuilds widths for the original ribbon after its anchors change                                                                                                                               | apps/site/demos/StrokeAndFillDemo.tsx:201 (PaintPanel)   |     4 |     2 | medium   |
| D6  | Width does not resize the ribbon's body or the pencil trail                                                                                                                                          | apps/site/demos/StrokeAndFillDemo.tsx:257 (PaintPanel)   |     4 |     3 | medium   |
| D7  | The export sidebar can consume the entire trim canvas column                                                                                                                                         | apps/site/demos/StrokeTrimLabDemo.module.css:3 (.trial)  |     4 |     2 | medium   |
| D8  | Repeated PDF requests can leave an obsolete error beside a successful link                                                                                                                           | apps/site/demos/StrokeTrimLabDemo.tsx:132 (PdfExport)    |     4 |     1 | low      |
| D9  | The stroke outline stays on the old edge during a Girth drag                                                                                                                                         | apps/site/demos/StrokeWidthLabDemo.tsx:83 (outlineLayer) |     4 |     1 | medium   |
| D10 | The cell counter can stay one load behind the node counter                                                                                                                                           | apps/site/demos/StreamingDemo.tsx:52 (StreamingDemo)     |     5 |     2 | medium   |
| D11 | Overlapping PDF writes can leave an object URL unreleased                                                                                                                                            | apps/site/demos/StrokeTrimLabDemo.tsx:137 (PdfExport)    |     5 |     2 | low      |
| D12 | The stroke outline uses a grouped mark's local pose as its world pose, so it is drawn in the wrong place                                                                                             | apps/site/demos/StrokeWidthLabDemo.tsx:88 (outlineLayer) |     5 |     2 | medium   |
