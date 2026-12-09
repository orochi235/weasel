# text.glyphs: saturation

Repeated blind reviews of the area `text.glyphs` (10 files, 810 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.48, or 40 occasions have run.
Stopped: the next occasion's chance of a new finding is under 20% (13.1%). The next defect should cost about $0.18. `skulkr scour report text.glyphs` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        0 |   0 |        0 |   0 |   0 |          – |      – |        – | $0.01 |        – |     0.1 |
|   2 | codex  |        8 |   8 |        8 |   8 |   0 |       22.0 |   14.0 |    77.8% | $0.25 |    $0.03 |     1.7 |
|   3 | codex  |        8 |   1 |        9 |   2 |   7 |        9.2 |    0.2 |     2.8% | $0.26 |    $0.06 |     2.0 |
|   4 | codex  |        9 |   3 |       12 |   5 |   1 |       15.8 |    3.8 |    17.6% | $0.34 |    $0.07 |     2.1 |
|   5 | codex  |        8 |   1 |       13 |   5 |   2 |       18.0 |    5.0 |    12.6% | $0.29 |    $0.09 |     1.9 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         6 |       13 |       18.2 |    5.2 |    13.1% |       – |
| all sources | Chao2     |         6 |       13 |        5.0 |    5.2 |    13.1% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                             | where                                                                    | first | codex | severity |
|-----|------------------------------------------------------------------------------------|--------------------------------------------------------------------------|------:|------:|----------|
| D1  | Clicking below text ending in a newline cannot reach the end of the text           | packages/text/src/hitTest.ts:86 (caretIndexAt)                           |     2 |     4 | medium   |
| D2  | Path conversion misreports registered fallback outlines as unregistered            | packages/text/src/glyphOutlines.ts:137 (placedGlyphOutline)              |     2 |     2 | medium   |
| D3  | Joining runs split off an Arabic letter that joins to a preceding ZWJ              | packages/text/src/joiningRuns.ts:39 (joiningRuns)                        |     2 |     4 | low      |
| D4  | Rotated runs are painted with different advances from the widths used for wrapping | packages/text/src/markdownRenderer.ts:63 (paintTracked)                  |     2 |     4 | medium   |
| D5  | The canvas markdown fill pass ignores a styled run's fill                          | packages/text/src/markdownRenderer.ts:183 (createMarkdownRenderer)       |     2 |     4 | medium   |
| D6  | Canvas start and end alignment use the wrong anchor in an inherited RTL context    | packages/text/src/markdownRenderer.ts:102 (alignShare)                   |     2 |     4 | medium   |
| D7  | Clicking past tightly tracked text can return an interior caret stop               | packages/text/src/hitTest.ts:110 (caretIndexAt)                          |     2 |     1 | low      |
| D8  | Styled RTL canvas text places its runs in left-to-right order                      | packages/text/src/markdownRenderer.ts:149 (createMarkdownRenderer, walk) |     2 |     4 | medium   |
| D9  | Fitting both axes omits the final empty line from the box height                   | packages/text/src/fitBoxToText.ts:36 (fitBoxToText)                      |     3 |     1 | medium   |
| D10 | Tracking on older Canvas contexts splits Arabic joining across letters             | packages/text/src/markdownRenderer.ts:78 (paintTracked)                  |     4 |     1 | medium   |
| D11 | Outline conversion silently drops a fallback glyph while its atlas bake is pending | packages/text/src/glyphOutlines.ts:137 (placedGlyphOutline)              |     4 |     2 | medium   |
| D12 | A failed outline-only registration can be misreported as a missing registration    | packages/text/src/glyphOutlines.ts:71 (assertOutlinable)                 |     4 |     1 | low      |
| D13 | A negative-width caret cell selects the wrong side of its midpoint.                | packages/text/src/hitTest.ts:107 (caretIndexAt)                          |     5 |     1 | low      |
