# text-tools: saturation

Repeated blind reviews of the area `text-tools` (34 files, 2312 lines) at the frozen commit
`568f19b0a5`, with no fixes between them, from `codex`, `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.29, or 40 occasions have run.
Stopped: D11 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.34. `skulkr scour report text-tools` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        2 |   2 |        2 |   2 |   0 |          – |      – |        – | $0.23 |    $0.11 |     0.1 |
|   2 | claude |        4 |   4 |        6 |   6 |   0 |       13.5 |    7.5 |    71.4% | $1.39 |    $0.27 |     2.7 |
|   3 | claude |        5 |   1 |        6 |   3 |   3 |        7.0 |    1.0 |    16.7% | $0.75 |    $0.39 |     2.3 |
|   4 | claude |        4 |   2 |        8 |   4 |   3 |       10.0 |    2.0 |    20.5% | $1.10 |    $0.43 |     3.3 |
|   5 | claude |        4 |   0 |        8 |   3 |   2 |        9.8 |    1.8 |    13.2% | $0.94 |    $0.55 |     3.2 |
|   6 | codex  |        1 |   1 |        9 |   4 |   2 |       12.3 |    3.3 |    18.5% | $0.15 |    $0.51 |     0.1 |
|   7 | codex  |       10 |   9 |       18 |  13 |   2 |       54.2 |   36.2 |    45.8% | $0.46 |    $0.28 |     2.1 |
|   8 | codex  |        7 |   3 |       21 |  13 |   5 |       35.8 |   14.8 |    35.5% | $0.50 |    $0.26 |     2.3 |
|   9 | codex  |        9 |   3 |       24 |  12 |   8 |       32.0 |    8.0 |    25.1% | $0.49 |    $0.25 |     2.3 |
|  10 | codex  |        8 |   0 |       24 |  10 |   6 |       31.5 |    7.5 |    18.4% | $0.39 |    $0.27 |     1.7 |
|  11 | codex  |        8 |   0 |       24 |   9 |   6 |       30.1 |    6.1 |    14.4% | $0.41 |    $0.28 |     2.3 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         6 |       16 |       19.8 |    3.8 |    12.5% |       – |
| all sources    | Chao2     |        11 |       24 |       11.0 |  108.0 |    81.8% |       – |
| codex × claude | Chapman   |         – |       24 |      132.0 |  108.0 |        – |       0 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                                                 | where                                                                              | first | codex | claude | severity |
|-----|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------------|------:|------:|-------:|----------|
| D1  | An open edit survives a scene swap and its commit writes the old overlay's text and runs into a same-ID unlocked node in the replacement scene                                                         | packages/text-tools/src/editor/useSceneTextEdit.ts:278                             |     1 |     1 |      0 | medium   |
| D2  | Replacing the first character of a styled run takes the left run's style at the boundary, so the bold run's replacement comes out plain                                                                | packages/text-tools/src/node/properties.ts:131 (respellRuns)                       |     1 |     1 |      0 | low      |
| D3  | A text node with a background (sticky note) disappears entirely, background included, below 3 px font size because the ladder's `none` rung draws nothing                                              | packages/text-tools/src/node/textLadder.ts:83 (TEXT_LADDER, none rung)             |     2 |     0 |      2 | medium   |
| D4  | Passing `style` to the sticky tool replaces the defaults, so the note loses its default wrap and centering                                                                                             | packages/text-tools/src/tools/sticky/stickyNode.ts:72 (stickyData)                 |     2 |     0 |      3 | medium   |
| D5  | The ladder picks a rung from the node-wide font size alone, so rich text with larger runs and shrink-to-fit text get the wrong rung                                                                    | packages/text-tools/src/node/textLadder.ts:39 (textFontSizeOf, TEXT_LADDER.sizeOf) |     2 |     0 |      4 | medium   |
| D6  | Greek bars always put `start` alignment on the left and `end` on the right, ignoring text direction, so RTL text is aligned the wrong way                                                              | packages/text-tools/src/node/textLadder.ts:66 (paintGreekText)                     |     2 |     0 |      3 | low      |
| D7  | A double-click on a text node's overflowing glyphs doesn't open the editor, though a single click there selects the node                                                                               | packages/text-tools/src/editor/textHitAt.ts:79 (textHitAt)                         |     3 |     5 |      1 | medium   |
| D8  | Greek bars ignore `wrap`, so a wrapping node (every sticky note) draws one bar per paragraph in the wrong place instead of per wrapped line                                                            | packages/text-tools/src/node/textLadder.ts:47 (paintGreekText)                     |     4 |     0 |      2 | medium   |
| D9  | `editEffectText` opens the text of any text-on-path effect clicked during path edit, not only the effect over the path being edited                                                                    | packages/text-tools/src/actions/editEffectText.ts:12 (textUnder)                   |     4 |     0 |      1 | low      |
| D10 | The text detail ladder ignores a run's relative fontScale, so a run enlarged with a relative size stays hidden or draws as a placeholder bar at a zoom where its glyphs meet the full-detail threshold | packages/text-tools/src/node/textLadder.ts:36                                      |     6 |     2 |      0 | medium   |
| D11 | Switching scenes during an open edit can delete an empty node in the replacement scene                                                                                                                 | packages/text-tools/src/editor/useSceneTextEdit.ts:257 (useSceneTextEditor)        |     7 |     5 |      0 | high     |
| D12 | Locking a node while it is being edited still allows draft writes to it                                                                                                                                | packages/text-tools/src/editor/sceneTextDrafts.ts:57 (sceneTextDrafts)             |     7 |     2 |      0 | medium   |
| D13 | Greek bars truncate text that visibly overflows its box, so zooming out cuts off the overflow's representation                                                                                         | packages/text-tools/src/node/textLadder.ts:68 (paintGreekText)                     |     7 |     4 |      0 | low      |
| D14 | An outline-only label gains a filled greek bar when zoomed out                                                                                                                                         | packages/text-tools/src/node/textLadder.ts:53 (paintGreekText)                     |     7 |     4 |      0 | medium   |
| D15 | Plain-text paste strips intentional trailing paragraphs                                                                                                                                                | packages/text-tools/src/ingest/textHandler.ts:41 (createTextHandler)               |     7 |     3 |      0 | low      |
| D16 | Clipped text reports drawn stroke bounds that extend beyond the clip                                                                                                                                   | packages/text-tools/src/node/textPainter.ts:175 (drawnBounds)                      |     7 |     4 |      0 | low      |
| D17 | The editing overlay leaves the node's greek text bars visible underneath                                                                                                                               | packages/text-tools/src/editor/editingDrawOne.ts:23 (withoutText)                  |     7 |     4 |      0 | medium   |
| D18 | The path-edit click action accepts effects whose item source is not text                                                                                                                               | packages/text-tools/src/actions/editEffectText.ts:19 (textUnder)                   |     7 |     1 |      0 | medium   |
| D19 | An open edit ignores a request to move the caret on the same node                                                                                                                                      | packages/text-tools/src/editor/useSceneTextEdit.ts:317 (useSceneTextEditor)        |     7 |     1 |      0 | low      |
| D20 | Blank space in an upper text node's box captures the edit gesture meant for text visible beneath it                                                                                                    | packages/text-tools/src/editor/textHitAt.ts:79 (textHitAt)                         |     8 |     2 |      0 | medium   |
| D21 | Hiding a node while it is being edited leaves its editing overlay visible and writable                                                                                                                 | packages/text-tools/src/editor/useSceneTextEdit.ts:276 (useSceneTextEditor)        |     8 |     1 |      0 | medium   |
| D22 | The documented double-click binding ID does not match the actual binding, so it cannot be used to address it                                                                                           | packages/text-tools/src/editor/useSceneTextEdit.ts:173 (useSceneTextEdit)          |     8 |     2 |      0 | low      |
| D23 | Greek text bars drop the first line's indentation                                                                                                                                                      | packages/text-tools/src/node/greekLines.ts:67 (wrappedLines)                       |     9 |     1 |      0 | low      |
| D24 | Text hit testing ignores ancestor clips, so it can open a child's text at a point outside its ancestor's clip                                                                                          | packages/text-tools/src/editor/textHitAt.ts:55 (textHitAt)                         |     9 |     1 |      0 | medium   |
| D25 | The editing overlay ignores ancestor clips, so opening the editor reveals text an ancestor clips                                                                                                       | packages/text-tools/src/editor/useSceneTextEdit.ts:284 (useSceneTextEditor)        |     9 |     1 |      0 | medium   |
