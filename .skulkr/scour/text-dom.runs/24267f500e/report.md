# text-dom.runs: saturation

Repeated blind reviews of the area `text-dom.runs` (10 files, 982 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.36, or 40 occasions have run.
Stopped: D36 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.20. `skulkr ledger report text-dom.runs` rewrites this file from the ledger.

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
|   6 | codex  |        1 |   1 |       26 |  10 |   6 |       32.9 |    6.9 |    14.1% | $0.16 |    $0.05 |     0.3 |
|   7 | codex  |        8 |   8 |       34 |  18 |   6 |       57.1 |   23.1 |    24.9% | $0.46 |    $0.05 |     4.6 |
|   8 | codex  |       13 |   8 |       42 |  21 |  11 |       59.5 |   17.5 |    23.4% | $0.55 |    $0.05 |     4.7 |
|   9 | codex  |       10 |   3 |       45 |  21 |  10 |       64.6 |   19.6 |    21.3% | $0.53 |    $0.06 |     4.3 |
|  10 | codex  |       10 |   2 |       47 |  20 |  11 |       63.4 |   16.4 |    18.2% | $0.48 |    $0.07 |     3.9 |
|  11 | codex  |       13 |   4 |       51 |  22 |  11 |       71.0 |   20.0 |    18.0% | $0.61 |    $0.08 |     4.3 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         6 |       26 |       40.1 |   14.1 |    20.5% |       – |
| all sources | Chao2     |        26 |       57 |       11.0 |   29.5 |    20.6% |       – |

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
| D32 | Preserved text ending in a newline adds an extra newline before the next HTML block on paste                                       | packages/text-dom/src/pasteRuns.ts:100 (htmlToRuns, write)                           |     6 |     1 | low      |
| D33 | An empty nested table can turn its enclosing cell's tab into a line break on paste                                                 | packages/text-dom/src/pasteWriter.ts:131 (createPasteWriter.openCell)                |     7 |     4 | medium   |
| D34 | Paste gives overlay stand-ins their parent's visibility                                                                            | packages/text-dom/src/pasteRuns.ts:73 (visitElement)                                 |     7 |     1 | low      |
| D35 | Paste makes strong text bold even where the browser resolves the weight to regular                                                 | packages/text-dom/src/runStyle.ts:155 (readTag)                                      |     7 |     3 | medium   |
| D36 | Clearing bold at the caret can discard an explicit regular weight                                                                  | packages/text-dom/src/selectionStyling.ts:163 (useSelectionStyling.applyStyle)       |     7 |     5 | medium   |
| D37 | A caret move requested while the edit container is absent is lost                                                                  | packages/text-dom/src/startEdit.ts:27 (useStartEdit)                                 |     7 |     5 | medium   |
| D38 | Clearing a node flag across all text can appear to work and then revert at commit                                                  | packages/text-dom/src/selectionStyling.ts:73 (canRewriteNode)                        |     7 |     2 | medium   |
| D39 | A paste at a numeric caret can split an emoji into two invalid characters                                                          | packages/text-dom/src/runSplice.ts:24 (replaceRunRange)                              |     7 |     2 | medium   |
| D40 | Standalone run rendering raises an absolute-size run by the wrong amount                                                           | packages/text-dom/src/runSizeCss.ts:35 (writeRise)                                   |     7 |     4 | medium   |
| D41 | Pasting a block with hidden text adds a newline between visible inline words                                                       | packages/text-dom/src/pasteRuns.ts:81 (visitElement)                                 |     8 |     4 | medium   |
| D42 | Relative weight on a semantic bold tag resolves against the tag itself                                                             | packages/text-dom/src/runStyle.ts:192 (readWeight)                                   |     8 |     1 | low      |
| D43 | A decoration reset in the longhand leaves the tag's default underline active in pasted text                                        | packages/text-dom/src/runStyle.ts:222 (readDecoration)                               |     8 |     3 | low      |
| D44 | Copying text that inherits a node's script loses its super- or subscript on paste                                                  | packages/text-dom/src/runSizeCss.ts:29 (writeRise)                                   |     8 |     1 | medium   |
| D45 | Inheriting an emphasis property fails to override a semantic tag's default emphasis                                                | packages/text-dom/src/runStyle.ts:290 (styleStateFromElement)                        |     8 |     4 | low      |
| D46 | A vertical-align override on a script tag can leave its default script active on paste                                             | packages/text-dom/src/runStyle.ts:251 (readSizeAndScript)                            |     8 |     1 | low      |
| D47 | Paste propagates ancestor decorations into inline blocks that do not display them                                                  | packages/text-dom/src/runStyle.ts:225 (readDecoration)                               |     8 |     2 | low      |
| D48 | Selected text keeps its old shared style after the host changes an inherited value                                                 | packages/text-dom/src/publishedRange.ts:54 (usePublishedRange.publishRange)          |     8 |     1 | medium   |
| D49 | Clipboard paste drops visible text in inline SVG                                                                                   | packages/text-dom/src/pasteRuns.ts:52 (visitChildren)                                |     9 |     2 | medium   |
| D50 | Pasting a table header loses the header's default bold                                                                             | packages/text-dom/src/runStyle.ts:154 (readTag)                                      |     9 |     1 | medium   |
| D51 | Unsetting the caps variant loses inherited small caps                                                                              | packages/text-dom/src/runStyle.ts:129 (cssFontVariant)                               |     9 |     1 | low      |
| D52 | Clearing a published range on close retains the previous edit's run data                                                           | packages/text-dom/src/sessionState.ts:21 (useSessionState)                           |    10 |     2 | low      |
| D53 | A pasted line separator at a block end creates an extra line                                                                       | packages/text-dom/src/pasteWriter.ts:97 (text)                                       |    10 |     1 | low      |
| D54 | A blank paragraph at the start of a later table cell disappears on paste                                                           | packages/text-dom/src/pasteWriter.ts:128 (openCell)                                  |    11 |     1 | medium   |
| D55 | HTML clipboard fragments ignore styles declared on the document root                                                               | packages/text-dom/src/pasteRuns.ts:31 (htmlToRuns)                                   |    11 |     1 | low      |
| D56 | A copied hard-break stand-in can add a second break between blocks on paste                                                        | packages/text-dom/src/pasteRuns.ts:73 (visitElement)                                 |    11 |     1 | medium   |
| D57 | Appending text after an emoji split across runs inherits the style of its invisible half                                           | packages/text-dom/src/runSplice.ts:48 (runStyleAt)                                   |    11 |     1 | low      |
