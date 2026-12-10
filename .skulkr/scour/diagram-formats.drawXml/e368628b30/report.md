# diagram-formats.drawXml: saturation

Repeated blind reviews of the area `diagram-formats.drawXml` (14 files, 1554 lines) at the frozen commit
`e368628b30`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.14. `skulkr scour report diagram-formats.drawXml` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        2 |   2 |        2 |   2 |   0 |          – |      – |        – | $0.16 |    $0.08 |     0.1 |
|   2 | codex  |        1 |   1 |        3 |   3 |   0 |        4.5 |    1.5 |    50.0% | $0.13 |    $0.10 |     0.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         2 |        3 |        4.5 |    1.5 |    50.0% |       – |
| all sources | Chao2     |         2 |        3 |        2.0 |    1.5 |    50.0% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                   | where                                                      | first | codex | severity |
|-----|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------|------:|------:|----------|
| D1  | Duplicate explicit cell IDs make both output vertices take the last vertex's origin, since pageCells resolves origins by the original ID; connectors resolve ambiguously | packages/diagram-formats/src/drawXml/cells.ts:89 (cellsOf) |     1 |     1 | medium   |
| D2  | Building the child index spreads the layer's whole existing child list for each shape, so import is quadratic in shapes per layer                                        | packages/diagram-formats/src/drawXml/pageCells.ts:88       |     1 |     1 | low      |
| D3  | Exported connector label fraction is measured along the node-center/waypoint line, ignoring explicit ports, so the label shifts on the exported connector                | packages/diagram-formats/src/drawXml/writeEdge.ts:75       |     2 |     1 | low      |
