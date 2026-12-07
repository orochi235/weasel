# text-dom.session: saturation

Repeated blind reviews of the area `text-dom.session` (11 files, 842 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.48, or 40 occasions have run.
Stopped: D3 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.15. `skulkr scour report text-dom.session` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.01 |    $0.01 |     0.1 |
|   2 | codex  |        9 |   9 |       10 |  10 |   0 |       32.5 |   22.5 |    81.8% | $0.25 |    $0.03 |     2.0 |
|   3 | codex  |        9 |   2 |       12 |   5 |   7 |       13.2 |    1.2 |    11.0% | $0.27 |    $0.04 |     1.8 |
|   4 | codex  |       11 |   5 |       17 |   9 |   3 |       27.1 |   10.1 |    24.5% | $0.34 |    $0.05 |     2.4 |
|   5 | codex  |       14 |   5 |       22 |  11 |   5 |       31.7 |    9.7 |    20.4% | $0.34 |    $0.06 |     2.5 |
|   6 | codex  |       10 |   0 |       22 |   9 |   5 |       28.8 |    6.8 |    13.6% | $0.29 |    $0.07 |     2.0 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| claude      | Chao2     |        14 |        0 |        0.0 |    0.0 |     0.0% |       – |
| codex       | Chao2     |         7 |       22 |       28.9 |    6.9 |    14.1% |       – |
| all sources | Chao2     |        21 |       22 |        6.0 |    7.7 |    15.8% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                 | where                                                     | first | codex | severity |
|-----|------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------|------:|------:|----------|
| D1  | Opening an editor in another document can apply the initial caret or select-all range to the wrong window's selection. | packages/text-dom/src/editOverlay.ts:89                   |     1 |     2 | medium   |
| D2  | A line ending in a BR before a block acquires an extra newline.                                                        | packages/text-dom/src/domRuns.ts:52 (domToRuns)           |     2 |     2 | medium   |
| D3  | Text after a block is merged into the block's last line.                                                               | packages/text-dom/src/domRuns.ts:52 (domToRuns)           |     2 |     5 | medium   |
| D4  | A styled descendant inside a break stand-in loses its style.                                                           | packages/text-dom/src/domRuns.ts:47 (domToRuns)           |     2 |     1 | low      |
| D5  | The old commit closes an edit opened by its change callback.                                                           | packages/text-dom/src/editEnd.ts:41 (useEditEnd)          |     2 |     5 | medium   |
| D6  | A cancelled edit can be carried into a fresh session on the same node.                                                 | packages/text-dom/src/overlayCarry.ts:49 (stashCarry)     |     2 |     5 | medium   |
| D7  | Caret offsets skip formatted text in an iframe's DOM.                                                                  | packages/text-dom/src/domOffsets.ts:30 (overlayPieces)    |     2 |     4 | medium   |
| D8  | A font replacement leaves the overlay using its old CSS baseline.                                                      | packages/text-dom/src/overlayBaseline.ts:32 (cssBaseline) |     2 |     5 | medium   |
| D9  | The font hold overlooks loading CSS web fonts.                                                                         | packages/text-dom/src/editOverlay.ts:64 (openEditOverlay) |     2 |     1 | medium   |
| D10 | A block inside a break stand-in yields different text offsets depending on the reader.                                 | packages/text-dom/src/overlayBreaks.ts:16 (restoreBreak)  |     2 |     5 | low      |
| D11 | Overlay runs with their own size lose the authored baseline shift.                                                     | packages/text-dom/src/domRuns.ts:143 (runsToDom)          |     3 |     2 | medium   |
| D12 | A zero-width space typed before a line separator can swap places with it.                                              | packages/text-dom/src/overlayBreaks.ts:22 (restoreBreak)  |     3 |     1 | low      |
| D13 | A wrapped hard-break placeholder commits as an ordinary line feed.                                                     | packages/text-dom/src/overlayBreaks.ts:22 (restoreBreak)  |     4 |     3 | medium   |
| D14 | A failed host write makes the current edit impossible to retry.                                                        | packages/text-dom/src/editEnd.ts:38 (useEditEnd)          |     4 |     1 | medium   |
| D15 | An empty contenteditable block adds an extra blank line.                                                               | packages/text-dom/src/domRuns.ts:43 (domToRuns)           |     4 |     3 | medium   |
| D16 | A blur from the old overlay can close the newly started edit.                                                          | packages/text-dom/src/editEnd.ts:39 (useEditEnd)          |     4 |     1 | medium   |
| D17 | An inherited font family can display the wrong face for a styled run.                                                  | packages/text-dom/src/domRuns.ts:118 (runsToDom)          |     4 |     2 | low      |
| D18 | An inherited absolute font-size override defeats a nested percentage font size.                                        | packages/text-dom/src/domRuns.ts:55 (domToRuns)           |     5 |     1 | medium   |
| D19 | Moving a clipped edit to another container resets its scroll position.                                                 | packages/text-dom/src/overlayCarry.ts:54 (stashCarry)     |     5 |     1 | low      |
| D20 | Pending font loads retain closed overlays past their hold timeout.                                                     | packages/text-dom/src/editOverlay.ts:83 (openEditOverlay) |     5 |     2 | low      |
| D21 | Run font scaling compounds the node's script factor.                                                                   | packages/text-dom/src/domRuns.ts:116 (runsToDom)          |     5 |     1 | medium   |
| D22 | Solid run paints ignore their opacity in the editable preview.                                                         | packages/text-dom/src/domRuns.ts:123 (runsToDom)          |     5 |     1 | low      |
