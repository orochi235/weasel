# text-dom.typing: saturation

Repeated blind reviews of the area `text-dom.typing` (8 files, 753 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.29, or 40 occasions have run.
Stopped: D29 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.19. `skulkr scour report text-dom.typing` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.01 |    $0.01 |     0.2 |
|   2 | codex  |       10 |  10 |       11 |  11 |   0 |       38.5 |   27.5 |    83.3% | $0.35 |    $0.03 |     3.1 |
|   3 | codex  |       10 |   4 |       15 |   9 |   6 |       19.5 |    4.5 |    25.7% | $0.29 |    $0.04 |     2.7 |
|   4 | codex  |       10 |   5 |       20 |  13 |   3 |       41.1 |   21.1 |    36.3% | $0.35 |    $0.05 |     2.8 |
|   5 | codex  |        8 |   2 |       22 |  12 |   4 |       36.4 |   14.4 |    26.4% | $0.26 |    $0.06 |     1.8 |
|   6 | codex  |       10 |   2 |       24 |   8 |   8 |       27.3 |    3.3 |    11.7% | $0.31 |    $0.07 |     2.5 |
|   7 | codex  |        0 |   0 |       24 |   8 |   8 |       27.4 |    3.4 |    12.2% | $0.00 |    $0.07 |     0.0 |
|   8 | codex  |        7 |   7 |       31 |  15 |   8 |       43.3 |   12.3 |    23.2% | $0.34 |    $0.06 |     2.1 |
|   9 | codex  |        9 |   6 |       37 |  18 |  11 |       50.1 |   13.1 |    24.0% | $0.37 |    $0.06 |     2.1 |
|  10 | codex  |        7 |   5 |       42 |  22 |  11 |       61.8 |   19.8 |    27.5% | $0.36 |    $0.06 |     1.7 |
|  11 | codex  |        8 |   1 |       43 |  19 |  13 |       55.6 |   12.6 |    20.9% | $0.40 |    $0.07 |     2.0 |
|  12 | codex  |        8 |   3 |       46 |  20 |  14 |       59.1 |   13.1 |    20.2% | $0.40 |    $0.07 |     2.0 |
|  13 | codex  |       10 |   2 |       48 |  20 |  14 |       61.2 |   13.2 |    18.3% | $0.33 |    $0.08 |     1.5 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         7 |       24 |       34.3 |   10.3 |    21.0% |       – |
| all sources | Chao2     |        28 |       52 |       13.0 |   17.0 |    21.3% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                              | where                                                                                       | first | codex | severity |
|-----|---------------------------------------------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Selection restoration and typing checks use the wrong window's selection for a same-origin iframe overlay.                                                          | packages/text-dom/src/overlaySelection.ts:32 and packages/text-dom/src/overlayTyping.ts:130 |     1 |     1 | –        |
| D2  | Reflow-driven scroll clamping overwrites the user's scroll offset.                                                                                                  | packages/text-dom/src/overlayScroll.ts:65 (overlayScroll.rebase)                            |     2 |     1 | medium   |
| D3  | At an element boundary, caret reveal uses the center of the entire run.                                                                                             | packages/text-dom/src/overlayScroll.ts:138 (caretRect)                                      |     2 |     3 | medium   |
| D4  | Pasting one fewer trailing newline can leave the document unchanged.                                                                                                | packages/text-dom/src/overlaySeed.ts:63 (seedOverlay.edited)                                |     2 |     3 | medium   |
| D5  | Applying styling from a native dialog can steal focus from its controls.                                                                                            | packages/text-dom/src/overlaySelection.ts:83 (restoreOverlayFocus)                          |     2 |     4 | medium   |
| D6  | Synthetic small caps can incorrectly undo a run's lowercase transform.                                                                                              | packages/text-dom/src/overlaySmallCaps.ts:58 (writeSmallCaps)                               |     2 |     2 | medium   |
| D7  | The overlay ignores solid text paint opacity.                                                                                                                       | packages/text-dom/src/overlayStyle.ts:21 (applyOverlayStyle)                                |     2 |     3 | medium   |
| D8  | The host page's language changes casing for an untagged text node.                                                                                                  | packages/text-dom/src/overlayStyle.ts:34 (applyOverlayStyle)                                |     2 |     3 | medium   |
| D9  | Inserting a line break consumes armed formatting only inside a break stand-in.                                                                                      | packages/text-dom/src/overlayTyping.ts:133 (typingHandlers.onBeforeInput)                   |     2 |     2 | medium   |
| D10 | Copying and pasting an overlay hard break loses its source character.                                                                                               | packages/text-dom/src/overlayTyping.ts:110 (typingHandlers.onPaste)                         |     2 |     1 | low      |
| D11 | Caret reveal can leave larger styled text clipped.                                                                                                                  | packages/text-dom/src/overlayScroll.ts:79 (overlayScroll.reveal)                            |     2 |     3 | medium   |
| D12 | Rewriting the selection steals focus from a native dialog before focus restoration runs.                                                                            | packages/text-dom/src/overlaySelection.ts:65 (writeRunsPreservingSelection)                 |     3 |     3 | medium   |
| D13 | IME input can join the wrong run at a style boundary.                                                                                                               | packages/text-dom/src/overlayTyping.ts:181 (typingHandlers, onCompositionStart)             |     3 |     2 | medium   |
| D14 | An internal drag move can take two undo steps.                                                                                                                      | packages/text-dom/src/overlayTyping.ts:129 (typingHandlers, onBeforeInput)                  |     3 |     2 | medium   |
| D15 | An undo-created caret holder can collapse a standalone carriage return.                                                                                             | packages/text-dom/src/overlaySmallCaps.ts:108 (normalizeSmallCaps, normalizeText)           |     3 |     1 | low      |
| D16 | Synthetic small caps shrink the first capital of a titlecase expansion.                                                                                             | packages/text-dom/src/overlaySmallCaps.ts:33 (smallCapsPieces)                              |     4 |     3 | low      |
| D17 | Synthetic small caps split decomposed accents from their base letters.                                                                                              | packages/text-dom/src/overlaySmallCaps.ts:39 (smallCapsPieces)                              |     4 |     1 | low      |
| D18 | Inserting a line break inside a break stand-in can retain the separator it replaced.                                                                                | packages/text-dom/src/overlayTyping.ts:133 (onBeforeInput)                                  |     4 |     1 | medium   |
| D19 | Seeding a caret holder can turn a lone carriage return into part of a CRLF pair.                                                                                    | packages/text-dom/src/overlaySeed.ts:70 (seedOverlay)                                       |     4 |     2 | low      |
| D20 | Caret reveal can alternate between scroll positions for a line taller than the viewport.                                                                            | packages/text-dom/src/overlayScroll.ts:83 (reveal)                                          |     4 |     2 | medium   |
| D21 | A caret holder can be committed as an extra newline after a seeded trailing break                                                                                   | packages/text-dom/src/overlaySeed.ts:63 (seedOverlay)                                       |     5 |     2 | medium   |
| D22 | Each keystroke re-segments the same word prefixes across all capitalized small-caps runs                                                                            | packages/text-dom/src/overlaySmallCaps.ts:30 (smallCapsPieces)                              |     5 |     2 | medium   |
| D23 | Opening the editing overlay changes the line count of wrapped Thai text.                                                                                            | packages/text-dom/src/overlayStyle.ts:52 (applyOverlayStyle)                                |     6 |     1 | medium   |
| D24 | Cancelling an IME composition can erase redo history.                                                                                                               | packages/text-dom/src/overlayTyping.ts:102 (typingHandlers.edited)                          |     6 |     1 | medium   |
| D25 | Typing over a selection that starts at a run boundary takes the earlier run's style, but pasting over the same selection takes the first replaced character's style | packages/text-dom/src/overlayTyping.ts:120 (onBeforeInput)                                  |     – |     0 | medium   |
| D26 | A restyle, undo, paste or small-caps resplit turns a backward selection into a forward one                                                                          | packages/text-dom/src/overlaySelection.ts:28 (selectOffsets)                                |     – |     0 | low      |
| D27 | A node's own trailing break is dropped once any browser edit leaves the text not ending in a break, and stays dropped even after a later edit restores it           | packages/text-dom/src/overlaySeed.ts:62 (seedOverlay, `edited`)                             |     – |     0 | medium   |
| D28 | An input that arrives before selectionchange spends the armed style at a caret other than the one where it was armed                                                | packages/text-dom/src/overlayTyping.ts:129 (onBeforeInput)                                  |     – |     0 | medium   |
| D29 | Clipped text forgets a carried scroll offset when the box clamps                                                                                                    | packages/text-dom/src/overlayScroll.ts:77 (overlayScroll.rebase)                            |     8 |     5 | medium   |
| D30 | Revealing a stationary caret overwrites the retained scroll offset                                                                                                  | packages/text-dom/src/overlayScroll.ts:92 (overlayScroll.reveal)                            |     8 |     5 | medium   |
| D31 | An authored CRLF is drawn as two breaks when typed through an armed style                                                                                           | packages/text-dom/src/overlayTyping.ts:185 (typeThrough)                                    |     8 |     1 | medium   |
| D32 | An IME replacement bypasses the first-replaced-character styling rule                                                                                               | packages/text-dom/src/overlayTyping.ts:197 (onCompositionStart)                             |     8 |     5 | medium   |
| D33 | An empty data transfer lets the browser insert its clipboard markup                                                                                                 | packages/text-dom/src/overlayTyping.ts:112 (onPaste)                                        |     8 |     1 | medium   |
| D34 | Bracketed inline ruby becomes a line break when pasted from a block tag                                                                                             | packages/text-dom/src/pasteElements.ts:63 (isBlock)                                         |     8 |     1 | low      |
| D35 | Copying a displayed element with a hidden attribute drops its text                                                                                                  | packages/text-dom/src/pasteElements.ts:45 (isUndisplayed)                                   |     8 |     2 | low      |
| D36 | Reseeding an existing overlay with plain text appends to its previous contents instead of replacing them                                                            | packages/text-dom/src/overlaySeed.ts:63 (seedOverlay)                                       |     9 |     1 | low      |
| D37 | Small-caps normalization can turn a block's terminal BR into an extra source newline                                                                                | packages/text-dom/src/overlaySmallCaps.ts:174 (normalizeText)                               |     9 |     3 | medium   |
| D38 | Selection reads lose their caret when the canvas is inside a shadow root                                                                                            | packages/text-dom/src/ownDocument.ts:16 (selectionIn)                                       |     9 |     2 | medium   |
| D39 | Styling text from a control inside a shadow root loses the dialog's focus                                                                                           | packages/text-dom/src/overlaySelection.ts:64 (writeRunsPreservingSelection)                 |     9 |     1 | low      |
| D40 | Caret reveal uses the wrong endpoint at an RTL child boundary                                                                                                       | packages/text-dom/src/overlayScroll.ts:202 (lineEdge)                                       |     9 |     3 | medium   |
| D41 | Deleting only the caret holder can consume a real line break                                                                                                        | packages/text-dom/src/overlaySeed.ts:70 (edited)                                            |     9 |     1 | medium   |
| D42 | A rotated run boundary uses the text fragment's screen height as the caret's height                                                                                 | packages/text-dom/src/overlayScroll.ts:202 (lineEdge)                                       |    10 |     2 | low      |
| D43 | Nested small caps use the enclosing run's scale after a face change                                                                                                 | packages/text-dom/src/overlaySmallCaps.ts:241 (normalizeSmallCaps)                          |    10 |     2 | low      |
| D44 | A pasted element that resets visibility to its initial value stays hidden                                                                                           | packages/text-dom/src/pasteElements.ts:50 (isVisible)                                       |    10 |     4 | low      |
| D45 | A preceding table cell with display:block still triggers tab separation                                                                                             | packages/text-dom/src/pasteElements.ts:82 (isFirstCell)                                     |    10 |     1 | low      |
| D46 | Typing one newline can recreate two authored newlines                                                                                                               | packages/text-dom/src/overlaySeed.ts:72 (edited)                                            |    10 |     2 | medium   |
| D47 | A sheared editor can scroll a fully visible caret out of position                                                                                                   | packages/text-dom/src/overlayScroll.ts:164 (caretInBox)                                     |    11 |     1 | low      |
| D48 | Rewriting a trailing CRLF can display it as two line breaks                                                                                                         | packages/text-dom/src/overlaySeed.ts:83 (seedOverlay, wrote)                                |    12 |     1 | medium   |
| D49 | A noncancelable input can be applied by both the overlay and the browser                                                                                            | packages/text-dom/src/overlayTyping.ts:157 (typingHandlers, onBeforeInput)                  |    12 |     1 | medium   |
| D50 | Pasted menus join surrounding text on the same line                                                                                                                 | packages/text-dom/src/pasteElements.ts:11 (BLOCKS)                                          |    12 |     2 | low      |
| D51 | A pasted CRLF can display as two breaks when the clipboard preserves it in markup                                                                                   | packages/text-dom/src/overlayTyping.ts:123 (onPaste)                                        |    13 |     1 | medium   |
| D52 | Browser-native Enter over a selection can style the replacement differently from typing and paste                                                                   | packages/text-dom/src/overlayTyping.ts:169 (onLineBreak)                                    |    13 |     1 | medium   |
