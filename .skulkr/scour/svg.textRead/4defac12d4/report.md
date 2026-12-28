# svg.textRead: saturation

Repeated blind reviews of the area `svg.textRead` (10 files, 1722 lines) at the frozen commit
`4defac12d4`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.36, or 40 occasions have run.
Stopped: D36 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.16. `skulkr ledger report svg.textRead` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |       10 |  10 |       10 |  10 |   0 |          – |      – |        – | $0.52 |    $0.05 |     3.0 |
|   2 | codex  |       13 |   7 |       17 |  11 |   6 |       22.0 |    5.0 |    22.9% | $0.59 |    $0.07 |     3.6 |
|   3 | codex  |       13 |   7 |       24 |  16 |   4 |       45.3 |   21.3 |    35.6% | $0.53 |    $0.07 |     2.8 |
|   4 | codex  |       12 |   3 |       27 |  15 |   6 |       41.1 |   14.1 |    24.7% | $0.52 |    $0.08 |     3.0 |
|   5 | codex  |       12 |   1 |       28 |  12 |   8 |       35.2 |    7.2 |    15.0% | $0.54 |    $0.10 |     2.8 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| claude      | Chao2     |         8 |        0 |        0.0 |    0.0 |     0.0% |       – |
| codex       | Chao2     |        16 |       33 |       43.5 |   10.5 |    20.6% |       – |
| all sources | Chao2     |        24 |       33 |        5.0 |   10.8 |    21.2% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                         | where                                                            | first | codex | severity |
|-----|----------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------|------:|------:|----------|
| D1  | Combined horizontal position lists use the definition's font size for tspan lengths inside a use instance      | packages/svg/src/glyphShifts.ts:272 (foldTextPositions)          |     – |     0 | medium   |
| D2  | Glyph spacing conversion applies moves for nonexistent glyphs                                                  | packages/svg/src/glyphShifts.ts:182 (placeRun)                   |     – |     0 | medium   |
| D3  | Absolute glyph positions lose their individual text anchors                                                    | packages/svg/src/glyphShifts.ts:295 (foldTextPositions)          |     – |     0 | medium   |
| D4  | An RTL leading dx is discarded when no font can measure the run                                                | packages/svg/src/glyphShifts.ts:169 (placeRun)                   |     – |     0 | medium   |
| D5  | Horizontal glyph shifts are applied to the wrong visual side inside left-to-right mixed-direction text         | packages/svg/src/glyphShifts.ts:168 (placeRun)                   |     – |     0 | medium   |
| D6  | Nested tspans lose CDATA text.                                                                                 | packages/svg/src/nestedTspans.ts:95 (tspanStretches)             |     – |     0 | medium   |
| D7  | Nested tspans with display:none still draw text and consume positions.                                         | packages/svg/src/nestedTspans.ts:93 (tspanStretches)             |     – |     0 | medium   |
| D8  | Nested tspans consume position slots for whitespace the SVG renderer discards.                                 | packages/svg/src/nestedTspans.ts:90 (tspanStretches)             |     – |     0 | medium   |
| D9  | Nested tspan rotation loses a value after a preserved space                                                    | packages/svg/src/nestedTspans.ts:139 (tspanStretches)            |     – |     0 | medium   |
| D10 | Deeply nested tspans bypass the SVG nesting limit                                                              | packages/svg/src/nestedTspans.ts:151 (keptIn)                    |     – |     0 | low      |
| D11 | A text instance loses the language set on its use element                                                      | packages/svg/src/textLang.ts:13 (inheritedLang)                  |     – |     0 | medium   |
| D12 | Nested positioning lists misindex glyphs across a whitespace-mode override                                     | packages/svg/src/textWhitespace.ts:33 (KeptChars.take)           |     – |     0 | medium   |
| D13 | white-space:initial inherits whitespace preservation from its parent instead of resetting to the initial value | packages/svg/src/textWhitespace.ts:17 (preservesSpace)           |     – |     0 | medium   |
| D14 | A text instance ignores white-space set on its use element                                                     | packages/svg/src/textWhitespace.ts:16 (preservesSpace)           |     – |     0 | medium   |
| D15 | The two-keyword form of CSS white-space loses preserved spaces                                                 | packages/svg/src/textWhitespace.ts:22 (preservesSpace)           |     – |     0 | low      |
| D16 | A first tspan's absolute x is ignored.                                                                         | packages/svg/src/readRuns.ts:85 (readRuns)                       |     – |     0 | medium   |
| D17 | Text measures its box before defaulting SVG direction to ltr.                                                  | packages/svg/src/readText.ts:154 (parseTextElement)              |     – |     0 | low      |
| D18 | Fontless text width estimation ignores styled run sizes.                                                       | packages/svg/src/readText.ts:46 (laidOutWidth)                   |     – |     0 | medium   |
| D19 | SVG text is measured before the declared tab size takes effect.                                                | packages/svg/src/readText.ts:188 (parseTextElement)              |     – |     0 | low      |
| D20 | SVG text import ignores individual spans’ xml:space overrides.                                                 | packages/svg/src/readRuns.ts:96                                  |     – |     0 | medium   |
| D21 | Standalone CDATA text disappears when there is no x or dx attribute.                                           | packages/svg/src/readRuns.ts:66 (readRuns)                       |     – |     0 | medium   |
| D22 | Display-none tspans contribute visible text and advance.                                                       | packages/svg/src/readRuns.ts:58 (readRuns)                       |     – |     0 | medium   |
| D23 | A nested relative font size resolves against the text root.                                                    | packages/svg/src/readRuns.ts:181 (readTspanRun)                  |     – |     0 | medium   |
| D24 | Normal letter spacing on a tspan inherits the surrounding tracking.                                            | packages/svg/src/readRuns.ts:185 (readTspanRun)                  |     – |     0 | medium   |
| D25 | A tspan cannot reset an outer tspan's baseline shift to zero.                                                  | packages/svg/src/readRuns.ts:186 (readTspanRun)                  |     – |     0 | medium   |
| D26 | Absolute baseline shifts inside nested tspans use the wrong em denominator.                                    | packages/svg/src/readRuns.ts:187 (readTspanRun)                  |     – |     0 | medium   |
| D27 | Tspan color overrides leave inherited currentColor paints unchanged.                                           | packages/svg/src/readRuns.ts:201 (readTspanRun)                  |     – |     0 | medium   |
| D28 | Tspan non-scaling stroke is ignored on its own.                                                                | packages/svg/src/readRuns.ts:205 (readTspanRun)                  |     – |     0 | medium   |
| D29 | A declared line count can make SVG text import exhaust memory.                                                 | packages/svg/src/readRuns.ts:84 (readRuns)                       |     – |     0 | low      |
| D30 | Initial typography declarations on a tspan fail to reset the parent's settings.                                | packages/svg/src/readRuns.ts:171 (readTspanRun)                  |     – |     0 | medium   |
| D31 | SVG import drops tspan opacity.                                                                                | packages/svg/src/readRuns.ts:198 (readTspanRun)                  |     – |     0 | medium   |
| D32 | Explicit baseline-shift inheritance drops the enclosing text's shift.                                          | packages/svg/src/readRuns.ts:61 (readRuns)                       |     – |     0 | low      |
| D33 | Reused text can compute its vertical position from the wrong font size.                                        | packages/svg/src/readText.ts:136 (parseTextElement)              |     – |     0 | medium   |
| D34 | A text span inherits a screen-pinned (non-scaling) stroke that SVG keeps on its parent                         | packages/svg/src/readRuns.ts:322 (readTspanRun)                  |     – |     0 | medium   |
| D35 | Text round-trip adds namespaced metadata to the visible label                                                  | packages/svg/src/readRuns.ts:96 (readRuns)                       |     – |     0 | medium   |
| D36 | Empty xml:lang on a tspan leaves inherited Turkish casing active                                               | packages/svg/src/textRead/readRuns.ts:354 (readTspanRun)         |     1 |     5 | medium   |
| D37 | Position measurement treats a stated zero-pitch line break as continuation                                     | packages/svg/src/textRead/readRuns.ts:166 (lineOpenings)         |     1 |     5 | medium   |
| D38 | Preserved leading spaces fail to establish the text's position                                                 | packages/svg/src/textRead/readRuns.ts:121 (readRuns)             |     1 |     3 | medium   |
| D39 | A nested stretch drops dx on an ordinary space that survives                                                   | packages/svg/src/textRead/nestedTspans.ts:150 (tspanStretches)   |     1 |     2 | medium   |
| D40 | The fallback text box undercounts lines separated by hard breaks other than LF                                 | packages/svg/src/textRead/readText.ts:200 (parseTextElement)     |     1 |     5 | medium   |
| D41 | Font-relative text positioning uses two sizes when the text has font-size zero                                 | packages/svg/src/textRead/glyphShifts.ts:363 (TextShifts)        |     1 |     4 | medium   |
| D42 | A fallback width ignores requested tracking                                                                    | packages/svg/src/textRead/readText.ts:66 (estimatedWidth)        |     1 |     2 | medium   |
| D43 | Large glyph-positioned labels can exceed the JavaScript argument limit                                         | packages/svg/src/textRead/glyphTurns.ts:79 (turnRuns)            |     1 |     1 | low      |
| D44 | Imported x-list warning gives the wrong direction for mixed LTR text                                           | packages/svg/src/textRead/glyphShifts.ts:270 (measureLine)       |     1 |     1 | low      |
| D45 | A tspan's initial font family does not reset the inherited face                                                | packages/svg/src/textRead/readRuns.ts:327 (readTspanRun)         |     1 |     2 | medium   |
| D46 | Whitespace that survives SVG collapse can disable positioning lists                                            | packages/svg/src/textRead/glyphShifts.ts:28 (collapsesWithin)    |     2 |     4 | medium   |
| D47 | Nested rotation values are sliced against a different character stream than placement                          | packages/svg/src/textRead/nestedTspans.ts:150 (tspanStretches)   |     2 |     1 | medium   |
| D48 | A tspan with an invalid baseline shift drops the text's valid shift                                            | packages/svg/src/textRead/readRuns.ts:37 (declaresShift)         |     2 |     2 | medium   |
| D49 | An outer tspan's explicit line count disappears when its first glyph is in an inner span                       | packages/svg/src/textRead/nestedTspans.ts:141 (tspanStretches)   |     2 |     2 | low      |
| D50 | Horizontal compensation for the first line displaces later lines                                               | packages/svg/src/textRead/glyphShifts.ts:332 (foldTextPositions) |     2 |     1 | medium   |
| D51 | A flattened hidden link paints its text under a visible text element                                           | packages/svg/src/textRead/readRuns.ts:31 (hiddenFlat)            |     2 |     1 | medium   |
| D52 | A horizontal glyph shift after a preserved tab never reaches the glyph                                         | packages/svg/src/textRead/glyphShifts.ts:200 (placeRun)          |     2 |     2 | medium   |
| D53 | Nesting changes how an accepted rotate list is tokenized                                                       | packages/svg/src/textRead/nestedTspans.ts:62 (tokensOf)          |     3 |     1 | low      |
| D54 | A nested tspan reuses stale whitespace state for following siblings                                            | packages/svg/src/textRead/nestedTspans.ts:140 (tspanStretches)   |     3 |     1 | medium   |
| D55 | Absolute x chunks are anchored using kerning from the next chunk                                               | packages/svg/src/textRead/textChunks.ts:10 (advancesOf)          |     3 |     3 | medium   |
| D56 | A horizontal move at a bidi run boundary can move letters before the target                                    | packages/svg/src/textRead/glyphShifts.ts:184 (placeRun)          |     3 |     3 | medium   |
| D57 | A hidden subtree supplies the baseline scale for visible text                                                  | packages/svg/src/textRead/readText.ts:75 (firstRunSize)          |     3 |     1 | medium   |
| D58 | Tspan opacity is applied per glyph paint instead of to the composited span                                     | packages/svg/src/textRead/readRuns.ts:217 (ChainStyle.run)       |     3 |     1 | medium   |
| D59 | Large positioning lists can throw during run expansion                                                         | packages/svg/src/textRead/glyphShifts.ts:200 (placeRun)          |     3 |     1 | low      |
| D60 | A nested superscript in smaller text rises by the root font size                                               | packages/svg/src/textRead/readRuns.ts:212 (ChainStyle.run)       |     4 |     2 | medium   |
| D61 | Glyph position measurement ignores the saved tab size                                                          | packages/svg/src/textRead/readText.ts:192 (parseTextElement)     |     4 |     2 | medium   |
| D62 | Wrapping a glyph in an unstyled tspan changes how the text's own x and y lists are imported                    | packages/svg/src/textRead/readRuns.ts:113 (readRuns)             |     4 |     1 | medium   |
| D63 | Combining sequences can swallow a nonzero horizontal glyph shift                                               | packages/svg/src/textRead/glyphShifts.ts:196 (placeRun)          |     5 |     1 | medium   |
