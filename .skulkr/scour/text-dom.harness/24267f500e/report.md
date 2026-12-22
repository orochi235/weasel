# text-dom.harness: saturation

Repeated blind reviews of the area `text-dom.harness` (7 files, 755 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.26, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.10. `skulkr scour report text-dom.harness` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   0 |        1 |   1 |   0 |          – |      – |        – | $0.24 |    $0.24 |     0.1 |
|   2 | codex  |        0 |   0 |        1 |   1 |   0 |        1.0 |    0.0 |     0.0% | $0.00 |    $0.24 |     0.0 |
|   3 | codex  |       10 |  10 |       11 |  11 |   0 |       47.7 |   36.7 |    90.9% | $0.41 |    $0.06 |     1.4 |
|   4 | codex  |        7 |   2 |       13 |   8 |   5 |       17.8 |    4.8 |    31.4% | $0.42 |    $0.08 |     1.1 |
|   5 | codex  |       10 |   2 |       15 |   6 |   5 |       17.9 |    2.9 |    15.1% | $0.41 |    $0.10 |     1.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| claude      | Chao2     |        14 |        8 |       10.1 |    2.1 |    16.0% |       – |
| codex       | Chao2     |         6 |       16 |       20.1 |    4.1 |    18.8% |       – |
| all sources | Chao2     |        20 |       22 |        5.0 |    5.1 |    16.1% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                              | where                                                                                                                                                                                                                  | first | codex | severity |
|-----|-------------------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | The overlay keeps the node style it opened with, so commit can write that stale style back over a newer one                         | packages/text-dom/src/useTextEdit.ts:107 (useTextEdit effect), packages/text-dom/src/heldNodeStyle.ts:32 (restyleNode)                                                                                                 |     1 |     2 | medium   |
| D2  | `setStyle` docs say it is needed only for underline/strikethrough/overline, but taking off a node-level script needs it too         | packages/text-dom/src/textEditTypes.ts:160 (UseTextEditOptions.setStyle doc)                                                                                                                                           |     – |     0 | low      |
| D3  | The `applyStyleToSelection` doc leaves out that taking off a node-level script also needs `setStyle`/`onChange`                     | packages/text-dom/src/textEditTypes.ts:285 (UseTextEditReturn.applyStyleToSelection)                                                                                                                                   |     – |     0 | low      |
| D4  | Edit teardown leaves `focusRef` pointing at the removed overlay's scroller focus                                                    | packages/text-dom/src/useTextEdit.ts:121 (useTextEdit effect cleanup)                                                                                                                                                  |     – |     0 | low      |
| D5  | `commit` / `startEdit` read a stale edit id captured from the render they were made in                                              | packages/text-dom/src/useTextEdit.ts:63 (commit, `const id = editingId`)                                                                                                                                               |     – |     0 | low      |
| D6  | The plain text-edit test harness keys its texts on an object that has a prototype, so keys such as inherited property names collide | packages/text-dom/src/testing/textEditHarness.ts:7 (makeHarness)                                                                                                                                                       |     – |     0 | low      |
| D7  | A carried edit survives its own commit when the same node is reopened before a render, so the stale carry is taken again            | packages/text-dom/src/useTextEdit.ts:60 (commit), packages/text-dom/src/overlayCarry.ts:39 (takeCarry)                                                                                                                 |     – |     0 | medium   |
| D8  | The test harness's dispatchBeforeInput throws when the caret is the default select-all selection                                    | packages/text-dom/src/testing/textEditHarness.ts:126 (dispatchBeforeInput)                                                                                                                                             |     – |     0 | low      |
| D9  | Overlay readiness rejects when the font stack includes faces that are not used                                                      | packages/text-dom/src/testing/overlayReady.ts:29 (overlayReady)                                                                                                                                                        |     3 |     3 | medium   |
| D10 | Overlay readiness loads fonts for a space instead of the edited text                                                                | packages/text-dom/src/testing/overlayReady.ts:23 (overlayReady)                                                                                                                                                        |     3 |     1 | medium   |
| D11 | Harness selection cannot address a position in an empty overlay                                                                     | packages/text-dom/src/testing/textEditHarness.ts:62 (charPosition)                                                                                                                                                     |     3 |     2 | medium   |
| D12 | Harness character offsets omit line breaks represented by DOM elements                                                              | packages/text-dom/src/testing/textEditHarness.ts:62 (charPosition)                                                                                                                                                     |     3 |     3 | medium   |
| D13 | Harness append can edit display text that serialization does not see                                                                | packages/text-dom/src/testing/textEditHarness.ts:31 (appendChar)                                                                                                                                                       |     3 |     3 | medium   |
| D14 | Harness typing can delete a selection that lies outside the overlay                                                                 | packages/text-dom/src/testing/textEditHarness.ts:117 (dispatchBeforeInput)                                                                                                                                             |     3 |     1 | medium   |
| D15 | Font readiness uses the wrong document for an iframe-hosted editor                                                                  | packages/text-dom/src/testing/overlayReady.ts:22 (overlayReady)                                                                                                                                                        |     3 |     2 | low      |
| D16 | Edit options permit a writable session with no destination for committed text                                                       | packages/text-dom/src/textEditTypes.ts:149 (UseTextEditOptions)                                                                                                                                                        |     3 |     3 | medium   |
| D17 | A commit callback can overwrite the requested caret of the next edit                                                                | packages/text-dom/src/useTextEdit.ts:60 (startEdit)                                                                                                                                                                    |     3 |     2 | medium   |
| D18 | An explicitly noneditable descendant satisfies the overlay readiness check                                                          | packages/text-dom/src/testing/overlayReady.ts:16 (overlayReady)                                                                                                                                                        |     3 |     1 | low      |
| D19 | Shifted punctuation style shortcuts fail on a French AZERTY keyboard                                                                | packages/text-dom/src/styleShortcuts.ts:36 (toggleForKey)                                                                                                                                                              |     4 |     2 | medium   |
| D20 | Moving an active overlay loses its caret-holder marker                                                                              | packages/text-dom/src/useTextEdit.ts:90 (useTextEdit)                                                                                                                                                                  |     4 |     1 | low      |
| D21 | Overlay readiness can finish while a rich run's face is still loading                                                               | packages/text-dom/src/testing/overlayReady.ts:22 (overlayReady)                                                                                                                                                        |     5 |     1 | medium   |
| D22 | Overlay test helpers use the outer document's selection and ranges for iframe-hosted edits                                          | packages/text-dom/src/testing/textEditHarness.ts:81 (selectChars), packages/text-dom/src/testing/textEditHarness.ts:109 (placeCaretAtChar), packages/text-dom/src/testing/textEditHarness.ts:125 (dispatchBeforeInput) |     5 |     1 | low      |
