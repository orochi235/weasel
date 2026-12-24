# text-dom.session: saturation

Repeated blind reviews of the area `text-dom.session` (11 files, 842 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.26, or 40 occasions have run.
Stopped: D30 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.21. `skulkr scour report text-dom.session` rewrites this file from the ledger.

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
|   7 | codex  |        0 |   0 |       22 |   9 |   5 |       28.9 |    6.9 |    14.1% | $0.00 |    $0.07 |     0.0 |
|   8 | codex  |        6 |   6 |       28 |  15 |   5 |       47.7 |   19.7 |    22.8% | $0.46 |    $0.07 |     2.3 |
|   9 | codex  |        7 |   4 |       32 |  16 |   8 |       46.2 |   14.2 |    21.2% | $0.45 |    $0.08 |     2.1 |
|  10 | codex  |        6 |   4 |       36 |  19 |   8 |       56.3 |   20.3 |    23.8% | $0.41 |    $0.08 |     1.5 |
|  11 | codex  |        5 |   0 |       36 |  17 |   8 |       52.4 |   16.4 |    19.9% | $0.40 |    $0.09 |     1.9 |
|  12 | codex  |        5 |   2 |       38 |  18 |   9 |       54.5 |   16.5 |    19.9% | $0.43 |    $0.10 |     1.9 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         6 |       16 |       24.4 |    8.4 |    26.4% |       – |
| all sources | Chao2     |        27 |       44 |       12.0 |   21.2 |    23.3% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                | where                                                                             | first | codex | severity |
|-----|---------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Opening an editor in another document can apply the initial caret or select-all range to the wrong window's selection.                | packages/text-dom/src/editOverlay.ts:89                                           |     1 |     2 | medium   |
| D2  | A line ending in a BR before a block acquires an extra newline.                                                                       | packages/text-dom/src/domRuns.ts:52 (domToRuns)                                   |     2 |     2 | medium   |
| D3  | Text after a block is merged into the block's last line.                                                                              | packages/text-dom/src/domRuns.ts:52 (domToRuns)                                   |     2 |     5 | medium   |
| D4  | A styled descendant inside a break stand-in loses its style.                                                                          | packages/text-dom/src/domRuns.ts:47 (domToRuns)                                   |     2 |     1 | low      |
| D5  | The old commit closes an edit opened by its change callback.                                                                          | packages/text-dom/src/editEnd.ts:41 (useEditEnd)                                  |     2 |     5 | medium   |
| D6  | A cancelled edit can be carried into a fresh session on the same node.                                                                | packages/text-dom/src/overlayCarry.ts:49 (stashCarry)                             |     2 |     5 | medium   |
| D7  | Caret offsets skip formatted text in an iframe's DOM.                                                                                 | packages/text-dom/src/domOffsets.ts:30 (overlayPieces)                            |     2 |     4 | medium   |
| D8  | A font replacement leaves the overlay using its old CSS baseline.                                                                     | packages/text-dom/src/overlayBaseline.ts:32 (cssBaseline)                         |     2 |     5 | medium   |
| D9  | The font hold overlooks loading CSS web fonts.                                                                                        | packages/text-dom/src/editOverlay.ts:64 (openEditOverlay)                         |     2 |     1 | medium   |
| D10 | A block inside a break stand-in yields different text offsets depending on the reader.                                                | packages/text-dom/src/overlayBreaks.ts:16 (restoreBreak)                          |     2 |     5 | low      |
| D11 | Overlay runs with their own size lose the authored baseline shift.                                                                    | packages/text-dom/src/domRuns.ts:143 (runsToDom)                                  |     3 |     2 | medium   |
| D12 | A zero-width space typed before a line separator can swap places with it.                                                             | packages/text-dom/src/overlayBreaks.ts:22 (restoreBreak)                          |     3 |     1 | low      |
| D13 | A wrapped hard-break placeholder commits as an ordinary line feed.                                                                    | packages/text-dom/src/overlayBreaks.ts:22 (restoreBreak)                          |     4 |     3 | medium   |
| D14 | A failed host write makes the current edit impossible to retry.                                                                       | packages/text-dom/src/editEnd.ts:38 (useEditEnd)                                  |     4 |     1 | medium   |
| D15 | An empty contenteditable block adds an extra blank line.                                                                              | packages/text-dom/src/domRuns.ts:43 (domToRuns)                                   |     4 |     3 | medium   |
| D16 | A blur from the old overlay can close the newly started edit.                                                                         | packages/text-dom/src/editEnd.ts:39 (useEditEnd)                                  |     4 |     1 | medium   |
| D17 | An inherited font family can display the wrong face for a styled run.                                                                 | packages/text-dom/src/domRuns.ts:118 (runsToDom)                                  |     4 |     2 | low      |
| D18 | An inherited absolute font-size override defeats a nested percentage font size.                                                       | packages/text-dom/src/domRuns.ts:55 (domToRuns)                                   |     5 |     1 | medium   |
| D19 | Moving a clipped edit to another container resets its scroll position.                                                                | packages/text-dom/src/overlayCarry.ts:54 (stashCarry)                             |     5 |     1 | low      |
| D20 | Pending font loads retain closed overlays past their hold timeout.                                                                    | packages/text-dom/src/editOverlay.ts:83 (openEditOverlay)                         |     5 |     2 | low      |
| D21 | Run font scaling compounds the node's script factor.                                                                                  | packages/text-dom/src/domRuns.ts:116 (runsToDom)                                  |     5 |     1 | medium   |
| D22 | Solid run paints ignore their opacity in the editable preview.                                                                        | packages/text-dom/src/domRuns.ts:123 (runsToDom)                                  |     5 |     1 | low      |
| D23 | A lone CR left by an edit stays raw text in the overlay, so the overlay stops breaking where the canvas breaks                        | packages/text-dom/src/domRuns.ts:357 (normalizeSmallCaps / normalizeText)         |     – |     0 | low      |
| D24 | A run's script (super/subscript) is drawn full size in the overlay while the canvas shrinks it                                        | packages/text-dom/src/domRuns.ts:228 (runsToDom)                                  |     – |     0 | medium   |
| D25 | A CR kept before an LF draws as a space in the overlay, though the comment says it draws nothing                                      | packages/text-dom/src/domRuns.ts:57 (appendOverlayText)                           |     – |     0 | low      |
| D26 | Node-level small-caps text that the browser types outside a run span is never split into small-caps pieces                            | packages/text-dom/src/domRuns.ts:355 (normalizeSmallCaps, `visit` non-run branch) |     – |     0 | low      |
| D27 | A line break typed at the start of a break stand-in trades places with the stand-in's own break                                       | packages/text-dom/src/domRuns.ts:44 (restoreBreak)                                |     – |     0 | low      |
| D28 | A <br> nested inside a break stand-in is dropped by textContent serialization, so the offsets and the serialized runs disagree by one | packages/text-dom/src/domRuns.ts:77 (domToRuns)                                   |     – |     0 | medium   |
| D29 | A moved edit loses the overlay's caret-holder marker                                                                                  | packages/text-dom/src/editOverlay.ts:63 (openEditOverlay)                         |     8 |     4 | medium   |
| D30 | A second document can reuse the first document's font baseline                                                                        | packages/text-dom/src/overlayBaseline.ts:51 (cssBaseline)                         |     8 |     5 | medium   |
| D31 | A blur during a write can close the edit before the write succeeds                                                                    | packages/text-dom/src/editEnd.ts:48 (useEditEnd)                                  |     8 |     3 | medium   |
| D32 | An inherited script uses the node face's metrics even for a run in a different face                                                   | packages/text-dom/src/domRuns.ts:137 (runsToDom)                                  |     8 |     2 | medium   |
| D33 | Registered outline faces used by the overlay are missing in an iframe                                                                 | packages/text-dom/src/domRuns.ts:158 (writeFace)                                  |     8 |     1 | medium   |
| D34 | A saved text-node offset can read beyond the overlay's text after a deletion                                                          | packages/text-dom/src/domOffsets.ts:98 (domPositionToCharOffset)                  |     8 |     1 | low      |
| D35 | A run's empty language override inherits the node's language in the editor                                                            | packages/text-dom/src/domRuns.ts:128 (runsToDom)                                  |     9 |     2 | medium   |
| D36 | A migrated edit takes focus from an active editor control                                                                             | packages/text-dom/src/editOverlay.ts:94 (openEditOverlay)                         |     9 |     2 | medium   |
| D37 | Two spellings of an unfilled run show different colors while editing                                                                  | packages/text-dom/src/domRuns.ts:125 (runsToDom)                                  |     9 |     1 | low      |
| D38 | An offset inside a multi-unit small-caps stand-in comes back as the end                                                               | packages/text-dom/src/domOffsets.ts:35 (textPosition)                             |     9 |     2 | low      |
| D39 | A failed commit can restore a draft after its callback cancelled the edit                                                             | packages/text-dom/src/editEnd.ts:55 (commit)                                      |    10 |     1 | low      |
| D40 | Opening the editor can display a split emoji as two replacement glyphs                                                                | packages/text-dom/src/domRuns.ts:84 (runsToDom)                                   |    10 |     1 | low      |
| D41 | An opening placement error leaves mounted editor elements behind                                                                      | packages/text-dom/src/editOverlay.ts:68 (openEditOverlay)                         |    10 |     1 | medium   |
| D42 | Unregistering a loaded font can leave its baseline cached                                                                             | packages/text-dom/src/overlayBaseline.ts:35 (baselinesSettled)                    |    10 |     1 | low      |
| D43 | A zero-width space typed beside a standalone CR can be mistaken for the CR placeholder                                                | packages/text-dom/src/overlayBreaks.ts:38 (appendOverlayText)                     |    12 |     1 | low      |
| D44 | An onEnd callback can cause an onStart notification for a session that is already closed                                              | packages/text-dom/src/editSession.ts:25 (useEditingId)                            |    12 |     1 | low      |
