# hud.menu.layout: saturation

Repeated blind reviews of the area `hud.menu.layout` (6 files, 651 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.26, or 40 occasions have run.
Stopped: the next defect would cost about $0.28, over the limit of $0.26 (4× the $0.07 going rate). The next defect should cost about $0.28. `skulkr scour report hud.menu.layout` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.01 |    $0.01 |     0.2 |
|   2 | codex  |        9 |   6 |        9 |   8 |   1 |       16.0 |    7.0 |    64.0% | $0.24 |    $0.03 |     1.6 |
|   3 | codex  |       11 |   3 |       12 |   4 |   7 |       12.8 |    0.8 |     6.9% | $0.24 |    $0.04 |     1.9 |
|   4 | codex  |       10 |   2 |       14 |   4 |   4 |       15.5 |    1.5 |     7.7% | $0.30 |    $0.06 |     2.1 |
|   5 | codex  |       11 |   1 |       16 |   3 |   6 |       16.6 |    0.6 |     3.6% | $0.33 |    $0.07 |     2.3 |
|   6 | codex  |        8 |   8 |       24 |  11 |   6 |       32.4 |    8.4 |    18.1% | $0.36 |    $0.06 |     1.4 |
|   7 | codex  |        9 |   3 |       27 |   8 |  12 |       29.3 |    2.3 |     9.0% | $0.36 |    $0.07 |     1.4 |
|   8 | codex  |        7 |   0 |       27 |   6 |   9 |       28.8 |    1.8 |     6.4% | $0.34 |    $0.08 |     1.4 |
|   9 | codex  |        8 |   0 |       27 |   6 |   6 |       29.7 |    2.7 |     6.5% | $0.37 |    $0.09 |     1.7 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         4 |       11 |       13.3 |    2.3 |     7.0% |       – |
| all sources | Chao2     |        17 |       33 |        9.0 |    3.3 |     7.2% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                         | where                                                                                                          | first | codex | severity |
|-----|--------------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Cached panel placement ignores canvasSize changes, leaving panels out of bounds after a canvas-only resize                     | packages/hud/src/menu/placePanels.ts:62                                                                        |     5 |     1 | medium   |
| D2  | A number row's value cell is a fixed 2 × rowHeight wide, so longer formatted values draw over the step chips                   | packages/hud/src/menu/valueRows.ts:19 (numberChips), packages/hud/src/menu/valueRows.ts:62 (numberCommands)    |     2 |     4 | medium   |
| D3  | ellipsize constructs Intl.Segmenter unguarded and throws where it is unavailable, unlike clusterStops' fallback                | packages/hud/src/menu/textWidth.ts:33 (ellipsize)                                                              |     2 |     4 | medium   |
| D4  | estimateWidth counts UTF-16 code units, so astral characters such as emoji count double in width estimates before a face loads | packages/hud/src/menu/textWidth.ts:5 (estimateWidth)                                                           |     – |     0 | low      |
| D5  | The HUD menu drops OpenMenu.side, so a menu opened under a button always opens below it                                        | packages/hud/src/menu/placePanels.ts:66 (createPlacer)                                                         |     – |     0 | medium   |
| D6  | On Apple platforms, a text row swallows Ctrl chords with non-letter keys such as Ctrl+Backspace and Ctrl+Left/Right            | packages/hud/src/menu/textEdit.ts:221 (editKey → ctrlEdit)                                                     |     – |     0 | low      |
| D7  | The first click into a text row lays out the text 3 px left of where it was drawn, so the caret lands off from the glyphs      | packages/hud/src/menu/valueRows.ts:94 (typedRight), with textCommands at packages/hud/src/menu/valueRows.ts:79 |     – |     0 | low      |
| D8  | Cmd/Ctrl+V, C and X in a HUD menu text row are swallowed, so paste, copy and cut never happen                                  | packages/hud/src/menu/textEdit.ts:212 (editKey), packages/hud/src/menu/menuWidget.ts:105 (menuKey)             |     – |     0 | medium   |
| D9  | Text insertion can leave the caret inside a newly joined grapheme, allowing a subsequent deletion to remove only part of it.   | packages/hud/src/menu/textEdit.ts (splice, clusterStep, editKey)                                               |     1 |     5 | medium   |
| D10 | Left and Right move the caret in the opposite visual direction in Hebrew text.                                                 | packages/hud/src/menu/textEdit.ts:140 (moveFor)                                                                |     2 |     4 | medium   |
| D11 | Text measurement counts invisible soft hyphens toward a label's width.                                                         | packages/hud/src/menu/textWidth.ts:18 (textWidth)                                                              |     2 |     2 | medium   |
| D12 | Trailing spaces shift the HUD caret away from the displayed text.                                                              | packages/hud/src/menu/typedLine.ts:49 (typedLine)                                                              |     2 |     3 | medium   |
| D13 | Caret and selection edges miss kerning adjustments inside a word.                                                              | packages/hud/src/menu/typedLine.ts:56 (typedLine)                                                              |     2 |     2 | low      |
| D14 | Clicking the start of a right-to-left run places the insertion point inside the run.                                           | packages/hud/src/menu/valueRows.ts:109 (caretAt)                                                               |     2 |     4 | medium   |
| D15 | A blank bounded number row shows an active minus chip that cannot step.                                                        | packages/hud/src/menu/valueRows.ts:56 (numberCommands)                                                         |     2 |     3 | medium   |
| D16 | HUD text widths ignore the glyph metrics of fallback fonts used by the renderer.                                               | packages/hud/src/menu/textWidth.ts:18 (textWidth)                                                              |     3 |     2 | medium   |
| D17 | HUD text widths omit changes to glyph advances caused by shaping.                                                              | packages/hud/src/menu/textWidth.ts:16 (textWidth)                                                              |     3 |     1 | medium   |
| D18 | Caret hit testing measures a quadratic amount of text when a user clicks in a long draft.                                      | packages/hud/src/menu/valueRows.ts:109 (caretAt)                                                               |     3 |     2 | low      |
| D19 | A single word-delete keystroke can erase an entire Chinese phrase.                                                             | packages/hud/src/menu/textEdit.ts:43 (wordStop)                                                                |     4 |     2 | medium   |
| D20 | Kerning can cause ellipsis truncation to skip the longest prefix that fits.                                                    | packages/hud/src/menu/textWidth.ts:36 (ellipsize)                                                              |     4 |     2 | low      |
| D21 | Bidi caret geometry loses kerning across an unbroken soft hyphen.                                                              | packages/hud/src/menu/typedLine.ts:23 (runsOf)                                                                 |     5 |     1 | low      |
| D22 | A text row's resting value is drawn unclipped and overruns its label once a longer value is committed                          | packages/hud/src/menu/valueRows.ts:76 (textCommands)                                                           |     – |     0 | medium   |
| D23 | Panel widths stay stale when the text engine changes                                                                           | packages/hud/src/menu/placePanels.ts:59 (createPlacer)                                                         |     6 |     4 | medium   |
| D24 | Remeasuring an open panel resets its scroll to the top                                                                         | packages/hud/src/menu/placePanels.ts:67 (createPlacer)                                                         |     6 |     3 | medium   |
| D25 | Extending a selection loses the anchor's bidi edge                                                                             | packages/hud/src/menu/textEdit.ts:174 (moveFor)                                                                |     6 |     4 | medium   |
| D26 | A disabled replacement row still accepts draft edits                                                                           | packages/hud/src/menu/textEdit.ts:300 (createTextEditor.follow)                                                |     6 |     4 | medium   |
| D27 | A wide menu places its trailing controls off the canvas                                                                        | packages/hud/src/menu/placePanels.ts:85 (createPlacer)                                                         |     6 |     3 | medium   |
| D28 | Pasting multiple lines breaks the one-line caret geometry                                                                      | packages/hud/src/menu/textEdit.ts:112 (insertText)                                                             |     6 |     1 | medium   |
| D29 | Trailing spaces can carry the edit caret off the right edge                                                                    | packages/hud/src/menu/valueRows.ts:147 (fieldLine)                                                             |     6 |     4 | medium   |
| D30 | Number cells are sized in a different locale from their displayed values                                                       | packages/hud/src/menu/valueRows.ts:30 (numberCell)                                                             |     6 |     4 | medium   |
| D31 | Moving the caret during an IME composition moves the composed text                                                             | packages/hud/src/menu/textEdit.ts:291 (createTextEditor.place)                                                 |     7 |     1 | medium   |
| D32 | A right-to-left value with trailing spaces shifts when its row enters edit mode                                                | packages/hud/src/menu/valueRows.ts:143 (fieldLine)                                                             |     7 |     1 | low      |
| D33 | Ellipsizing a number value switches away from the HUD's custom text measurement                                                | packages/hud/src/menu/valueRows.ts:96 (numberCommands)                                                         |     7 |     3 | medium   |
