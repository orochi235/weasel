# text-dom.runs: saturation

Repeated blind reviews of the area `text-dom.runs` (6 files, 982 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Stopped: the next occasion's chance of a new finding is under 20% (18.5%). The next defect should cost about $0.07. `skulkr scour report text-dom.runs` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        0 |   0 |        0 |   0 |   0 |          – |      – |        – | $0.01 |        – |     0.1 |
|   2 | codex  |       11 |  11 |       11 |  11 |   0 |       38.5 |   27.5 |    83.3% | $0.24 |    $0.02 |     1.9 |
|   3 | codex  |       16 |   8 |       19 |  11 |   8 |       24.0 |    5.0 |    23.6% | $0.30 |    $0.03 |     2.4 |
|   4 | codex  |       16 |   4 |       23 |  10 |   6 |       29.3 |    6.3 |    16.6% | $0.29 |    $0.04 |     2.6 |
|   5 | codex  |       13 |   2 |       25 |   9 |   6 |       30.4 |    5.4 |    12.1% | $0.26 |    $0.04 |     2.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| claude      | Chao2     |        14 |        6 |        8.8 |    2.8 |    42.8% |       – |
| codex       | Chao2     |         6 |       27 |       35.4 |    8.4 |    15.6% |       – |
| all sources | Chao2     |        20 |       31 |        5.0 |   13.4 |    18.5% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                             | where                                                                                | first | codex | severity |
|-----|------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Pasting preserve-spaces markup keeps tabs                                                                                          | packages/text-dom/src/pasteRuns.ts:164 (htmlToRuns)                                  |     2 |     4 | low      |
| D2  | A display-none first table cell adds a phantom column on paste                                                                     | packages/text-dom/src/pasteRuns.ts:151 (htmlToRuns)                                  |     2 |     3 | medium   |
| D3  | Pasted nested tables can join two outer rows with a tab                                                                            | packages/text-dom/src/pasteRuns.ts:151 (htmlToRuns)                                  |     2 |     3 | medium   |
| D4  | Large run inserts can throw during splice                                                                                          | packages/text-dom/src/runSplice.ts:21 (replaceRunRange)                              |     2 |     4 | medium   |
| D5  | Pasting text ignores inline display changes that create or remove block boundaries                                                 | packages/text-dom/src/pasteRuns.ts:185 (htmlToRuns)                                  |     2 |     4 | medium   |
| D6  | Relative font weights lose bold emphasis on paste                                                                                  | packages/text-dom/src/runStyle.ts:175 (styleStateFromElement)                        |     2 |     4 | medium   |
| D7  | An explicitly empty run font family is lost when reading the overlay                                                               | packages/text-dom/src/runStyle.ts:232 (styleStateFromElement)                        |     2 |     1 | low      |
| D8  | A styling command can transfer an armed style to a different caret                                                                 | packages/text-dom/src/selectionStyling.ts:132 (useSelectionStyling)                  |     2 |     4 | medium   |
| D9  | Toggling Bold across different bold weights first changes them to another bold weight                                              | packages/text-dom/src/selectionStyling.ts:38 (patchForToggle)                        |     2 |     2 | medium   |
| D10 | An explicit font size drops the run's baseline shift in the editor                                                                 | packages/text-dom/src/runStyle.ts:44 (writeRise)                                     |     2 |     3 | medium   |
| D11 | A run that switches a node's superscript to subscript receives both script adjustments in the editor                               | packages/text-dom/src/runStyle.ts:39 (writeRise)                                     |     2 |     3 | medium   |
| D12 | Toggling Bold on a uniformly bold selection leaves it bold.                                                                        | packages/text-dom/src/selectionStyling.ts:167 (useSelectionStyling)                  |     3 |     2 | medium   |
| D13 | Removing an inherited decoration from part of a node can remove it from the entire node on commit.                                 | packages/text-dom/src/selectionStyling.ts:93 (useSelectionStyling)                   |     3 |     1 | medium   |
| D14 | Splicing runs with an inverted selection duplicates text.                                                                          | packages/text-dom/src/runSplice.ts:27 (replaceRunRange)                              |     3 |     2 | low      |
| D15 | Pasted oblique text loses its slant.                                                                                               | packages/text-dom/src/runStyle.ts:186 (styleStateFromElement)                        |     3 |     3 | medium   |
| D16 | Pasting overlay text with CRLF line endings can introduce a zero-width character.                                                  | packages/text-dom/src/pasteRuns.ts:162 (htmlToRuns)                                  |     3 |     1 | low      |
| D17 | Nested relative font sizes read back as the ancestor's absolute size.                                                              | packages/text-dom/src/runStyle.ts:208 (styleStateFromElement)                        |     3 |     2 | low      |
| D18 | Pasting a closed disclosure element exposes its hidden text.                                                                       | packages/text-dom/src/pasteRuns.ts:191 (htmlToRuns)                                  |     3 |     1 | low      |
| D19 | An inline baseline declaration erases the enclosing superscript on paste.                                                          | packages/text-dom/src/runStyle.ts:216 (styleStateFromElement)                        |     3 |     2 | low      |
| D20 | Pasting semantic tags retains their decoration despite an explicit decoration reset.                                               | packages/text-dom/src/runStyle.ts:167 (styleStateFromElement)                        |     4 |     1 | low      |
| D21 | Pasting text ignores an explicit reset of inherited whitespace preservation.                                                       | packages/text-dom/src/pasteRuns.ts:47 (spaceMode)                                    |     4 |     1 | low      |
| D22 | Combined font-variant declarations lose small caps when read back from the DOM.                                                    | packages/text-dom/src/runStyle.ts:134 (cssFontVariant)                               |     4 |     1 | low      |
| D23 | The property-test model treats equivalent paints with different key order as different styles.                                     | packages/text-dom/src/pbt.fixture.ts:108 (keyOf)                                     |     4 |     2 | low      |
| D24 | HTML paste inserts line breaks for elements hidden by CSS visibility.                                                              | packages/text-dom/src/pasteRuns.ts:179 (htmlToRuns)                                  |     5 |     1 | medium   |
| D25 | HTML paste drops the default italics of citation elements.                                                                         | packages/text-dom/src/runStyle.ts:164 (styleStateFromElement)                        |     5 |     1 | low      |
| D26 | A paste whose preserved white space ends a block with a line feed gains an extra blank line                                        | packages/text-dom/src/pasteRuns.ts:83 (htmlToRuns, write)                            |     – |     0 | medium   |
| D27 | Arming a style at a collapsed caret does not seal the undo step, so the next typed character merges into the preceding typing step | packages/text-dom/src/selectionStyling.ts:139 (applyStyle, collapsed-caret arm path) |     – |     0 | low      |
| D28 | A `<br>` that closes the last line of pasted markup pastes as an extra trailing newline                                            | packages/text-dom/src/pasteRuns.ts:146 (htmlToRuns, visit BR branch / lineBreak)     |     – |     0 | low      |
| D29 | Pasting through the HTML path keeps U+00A0 characters, while the plain-text path turns the same copied text into ordinary spaces   | packages/text-dom/src/pasteRuns.ts:127 (htmlToRuns `collapsed`, keep branch at :146) |     – |     0 | low      |
| D30 | Pasted markup keeps text that is hidden with display: none                                                                         | packages/text-dom/src/pasteRuns.ts:133 (htmlToRuns visit)                            |     – |     0 | low      |
| D31 | Turning off a node-level underline when no style writer is set still rewrites the runs                                             | packages/text-dom/src/selectionStyling.ts:93 (useSelectionStyling applyStyle)        |     – |     0 | low      |
