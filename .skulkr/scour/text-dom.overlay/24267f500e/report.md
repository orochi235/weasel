# text-dom.overlay: saturation

Repeated blind reviews of the area `text-dom.overlay` (12 files, 770 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: the next defect would cost about $0.47, over the limit of $0.34 (4× the $0.08 going rate). The next defect should cost about $0.47. `skulkr scour report text-dom.overlay` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.16 |    $0.16 |     0.1 |
|   2 | codex  |        0 |   0 |        1 |   1 |   0 |        1.0 |    0.0 |     0.0% | $0.00 |    $0.16 |     0.0 |
|   3 | codex  |        9 |   9 |       10 |  10 |   0 |       40.0 |   30.0 |    90.0% | $0.40 |    $0.06 |     1.8 |
|   4 | codex  |        6 |   1 |       11 |   6 |   5 |       13.7 |    2.7 |    24.1% | $0.39 |    $0.09 |     1.7 |
|   5 | codex  |        5 |   0 |       11 |   4 |   4 |       12.6 |    1.6 |    12.7% | $0.33 |    $0.12 |     1.4 |
|   6 | codex  |        4 |   0 |       11 |   3 |   5 |       11.8 |    0.8 |     7.2% | $0.30 |    $0.14 |     1.0 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| claude      | Chao2     |        14 |        4 |        6.8 |    2.8 |    39.8% |       – |
| codex       | Chao2     |         7 |       12 |       13.4 |    1.4 |    10.9% |       – |
| all sources | Chao2     |        21 |       16 |        6.0 |    4.7 |    19.8% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                      | where                                                                                                                               | first | codex | severity |
|-----|-----------------------------------------------------------------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | The edit overlay reads the selection from, and listens on, the global document, so it stops responding when its container is in another document                            | packages/text-dom/src/overlayListeners.ts:75 (listenToOverlay), packages/text-dom/src/overlaySelection.ts:13 (readSelectionOffsets) |     – |     0 | low      |
| D2  | An unclipped overlay inherits the container's CSS direction, so direction 'auto' text with no strong character lays out RTL in an RTL page while the canvas lays it out LTR | packages/text-dom/src/overlayDirection.ts:17 (applyOverlayDirection)                                                                |     – |     0 | low      |
| D3  | A U+2028 or other non-LF hard break acts as a paragraph separator in the overlay's alignment and bidi because its stand-in holds a line feed                                | packages/text-dom/src/overlayDirection.ts:31 (overlayAlignEdge)                                                                     |     – |     0 | low      |
| D4  | A node's `{ px }` letterSpacing is scaled by the zoom in the overlay, while the canvas keeps it in screen pixels                                                            | packages/text-dom/src/overlayPlace.ts:120 (typeset)                                                                                 |     – |     0 | medium   |
| D5  | overlayAlignEdge reads textContent, which merges DOM block paragraphs, so direction 'auto' alignment picks the wrong edge                                                   | packages/text-dom/src/overlayDirection.ts:31 (overlayAlignEdge)                                                                     |     – |     0 | medium   |
| D6  | The overlay registers outside-press and selection-change listeners on the ambient document, so an editor mounted in another document misses its own document's events       | packages/text-dom/src/overlayListeners.ts:80                                                                                        |     1 |     1 | –        |
| D7  | Canceling a composition can permanently evict an undo step                                                                                                                  | packages/text-dom/src/overlayHistory.ts:111 (overlayHistory)                                                                        |     3 |     4 | low      |
| D8  | Mixed-direction paragraphs overflow from the wrong edge when wrapping is off                                                                                                | packages/text-dom/src/overlayPlace.ts:141 (placeLoose), packages/text-dom/src/overlayPlace.ts:203 (placeScrolled)                   |     3 |     4 | medium   |
| D9  | Deleting the LF from a CRLF can leave a real line break displayed as a zero-width space                                                                                     | packages/text-dom/src/overlayLines.ts:116 (walkOverlayNodes)                                                                        |     3 |     1 | low      |
| D10 | Font readiness checks miss glyphs introduced by text transform                                                                                                              | packages/text-dom/src/overlayOpen.ts:22 (holdForFaces)                                                                              |     3 |     4 | low      |
| D11 | A closed shadow root makes presses inside the editor look like outside presses                                                                                              | packages/text-dom/src/overlayListeners.ts:65 (listenToOverlay)                                                                      |     3 |     2 | medium   |
| D12 | Keyboard focus can leave the editing chrome without committing the open edit                                                                                                | packages/text-dom/src/overlayListeners.ts:53 (listenToOverlay)                                                                      |     3 |     2 | medium   |
| D13 | Undoing a deletion can lose the blank line held open before the deletion                                                                                                    | packages/text-dom/src/overlayEdits.ts:49 (createOverlayEdits)                                                                       |     3 |     1 | medium   |
| D14 | Trailing spaces move right-aligned and centered unwrapped text                                                                                                              | packages/text-dom/src/overlayPlace.ts:141 (placeLoose), packages/text-dom/src/overlayPlace.ts:202 (placeScrolled)                   |     3 |     2 | medium   |
| D15 | An input callback can transfer the edit before its latest undo step is recorded                                                                                             | packages/text-dom/src/overlayEdits.ts:46 (createOverlayEdits)                                                                       |     3 |     2 | medium   |
| D16 | An unrelated drop can merge with an earlier drag deletion into one undo step                                                                                                | packages/text-dom/src/overlayHistory.ts:35 (joins)                                                                                  |     4 |     2 | low      |
