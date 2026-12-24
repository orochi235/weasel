# gestures_3: saturation

Repeated blind reviews of the area `gestures_3` (4 files, 862 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `claude`, `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.32, or 40 occasions have run.
Stopped: D20 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.28. `skulkr scour report gestures_3` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | claude |        2 |   1 |        2 |   2 |   0 |          – |      – |        – | $0.81 |    $0.40 |     1.6 |
|   2 | claude |        6 |   3 |        6 |   4 |   2 |        8.0 |    2.0 |    25.0% | $0.49 |    $0.22 |     1.4 |
|   3 | claude |        3 |   0 |        6 |   2 |   3 |        6.4 |    0.4 |     7.3% | $0.56 |    $0.31 |     1.4 |
|   4 | claude |        6 |   1 |        7 |   2 |   1 |        7.4 |    0.4 |     8.8% | $0.71 |    $0.37 |     2.2 |
|   5 | claude |        5 |   1 |        8 |   3 |   0 |       10.4 |    2.4 |    10.9% | $0.89 |    $0.43 |     2.7 |
|   6 | codex  |        2 |   1 |        9 |   4 |   0 |       14.0 |    5.0 |    14.7% | $0.01 |    $0.39 |     0.2 |
|   7 | codex  |       13 |   9 |       18 |  12 |   1 |       46.3 |   28.3 |    32.4% | $0.28 |    $0.21 |     2.2 |
|   8 | codex  |        3 |   3 |       21 |  15 |   1 |       66.9 |   45.9 |    37.7% | $0.30 |    $0.19 |     0.9 |
|   9 | codex  |        3 |   2 |       23 |  15 |   3 |       56.3 |   33.3 |    33.2% | $0.30 |    $0.19 |     1.1 |
|  10 | codex  |        3 |   0 |       23 |  13 |   4 |       42.0 |   19.0 |    26.5% | $0.26 |    $0.20 |     0.9 |
|  11 | codex  |        4 |   1 |       24 |  14 |   2 |       68.5 |   44.5 |    27.2% | $0.26 |    $0.20 |     1.0 |
|  12 | codex  |        5 |   1 |       25 |  15 |   1 |       73.1 |   48.1 |    26.9% | $0.29 |    $0.21 |     1.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         5 |        7 |        9.4 |    2.4 |    12.6% |       – |
| all sources    | Chao2     |        17 |       26 |       12.0 |   52.9 |    24.2% |       – |
| claude × codex | Chapman   |         – |       25 |       46.3 |   21.3 |        – |       3 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                  | where                                                                                                                                           | first | claude | codex | severity |
|-----|---------------------------------------------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------------------------------------------------------------------------------------|------:|-------:|------:|----------|
| D1  | formatShortcut drops `shift: 'optional'` only on the final key, so leader steps with optional shift render a spurious Shift                             | packages/gestures/src/ui/formatShortcut.ts:72 (formatShortcut)                                                                                  |     2 |      3 |     1 | low      |
| D2  | The press-ownership check reads the retargeted `e.target`, so a press on a control inside an open shadow root is not treated as the control's own press | packages/gestures/src/ui/controlTarget.ts:17 (isInControlWithin)                                                                                |     – |      0 |     0 | medium   |
| D3  | CONTROL_SELECTOR leaves out ARIA widgets that handle their own press and keys, so presses and keys on them are not treated as the control's own         | packages/gestures/src/ui/controlTarget.ts:4 (CONTROL_SELECTOR)                                                                                  |     1 |      5 |     0 | medium   |
| D4  | fixedSeat and nearestPortalHost stop walking at a shadow root, so they miss a transformed ancestor or themed host outside it                            | packages/gestures/src/ui/fixedSeat.ts:17 (nearestPortalHost), packages/gestures/src/ui/fixedSeat.ts:70 (fixedSeat)                              |     1 |      4 |     1 | medium   |
| D5  | isInControlWithin misses a <label> wrapping a control, so a click on the label's text goes to the host and also toggles the control                     | packages/gestures/src/ui/controlTarget.ts:4 (CONTROL_SELECTOR)                                                                                  |     2 |      4 |     1 | medium   |
| D6  | clientScaleOf reads a real scale as 1 on small elements                                                                                                 | packages/gestures/src/ui/clientScale.ts:11 (axisScale)                                                                                          |     2 |      3 |     0 | low      |
| D7  | mimeMatchesGlob fails an exact glob against a MIME type with parameters                                                                                 | packages/gestures/src/ui/ingestTypes.ts:11 (mimeMatchesGlob)                                                                                    |     2 |      1 |     0 | low      |
| D8  | fixedSeat ignores ancestor CSS zoom, so it reports scale 1 for a ghost that is drawn zoomed                                                             | packages/gestures/src/ui/fixedSeat.ts:83 (fixedSeat)                                                                                            |     4 |      1 |     0 | low      |
| D9  | CONTROL_SELECTOR matches contenteditable case-sensitively, so editors with contenteditable="TRUE" or "True" are not treated as controls                 | packages/gestures/src/ui/controlTarget.ts:5 (CONTROL_SELECTOR)                                                                                  |     5 |      1 |     0 | low      |
| D10 | Control detection skips the assigned slot and misses a shadow-tree button that wraps it.                                                                | packages/gestures/src/ui/controlTarget.ts (composedParentOf, isInControlWithin)                                                                 |     6 |      0 |     2 | medium   |
| D11 | The recognizer model predicts a click for a release far from the press.                                                                                 | packages/gestures/src/recognizer/recognizerModel.fixture.ts:173 (release)                                                                       |     7 |      0 |     1 | medium   |
| D12 | A replacement finger is compared with the departed finger's position.                                                                                   | packages/gestures/src/recognizer/recognizerModel.fixture.ts:110 (press)                                                                         |     7 |      0 |     1 | low      |
| D13 | Omitting a client dimension produces a zero scale.                                                                                                      | packages/gestures/src/ui/clientScale.ts:24 (clientScaleOf)                                                                                      |     7 |      0 |     1 | low      |
| D14 | A size query container is mistaken for a fixed containing block.                                                                                        | packages/gestures/src/ui/fixedSeat.ts:42 (containsFixed)                                                                                        |     7 |      0 |     1 | medium   |
| D15 | A reflected containing block puts fixed ghosts on the wrong side of the pointer.                                                                        | packages/gestures/src/ui/fixedSeat.ts:75 (fixedSeat)                                                                                            |     7 |      0 |     1 | low      |
| D16 | A tracker keeps a held pointer after its last reader releases.                                                                                          | packages/gestures/src/ui/heldPointers.ts:116 (release)                                                                                          |     7 |      0 |     1 | low      |
| D17 | A tracked element moved to another document never sees its pointer releases.                                                                            | packages/gestures/src/ui/heldPointers.ts:29 (attach)                                                                                            |     7 |      0 |     1 | low      |
| D18 | A transformed display-contents wrapper masks the actual fixed containing block.                                                                         | packages/gestures/src/ui/fixedSeat.ts:32 (containsFixed)                                                                                        |     7 |      0 |     1 | low      |
| D19 | XHTML inputs fail the input element check.                                                                                                              | packages/gestures/src/ui/domNode.ts:14 (isInputElement)                                                                                         |     7 |      0 |     1 | low      |
| D20 | The property-test fixture generates event times that go backward                                                                                        | packages/gestures/src/recognizer/recognizerModel.fixture.ts:70 (stampFor)                                                                       |     8 |      0 |     5 | low      |
| D21 | The recognizer model accepts press events with a missing or incorrect pointer type                                                                      | packages/gestures/src/recognizer/recognizerModel.fixture.ts:101 (press), packages/gestures/src/recognizer/recognizerModel.fixture.ts:146 (move) |     8 |      0 |     3 | low      |
| D22 | The recognizer model accepts double clicks with wrong or missing world coordinates                                                                      | packages/gestures/src/recognizer/recognizerModel.fixture.ts:187 (release)                                                                       |     8 |      0 |     4 | low      |
| D23 | The recognizer model does not check press world coordinates on pointerdown, so a press with wrong or missing world coordinates is accepted              | packages/gestures/src/recognizer/recognizerModel.fixture.ts:101 (press)                                                                         |     9 |      0 |     1 | low      |
| D24 | The exported double-click defaults describe inclusive limits that the recognizer excludes                                                               | packages/gestures/src/recognizer/thresholds.ts:9 (DOUBLE_CLICK_MAX_MS, DOUBLE_CLICK_MAX_PX)                                                     |     9 |      0 |     4 | low      |
| D25 | The recognizer property model takes its expected multitouch geometry from the implementation under test, so a geometry bug there goes undetected        | packages/gestures/src/recognizer/recognizerModel.fixture.ts:84 (geometry)                                                                       |    11 |      0 |     1 | low      |
| D26 | The multitouch tap threshold's documentation describes a centroid limit the recognizer never checks                                                     | packages/gestures/src/recognizer/thresholds.ts:17 (TAP_THRESHOLD_PX)                                                                            |    12 |      0 |     1 | low      |
