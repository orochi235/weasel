# ui.components.IsoTile: saturation

Repeated blind reviews of the area `ui.components.IsoTile` (15 files, 532 lines) at the frozen commit
`ed4dd0ac16`, with no fixes between them, from `codex`, `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Stopped: D1 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.46. `skulkr scour report ui.components.IsoTile` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        2 |   2 |        2 |   2 |   0 |          – |      – |        – | $0.22 |    $0.11 |     0.2 |
|   2 | claude |        5 |   4 |        6 |   5 |   1 |        8.5 |    2.5 |    51.0% | $0.90 |    $0.19 |     1.8 |
|   3 | claude |        4 |   1 |        7 |   4 |   2 |        9.7 |    2.7 |    24.2% | $0.46 |    $0.23 |     1.6 |
|   4 | claude |        5 |   2 |        9 |   5 |   2 |       13.7 |    4.7 |    24.7% | $0.43 |    $0.22 |     1.2 |
|   5 | claude |        5 |   1 |       10 |   5 |   2 |       15.0 |    5.0 |    19.8% | $0.44 |    $0.24 |     1.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         1 |        2 |          – |      – |        – |       – |
| claude         | Chao2     |         4 |       10 |       15.6 |    5.6 |    28.4% |       – |
| all sources    | Chao2     |         5 |       10 |        5.0 |    5.0 |    19.8% |       – |
| codex × claude | Chapman   |         – |       10 |       10.0 |    0.0 |        – |       2 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                | where                                                                                                                                          | first | codex | claude | severity |
|-----|-------------------------------------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------------------------------------------------------------------------|------:|------:|-------:|----------|
| D1  | Ending a hover clears the shared trace key while a tile still has keyboard focus, dropping the focused tile's trace                                   | packages/ui/src/components/IsoTile/TileShelf.tsx:60, TileStacks.tsx:69                                                                         |     1 |     1 |      4 | medium   |
| D2  | Holding Space repeatedly invokes the pick handler on keyboard auto-repeat                                                                             | packages/ui/src/components/IsoTile/IsoTile.tsx:55                                                                                              |     1 |     1 |      1 | low      |
| D3  | A pickable tile with no title renders as a button with no accessible name                                                                             | packages/ui/src/components/IsoTile/IsoTile.tsx:59 (IsoTile)                                                                                    |     2 |     0 |      3 | medium   |
| D4  | The same key appearing twice in one column produces duplicate React keys                                                                              | packages/ui/src/components/IsoTile/TileStacks.tsx:65 (TileStacks)                                                                              |     2 |     0 |      1 | low      |
| D5  | Only the first tile carrying a traced key gets outlined; later tiles with that key do not                                                             | packages/ui/src/components/IsoTile/TileShelf.tsx:51 (TileShelf)                                                                                |     2 |     0 |      4 | low      |
| D6  | Shelf layout ignores label width, so labels overlap each other and overflow the SVG box                                                               | packages/ui/src/components/IsoTile/tileShelfLayout.ts:25 (shelfLayoutFor)                                                                      |     2 |     0 |      1 | low      |
| D7  | A tile that unmounts while hovered or focused leaves its key traced forever                                                                           | packages/ui/src/components/IsoTile/useTrace.ts:5 (useTrace)                                                                                    |     3 |     0 |      2 | medium   |
| D8  | In TileStacks, tiles drawn after a focused tile paint over most of its focus ring                                                                     | packages/ui/src/components/IsoTile/IsoTile.module.css:17 (.pickable:focus-visible .face), packages/ui/src/components/IsoTile/TileStacks.tsx:64 |     4 |     0 |      1 | low      |
| D9  | An empty shelf group still takes up layout space and its label is placed wrongly                                                                      | packages/ui/src/components/IsoTile/tileShelfLayout.ts:33 (shelfLayoutFor)                                                                      |     4 |     0 |      1 | low      |
| D10 | TileStacks sizes its chart and places its trailing label from pitch alone, ignoring tile width and depth, so tiles and label can overflow or misplace | packages/ui/src/components/IsoTile/tileStacksLayout.ts:25-34 (stacksLayoutFor)                                                                 |     5 |     0 |      1 | low      |
