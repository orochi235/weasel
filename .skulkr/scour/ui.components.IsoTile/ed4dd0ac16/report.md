# ui.components.IsoTile: saturation

Repeated blind reviews of the area `ui.components.IsoTile` (18 files, 532 lines) at the frozen commit
`ed4dd0ac16`, with no fixes between them, from `codex`, `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.35, or 40 occasions have run.
Stopped: the next defect would cost about $0.42, over the limit of $0.35 (4× the $0.09 going rate). The next defect should cost about $0.42. `skulkr scour report ui.components.IsoTile` rewrites this file from the ledger.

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
|   6 | codex  |        8 |   8 |       18 |  13 |   2 |       53.2 |   35.2 |    42.2% | $0.26 |    $0.15 |     1.0 |
|   7 | codex  |        9 |   4 |       22 |  12 |   7 |       30.8 |    8.8 |    26.4% | $0.26 |    $0.13 |     1.0 |
|   8 | codex  |        8 |   1 |       23 |  11 |   4 |       36.2 |   13.2 |    21.7% | $0.25 |    $0.14 |     1.0 |
|   9 | codex  |        8 |   2 |       25 |  11 |   6 |       34.0 |    9.0 |    17.9% | $0.25 |    $0.14 |     1.1 |
|  10 | codex  |        5 |   0 |       25 |  10 |   7 |       31.4 |    6.4 |    14.4% | $0.26 |    $0.15 |     1.2 |
|  11 | codex  |       11 |  11 |       36 |  21 |   7 |       64.6 |   28.6 |    27.7% | $0.36 |    $0.11 |     2.2 |
|  12 | codex  |        7 |   0 |       36 |  14 |  14 |       42.4 |    6.4 |    15.2% | $0.30 |    $0.12 |     1.6 |
|  13 | codex  |        8 |   0 |       36 |  12 |  10 |       42.6 |    6.6 |    12.3% | $0.30 |    $0.13 |     1.8 |
|  14 | codex  |        7 |   1 |       37 |  13 |  10 |       44.8 |    7.8 |    12.5% | $0.32 |    $0.14 |     1.7 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         4 |       12 |       13.1 |    1.1 |     5.5% |       – |
| all sources    | Chao2     |        14 |       37 |       14.0 |   72.0 |    66.1% |       – |
| codex × claude | Chapman   |         – |       37 |      109.0 |   72.0 |        – |       2 |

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
| D11 | A tile that stops being pickable while focused leaves its key traced                                                                                  | packages/ui/src/components/IsoTile/IsoTile.tsx:66 (IsoTile)                                                                                    |     6 |     5 |      0 | medium   |
| D12 | A tile activates on keystrokes that come from its interactive descendants                                                                             | packages/ui/src/components/IsoTile/IsoTile.tsx:61 (IsoTile)                                                                                    |     6 |     1 |      0 | low      |
| D13 | Trace callbacks fire even when the effective traced key has not changed                                                                               | packages/ui/src/components/IsoTile/useTrace.ts:20 (useTrace)                                                                                   |     6 |     5 |      0 | low      |
| D14 | Shelf layout changes remount tiles, discarding keyboard focus                                                                                         | packages/ui/src/components/IsoTile/TileShelf.tsx:61 (TileShelf)                                                                                |     6 |     5 |      0 | medium   |
| D15 | Shelf labels can still overlap despite the space reserved for them                                                                                    | packages/ui/src/components/IsoTile/tileShelfLayout.ts:32 (shelfLayoutFor)                                                                      |     6 |     5 |      0 | medium   |
| D16 | The trailing stack label starts inside the axis when the axis is extended                                                                             | packages/ui/src/components/IsoTile/tileStacksLayout.ts:28 (stacksLayoutFor)                                                                    |     6 |     2 |      0 | low      |
| D17 | Explicit ticks can render outside the chart's span and width                                                                                          | packages/ui/src/components/IsoTile/TileStacks.tsx:63 (TileStacks)                                                                              |     6 |     1 |      0 | low      |
| D18 | In the Shared story, leaving a shared chart can erase a trace whose tile still has focus                                                              | packages/ui/src/components/IsoTile/TileStacks.stories.tsx:42 (Shared)                                                                          |     6 |     4 |      0 | medium   |
| D19 | A removed tile can clear its replacement's focus trace                                                                                                | packages/ui/src/components/IsoTile/IsoTile.tsx:86 (useHeldUntilUnmount)                                                                        |     7 |     2 |      0 | medium   |
| D20 | A stack tile loses keyboard focus when another item is inserted below it                                                                              | packages/ui/src/components/IsoTile/TileStacks.tsx:70 (TileStacks)                                                                              |     7 |     2 |      0 | medium   |
| D21 | Switching from a controlled to an uncontrolled trace can resurrect an old key                                                                         | packages/ui/src/components/IsoTile/useTrace.ts:19 (useTrace)                                                                                   |     7 |     2 |      0 | low      |
| D22 | An empty chart loses its SVG drawing area                                                                                                             | packages/ui/src/components/IsoTile/tileStacksLayout.ts:38 (stacksLayoutFor)                                                                    |     7 |     1 |      0 | low      |
| D23 | A standalone pickable tile can render as a button with no accessible name                                                                             | packages/ui/src/components/IsoTile/IsoTile.tsx:64 (IsoTile)                                                                                    |     8 |     2 |      0 | medium   |
| D24 | A trace shared between charts can clear while another chart is still hovered                                                                          | packages/ui/src/components/IsoTile/useTrace.ts:20 (useTrace)                                                                                   |     9 |     1 |      0 | medium   |
| D25 | In right-to-left layouts the trailing label can extend back over the stacks                                                                           | packages/ui/src/components/IsoTile/TileStacks.module.css:26 (.trailing)                                                                        |     9 |     1 |      0 | medium   |
| D26 | A tile reports its own focus when a child control inside it receives focus                                                                            | packages/ui/src/components/IsoTile/IsoTile.tsx:80 (IsoTile)                                                                                    |    11 |     4 |      0 | medium   |
| D27 | One pointer leaving a tile clears its hover trace while another pointer is still hovering it                                                          | packages/ui/src/components/IsoTile/TracedTile.tsx:31 (TracedTile)                                                                              |    11 |     4 |      0 | medium   |
| D28 | A pickable chart tile with an empty title loses its accessible name                                                                                   | packages/ui/src/components/IsoTile/TracedTile.tsx:36 (TracedTile)                                                                              |    11 |     2 |      0 | medium   |
| D29 | Increasing the shelf label font size lets labels overlap the tiles                                                                                    | packages/ui/src/components/IsoTile/TileShelf.tsx:66 (TileShelf)                                                                                |    11 |     1 |      0 | medium   |
| D30 | Replacing the trace object while a tile is hovered can leave onTrace having last reported null                                                        | packages/ui/src/components/IsoTile/useTrace.ts:27 (useTrace)                                                                                   |    11 |     4 |      0 | medium   |
| D31 | Synchronously removing a hovered tile from within onTrace can strand its claim, leaving its key traced                                                | packages/ui/src/components/IsoTile/TracedTile.tsx:27 (TracedTile)                                                                              |    11 |     4 |      0 | medium   |
| D32 | A nested trace change back to the same key can notify a subscriber twice                                                                              | packages/ui/src/components/IsoTile/tileTrace.ts:29 (createTileTrace)                                                                           |    11 |     4 |      0 | medium   |
| D33 | Unsubscribing during a trace notification still lets the removed listener run                                                                         | packages/ui/src/components/IsoTile/tileTrace.ts:29 (createTileTrace)                                                                           |    11 |     4 |      0 | low      |
| D34 | Combining regular ticks with a milestone tick can draw the same label twice                                                                           | packages/ui/src/components/IsoTile/tileStacksLayout.ts:22 (ticksFor)                                                                           |    11 |     2 |      0 | low      |
| D35 | Clicking a child control inside shadow DOM also picks the tile                                                                                        | packages/ui/src/components/IsoTile/IsoTile.tsx:72 (IsoTile)                                                                                    |    11 |     2 |      0 | low      |
| D36 | Releasing a trace can overwrite a new claim made during the release notification                                                                      | packages/ui/src/components/IsoTile/TracedTile.tsx:32 (TracedTile)                                                                              |    11 |     1 |      0 | low      |
| D37 | Repeated tick positions can leave an obsolete label after a tick update                                                                               | packages/ui/src/components/IsoTile/TileStacks.tsx:60 (TileStacks)                                                                              |    14 |     1 |      0 | low      |
