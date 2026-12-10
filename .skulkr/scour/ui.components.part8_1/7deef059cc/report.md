# ui.components.part8_1: saturation

Repeated blind reviews of the area `ui.components.part8_1` (25 files, 1519 lines) at the frozen commit
`7deef059cc`, with no fixes between them, from `claude`, `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.17. `skulkr scour report ui.components.part8_1` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | claude |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.92 |    $0.92 |     1.7 |
|   2 | claude |        1 |   0 |        1 |   0 |   1 |        1.0 |    0.0 |     0.0% | $1.03 |    $1.94 |     2.7 |
|   3 | claude |        4 |   4 |        5 |   4 |   1 |        7.0 |    2.0 |    53.3% | $0.91 |    $0.57 |     2.4 |
|   4 | claude |        0 |   0 |        5 |   4 |   1 |        7.3 |    2.3 |    57.1% | $0.52 |    $0.67 |     1.7 |
|   5 | claude |        0 |   0 |        5 |   4 |   1 |        7.4 |    2.4 |    59.3% | $0.40 |    $0.75 |     1.2 |
|   6 | claude |        1 |   0 |        5 |   4 |   0 |       10.0 |    5.0 |    50.4% | $0.92 |    $0.94 |     2.4 |
|   7 | claude |        1 |   1 |        6 |   5 |   0 |       14.6 |    8.6 |    57.7% | $0.62 |    $0.88 |     1.6 |
|   8 | claude |        2 |   1 |        7 |   5 |   1 |       11.4 |    4.4 |    47.3% | $0.61 |    $0.85 |     1.4 |
|   9 | claude |        1 |   0 |        7 |   4 |   2 |       10.6 |    3.6 |    32.3% | $0.66 |    $0.94 |     1.6 |
|  10 | claude |        1 |   0 |        7 |   4 |   2 |       10.6 |    3.6 |    30.0% | $0.79 |    $1.05 |     1.6 |
|  11 | claude |        2 |   0 |        7 |   3 |   3 |        8.4 |    1.4 |    17.9% | $0.68 |    $1.15 |     1.5 |
|  12 | codex  |        1 |   1 |        8 |   4 |   3 |       10.4 |    2.4 |    23.5% | $0.01 |    $1.01 |     0.2 |
|  13 | codex  |       16 |  15 |       23 |  18 |   4 |       60.4 |   37.4 |    56.0% | $0.26 |    $0.36 |     2.2 |
|  14 | codex  |       18 |   2 |       25 |   6 |  17 |       26.0 |    1.0 |     8.5% | $0.35 |    $0.35 |     2.5 |
|  15 | codex  |       13 |   0 |       25 |   5 |   7 |       26.7 |    1.7 |     6.7% | $0.35 |    $0.36 |     2.0 |
|  16 | codex  |       17 |   3 |       28 |   8 |   5 |       34.0 |    6.0 |     9.3% | $0.35 |    $0.33 |     2.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| all sources    | Chao2     |        16 |       28 |       16.0 |   35.0 |    55.6% |       – |
| claude × codex | Chapman   |         – |       28 |       63.0 |   35.0 |        – |       2 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                  | where                                                                                                             | first | claude | codex | severity |
|-----|---------------------------------------------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------------------------------------------------------|------:|-------:|------:|----------|
| D1  | An open span's label is cut short of the strip's end, and vanishes entirely while the span is narrower than its padding                                 | packages/ui/src/components/SpanStrip/SpanStrip.module.css:63 (`.segment[data-open] > .label`)                     |     1 |      5 |     2 | medium   |
| D2  | Shortcut search matches only a key's first spelling, so `?` never finds the sheet's own Shift+/ binding                                                 | packages/ui/src/components/ShortcutSheet/sheetRows.ts:15 (keyNames)                                               |     3 |      1 |     2 | low      |
| D3  | A filled span with a NaN `fill` draws fully filled instead of empty                                                                                     | packages/ui/src/components/SpanStrip/SpanSegments.tsx:14 (place)                                                  |     3 |      2 |     0 | low      |
| D4  | A strip-layout Sequence scrolls but cannot be reached by keyboard when its cells hold nothing focusable                                                 | packages/ui/src/components/Sequence/Sequence.tsx:92 (Sequence)                                                    |     3 |      2 |     0 | low      |
| D5  | Playhead and seam lines are offset by their centering margin in a right-to-left page                                                                    | packages/ui/src/components/SpanStrip/SpanStrip.module.css:91 (.seam), :102 (.playhead), :150 (.stackHead::before) |     3 |      1 |     0 | low      |
| D6  | Stacked strips overlap the neighbor's border by half a pixel instead of one, so the shared line draws doubled                                           | packages/ui/src/components/SpanStrip/SpanStrip.module.css:137 (.row + .row > .strip)                              |     7 |      1 |     0 | low      |
| D7  | ShortcutSheet merges every unformattable shortcut into one chip, and a row with only such shortcuts shows neither keys nor "No key"                     | packages/ui/src/components/ShortcutSheet/ShortcutSheet.tsx:31 (distinctChips), :49 (Row)                          |     8 |      2 |     0 | low      |
| D8  | Caller-supplied span content mounts twice when the played layer is shown, so effects or data loading can run twice and fixed DOM IDs can be duplicated. | packages/ui/src/components/SpanStrip/SpanSegments.tsx:28 and :48                                                  |    12 |      0 |     5 | medium   |
| D9  | Sequence accepts a required column value without a column sweep                                                                                         | packages/ui/src/components/Sequence/Sequence.tsx:13 (SequenceProps)                                               |    13 |      0 |     4 | medium   |
| D10 | Editing a Sequence caption can reset the corresponding cell                                                                                             | packages/ui/src/components/Sequence/Sequence.tsx:90 (Sequence)                                                    |    13 |      0 |     4 | medium   |
| D11 | A capped Sequence grid can omit a whole column that fits                                                                                                | packages/ui/src/components/Sequence/Sequence.tsx:42 (gridSteps)                                                   |    13 |      0 |     1 | low      |
| D12 | Shortcut search drops the plus key from a displayed Mac chord                                                                                           | packages/ui/src/components/ShortcutSheet/sheetRows.ts:32 (queryKeys)                                              |    13 |      0 |     4 | medium   |
| D13 | Shortcut rows can clip keycaps and squeeze out the action name                                                                                          | packages/ui/src/components/ShortcutSheet/ShortcutSheet.module.css:100 (.keys)                                     |    13 |      0 |     4 | medium   |
| D14 | The ShortcutSheet story advertises an opener its demo cannot dispatch                                                                                   | packages/ui/src/components/ShortcutSheet/ShortcutSheet.stories.tsx:43 (Demo)                                      |    13 |      0 |     4 | medium   |
| D15 | Shortcut search misses the visible keymap path                                                                                                          | packages/ui/src/components/ShortcutSheet/sheetRows.ts:38 (rowMatches)                                             |    13 |      0 |     2 | low      |
| D16 | A null or empty SidebarPanel title leaves the fold button unnamed                                                                                       | packages/ui/src/components/SidebarPanel/SidebarPanel.tsx:76 (SidebarPanel)                                        |    13 |      0 |     3 | medium   |
| D17 | SidebarPanel stories show Hide buttons that do nothing                                                                                                  | packages/ui/src/components/SidebarPanel/SidebarPanel.stories.tsx:28 (Closeable)                                   |    13 |      0 |     4 | low      |
| D18 | Short spans paint wider than their duration                                                                                                             | packages/ui/src/components/SpanStrip/SpanStrip.module.css:37 (.segment)                                           |    13 |      0 |     4 | medium   |
| D19 | SpanStrip end seams disappear before reaching the end                                                                                                   | packages/ui/src/components/SpanStrip/SpanMarks.tsx:18 (SpanSeams)                                                 |    13 |      0 |     4 | low      |
| D20 | SpanStrip can choose nearly invisible text on a played fill                                                                                             | packages/ui/src/components/SpanStrip/SpanStrip.module.css:82 (.played > .segment)                                 |    13 |      0 |     1 | low      |
| D21 | The seekable SpanStrip story ignores changes to its at argument                                                                                         | packages/ui/src/components/SpanStrip/SpanStrip.stories.tsx:60 (Seeking)                                           |    13 |      0 |     4 | low      |
| D22 | Sequence grids can extend beyond their container with no local scroll                                                                                   | packages/ui/src/components/Sequence/Sequence.module.css:43 (.grid)                                                |    13 |      0 |     4 | medium   |
| D23 | A long stack lead can collapse the entire timeline column                                                                                               | packages/ui/src/components/SpanStrip/SpanStrip.module.css:118 (.stack)                                            |    13 |      0 |     2 | medium   |
| D24 | SidebarPanel header actions remain enabled when the panel's scope is disabled.                                                                          | packages/ui/src/components/SidebarPanel/SidebarPanel.tsx:98 (SidebarPanel)                                        |    14 |      0 |     3 | medium   |
| D25 | Repeated SpanStrip IDs can transfer custom content state to a different span.                                                                           | packages/ui/src/components/SpanStrip/SpanSegments.tsx:35 (spanKeys)                                               |    14 |      0 |     1 | medium   |
| D26 | Shortcut search can match a chord by combining keys from different strokes.                                                                             | packages/ui/src/components/ShortcutSheet/sheetRows.ts:19 (keyNames)                                               |    16 |      0 |     1 | low      |
| D27 | A narrow open span's label extends toward the wrong end of the strip in RTL.                                                                            | packages/ui/src/components/SpanStrip/SpanStrip.module.css:64 (.segment[data-open] > .label)                       |    16 |      0 |     1 | medium   |
| D28 | The Failed SpanStrip story renders the failed stage fully filled.                                                                                       | packages/ui/src/components/SpanStrip/SpanStrip.stories.tsx:24 (Failed)                                            |    16 |      0 |     1 | low      |
| D29 | Scale bar rule is wider than its calibrated length with default box sizing                                                                              | packages/ui/src/components/ScaleBar/ScaleBar.module.css:10 (.rule)                                                |     – |      0 |     0 | medium   |
