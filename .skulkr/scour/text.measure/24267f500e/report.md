# text.measure: saturation

Repeated blind reviews of the area `text.measure` (9 files, 841 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Stopped: D1 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.07. `skulkr scour report text.measure` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.01 |    $0.01 |     0.2 |
|   2 | codex  |        9 |   8 |        9 |   8 |   1 |       16.0 |    7.0 |    64.0% | $0.25 |    $0.03 |     2.0 |
|   3 | codex  |       11 |   5 |       14 |   8 |   5 |       18.3 |    4.3 |    23.4% | $0.24 |    $0.04 |     1.8 |
|   4 | codex  |       10 |   2 |       16 |   8 |   2 |       28.0 |   12.0 |    22.1% | $0.28 |    $0.05 |     2.1 |
|   5 | codex  |       14 |   6 |       22 |  12 |   4 |       36.4 |   14.4 |    22.9% | $0.34 |    $0.05 |     2.6 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         6 |       22 |       37.0 |   15.0 |    23.5% |       – |
| all sources | Chao2     |         6 |       22 |        5.0 |   15.0 |    23.5% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                           | where                                                                 | first | codex | severity |
|-----|----------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------|------:|------:|----------|
| D1  | If the supplied text renderer throws, label rendering leaves the drawing context modified and a saved state on the canvas stack. | packages/text/src/renderLabel.ts:40,56                                |     1 |     5 | medium   |
| D2  | Markdown tracking counts grapheme clusters split across styled runs twice.                                                       | packages/text/src/markdownText.ts:179 (layoutCanvasRuns, pieceWidth)  |     2 |     4 | medium   |
| D3  | Synthesized Markdown small caps separate combining accents from their letters.                                                   | packages/text/src/markdownText.ts:118 (segmentsOf)                    |     2 |     2 | medium   |
| D4  | Text measurement adds canvas context tracking on top of the requested tracking.                                                  | packages/text/src/measure/measureText.ts:38 (measuredWidth)           |     2 |     4 | medium   |
| D5  | Line-box measurement discards painted text with zero or negative net advance.                                                    | packages/text/src/measure/lineBoxes.ts:42 (textLineBoxes)             |     2 |     4 | medium   |
| D6  | Markdown lays out right-to-left styled runs in left-to-right order.                                                              | packages/text/src/markdownText.ts:205 (layoutCanvasRuns, commitLine)  |     2 |     4 | medium   |
| D7  | Wrapping a long Markdown line repeatedly rebuilds and measures the entire line prefix.                                           | packages/text/src/markdownText.ts:227 (layoutCanvasRuns, flatWidth)   |     2 |     1 | medium   |
| D8  | Drawing a label replaces the caller's pending canvas path.                                                                       | packages/text/src/renderLabel.ts:50 (renderLabel)                     |     2 |     4 | medium   |
| D9  | Negative tracking can give a Markdown block a negative width.                                                                    | packages/text/src/markdownText.ts:245 (layoutCanvasRuns)              |     2 |     1 | medium   |
| D10 | Canvas rich-text layout produces multiple lines in its documented single-line mode.                                              | packages/text/src/markdownText.ts:131 (layoutCanvasRuns)              |     3 |     1 | low      |
| D11 | Canvas rich-text lines lose the font height of their largest run when that run contains only whitespace.                         | packages/text/src/markdownText.ts:238 (layoutCanvasRuns)              |     3 |     1 | medium   |
| D12 | Soft-hyphen fitting can measure text in a different shaping context from the painted span.                                       | packages/text/src/measure/measureText.ts:87 (measureText)             |     3 |     2 | low      |
| D13 | Whitespace-only rows are reported as occupied text line boxes.                                                                   | packages/text/src/measure/lineBoxes.ts:42 (textLineBoxes)             |     3 |     1 | medium   |
| D14 | Overlapping property-font setup calls can leave the fetch and image mocks installed.                                             | packages/text/src/pbt.fixture.ts:135 (registerPropertyFont)           |     3 |     2 | low      |
| D15 | Blank lines lose the font size specified by their styled newline.                                                                | packages/text/src/markdownText.ts:216 (layoutCanvasRuns, commitLine)  |     4 |     2 | medium   |
| D16 | The property font helper leaves a global property behind when that property was originally absent.                               | packages/text/src/pbt.fixture.ts:135 (registerPropertyFont)           |     4 |     1 | low      |
| D17 | Markdown tab runs can paint the font's visible space glyph.                                                                      | packages/text/src/markdownText.ts:209 (layoutCanvasRuns)              |     5 |     1 | low      |
| D18 | Text line rectangles extend over hanging spaces and tabs.                                                                        | packages/text/src/measure/lineBoxes.ts:42 (textLineBoxes)             |     5 |     1 | medium   |
| D19 | Text bounds justify against the wrap width when the rendered command uses a different box width.                                 | packages/text/src/measure/measureTextBounds.ts:38 (measureTextBounds) |     5 |     1 | low      |
| D20 | Rotated Markdown runs are measured with kerning but painted at unkerned pen positions.                                           | packages/text/src/markdownText.ts:182 (layoutCanvasRuns)              |     5 |     1 | medium   |
| D21 | Invisible discretionary hyphens contribute tracking to 2D wrap widths.                                                           | packages/text/src/measure/measureText.ts:39 (measuredWidth)           |     5 |     1 | low      |
| D22 | Plain canvas measurement computes line breaks from the source case instead of the requested display case.                        | packages/text/src/measure/measureText.ts:78 (measureText)             |     5 |     1 | medium   |
