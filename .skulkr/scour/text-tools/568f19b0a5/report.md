# text-tools: saturation

Repeated blind reviews of the area `text-tools` (32 files, 2312 lines) at the frozen commit
`568f19b0a5`, with no fixes between them, from `codex`, `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.19, or 40 occasions have run.
Stopped: the next occasion's chance of a new finding is under 20% (17.8%). The next defect should cost about $1.43. `skulkr scour report text-tools` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        2 |   2 |        2 |   2 |   0 |          – |      – |        – | $0.23 |    $0.11 |     0.1 |
|   2 | claude |        4 |   4 |        6 |   6 |   0 |       13.5 |    7.5 |    71.4% | $1.39 |    $0.27 |     2.7 |
|   3 | claude |        5 |   1 |        7 |   4 |   3 |        8.8 |    1.8 |    22.9% | $0.75 |    $0.34 |     2.3 |
|   4 | claude |        4 |   2 |        9 |   5 |   3 |       12.1 |    3.1 |    25.5% | $1.10 |    $0.38 |     3.3 |
|   5 | claude |        4 |   0 |        9 |   4 |   2 |       12.2 |    3.2 |    17.8% | $0.94 |    $0.49 |     3.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         1 |        2 |          – |      – |        – |       – |
| claude         | Chao2     |         4 |        7 |        7.8 |    0.8 |     7.5% |       – |
| all sources    | Chao2     |         5 |        9 |        5.0 |    3.2 |    17.8% |       – |
| codex × claude | Chapman   |         – |        9 |       23.0 |   14.0 |        – |       0 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                    | where                                                                              | first | codex | claude | severity |
|-----|-----------------------------------------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------------|------:|------:|-------:|----------|
| D1  | An open edit survives a scene swap and its commit writes the old overlay's text and runs into a same-ID unlocked node in the replacement scene            | packages/text-tools/src/editor/useSceneTextEdit.ts:278                             |     1 |     1 |      0 | medium   |
| D2  | Replacing the first character of a styled run takes the left run's style at the boundary, so the bold run's replacement comes out plain                   | packages/text-tools/src/node/properties.ts:131 (respellRuns)                       |     1 |     1 |      0 | low      |
| D3  | A text node with a background (sticky note) disappears entirely, background included, below 3 px font size because the ladder's `none` rung draws nothing | packages/text-tools/src/node/textLadder.ts:83 (TEXT_LADDER, none rung)             |     2 |     0 |      2 | medium   |
| D4  | Passing `style` to the sticky tool replaces the defaults, so the note loses its default wrap and centering                                                | packages/text-tools/src/tools/sticky/stickyNode.ts:72 (stickyData)                 |     2 |     0 |      3 | medium   |
| D5  | The ladder picks a rung from the node-wide font size alone, so rich text with larger runs and shrink-to-fit text get the wrong rung                       | packages/text-tools/src/node/textLadder.ts:39 (textFontSizeOf, TEXT_LADDER.sizeOf) |     2 |     0 |      4 | medium   |
| D6  | Greek bars always put `start` alignment on the left and `end` on the right, ignoring text direction, so RTL text is aligned the wrong way                 | packages/text-tools/src/node/textLadder.ts:66 (paintGreekText)                     |     2 |     0 |      3 | low      |
| D7  | A double-click on a text node's overflowing glyphs doesn't open the editor, though a single click there selects the node                                  | packages/text-tools/src/editor/textHitAt.ts:79 (textHitAt)                         |     3 |     0 |      1 | medium   |
| D8  | Greek bars ignore `wrap`, so a wrapping node (every sticky note) draws one bar per paragraph in the wrong place instead of per wrapped line               | packages/text-tools/src/node/textLadder.ts:47 (paintGreekText)                     |     4 |     0 |      2 | medium   |
| D9  | `editEffectText` opens the text of any text-on-path effect clicked during path edit, not only the effect over the path being edited                       | packages/text-tools/src/actions/editEffectText.ts:12 (textUnder)                   |     4 |     0 |      1 | low      |
