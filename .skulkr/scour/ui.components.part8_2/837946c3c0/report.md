# ui.components.part8_2: saturation

Repeated blind reviews of the area `ui.components.part8_2` (21 files, 1565 lines) at the frozen commit
`837946c3c0`, with no fixes between them, from `claude`, `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.48, or 40 occasions have run.
Stopped: D9 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.65. `skulkr scour report ui.components.part8_2` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | claude |        4 |   4 |        4 |   4 |   0 |          – |      – |        – | $1.12 |    $0.28 |     3.1 |
|   2 | claude |        2 |   0 |        4 |   2 |   2 |        4.5 |    0.5 |    11.1% | $0.84 |    $0.49 |     2.4 |
|   3 | claude |        4 |   2 |        6 |   4 |   0 |       10.0 |    4.0 |    30.0% | $1.34 |    $0.55 |     2.8 |
|   4 | claude |        3 |   1 |        7 |   5 |   0 |       14.5 |    7.5 |    33.0% | $1.03 |    $0.62 |     3.1 |
|   5 | claude |        4 |   1 |        8 |   5 |   1 |       12.0 |    4.0 |    26.7% | $0.95 |    $0.66 |     2.8 |
|   6 | codex  |        1 |   1 |        9 |   6 |   1 |       15.3 |    6.3 |    31.3% | $0.02 |    $0.59 |     0.1 |
|   7 | codex  |       15 |  13 |       22 |  17 |   3 |       63.3 |   41.3 |    48.7% | $0.38 |    $0.26 |     2.6 |
|   8 | codex  |       12 |   4 |       26 |  14 |   9 |       35.5 |    9.5 |    26.3% | $0.20 |    $0.23 |     1.6 |
|   9 | codex  |       15 |   1 |       27 |  11 |   4 |       40.4 |   13.4 |    16.8% | $0.28 |    $0.23 |     2.1 |
|  10 | codex  |       13 |   2 |       29 |  12 |   1 |       58.7 |   29.7 |    16.1% | $0.24 |    $0.22 |     1.9 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         5 |       24 |       37.3 |   13.3 |    15.5% |       – |
| all sources    | Chao2     |        10 |       29 |       10.0 |   29.7 |    16.1% |       – |
| claude × codex | Chapman   |         – |       29 |       55.3 |   26.3 |        – |       3 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                               | where                                                                                                                                   | first | claude | codex | severity |
|-----|--------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------------------------------------------------------------------------|------:|-------:|------:|----------|
| D1  | A standalone `SwatchButton` with a glyph draws the glyph over an ancestor, not the swatch                                            | packages/ui/src/components/SwatchGrid/SwatchGrid.module.css:2 (.grid > .swatch / .glyph)                                                |     1 |      1 |     0 | medium   |
| D2  | StatRow keys stats by label, so two stats with the same word collide                                                                 | packages/ui/src/components/StatRow/StatRow.tsx:64 (StatRow)                                                                             |     1 |      5 |     0 | low      |
| D3  | A `clock` stat's fixed width holds only up to five characters, so an elapsed time past an hour moves what follows it                 | packages/ui/src/components/StatRow/StatRow.module.css:40 (.clock .value)                                                                |     1 |      5 |     0 | low      |
| D4  | SpanStrip's slider keys ignore modifiers and swallow browser and OS shortcuts                                                        | packages/ui/src/components/SpanStrip/useSpanSeek.ts:33 (onKeyDown)                                                                      |     1 |      1 |     0 | low      |
| D5  | aria-label on StatRow's <dl> names an element with no role that can carry an accessible name                                         | packages/ui/src/components/StatRow/StatRow.tsx:62 (StatRow)                                                                             |     3 |      1 |     0 | low      |
| D6  | Spreading every span into Math.max throws a RangeError on very long span lists                                                       | packages/ui/src/components/SpanStrip/spanLayout.ts:77 (stripWindow), packages/ui/src/components/SpanStrip/spanLayout.ts:82 (placeSpans) |     3 |      1 |     2 | low      |
| D7  | Switch thumb sits off-center because the content-box track's 1px border pushes the 12px thumb 2px high and 2px short of the "on" end | packages/ui/src/components/Switch/Switch.module.css:12 (.track / .thumb)                                                                |     4 |      2 |     1 | low      |
| D8  | An arrow key pressed during a SpanStrip drag reports the seek as released while the pointer is still held                            | packages/ui/src/components/SpanStrip/useSpanSeek.ts:33 (onKeyDown)                                                                      |     5 |      1 |     2 | medium   |
| D9  | Removing the seek callback during a drag drops the release notification and can leave playback paused.                               | packages/ui/src/components/SpanStrip/useSpanSeek.ts:25,58                                                                               |     6 |      0 |     5 | medium   |
| D10 | The slider announces conflicting span names and positions outside a zoomed window.                                                   | packages/ui/src/components/SpanStrip/spanLayout.ts:109 (spokenAt)                                                                       |     7 |      0 |     3 | medium   |
| D11 | Fractional ruler steps can freeze rendering on an epoch-based clock.                                                                 | packages/ui/src/components/SpanStrip/SpanStrips.tsx:50 (rulerTicks)                                                                     |     7 |      0 |     4 | low      |
| D12 | A zero-valued stat tip is silently dropped.                                                                                          | packages/ui/src/components/StatRow/StatRow.tsx:44 (StatItem)                                                                            |     7 |      0 |     4 | low      |
| D13 | Stat tooltips use a trigger that emits a warning because it lacks a role.                                                            | packages/ui/src/components/StatRow/StatRow.tsx:46 (StatItem)                                                                            |     7 |      0 |     1 | low      |
| D14 | Swatch previews stay active after the pointer moves off the swatch.                                                                  | packages/ui/src/components/SwatchGrid/SwatchGrid.tsx:117 (SwatchGridLine)                                                               |     7 |      0 |     3 | medium   |
| D15 | Leaving the swatch palette with one input clears a preview still held by the other.                                                  | packages/ui/src/components/SwatchGrid/SwatchGrid.tsx:115 (SwatchGridLine)                                                               |     7 |      0 |     1 | low      |
| D16 | Ring spacing stays stale when a palette lead resizes on its own.                                                                     | packages/ui/src/components/SwatchGrid/SwatchRings.tsx:57 (useSwatchMetrics)                                                             |     7 |      0 |     4 | medium   |
| D17 | Ring arrow keys include swatches from nested palettes.                                                                               | packages/ui/src/components/SwatchGrid/SwatchRings.tsx:129 (RingGroup)                                                                   |     7 |      0 |     3 | medium   |
| D18 | Arrow navigation can stall on an overflowing closed ring.                                                                            | packages/ui/src/components/SwatchGrid/SwatchRings.tsx:231 (ringKeyDown)                                                                 |     7 |      0 |     1 | low      |
| D19 | Switch thumbs move outside the track under CSS-only RTL direction.                                                                   | packages/ui/src/components/Switch/Switch.module.css:56 (selected thumb)                                                                 |     7 |      0 |     1 | low      |
| D20 | Pointer seeking is offset from the displayed playhead near the strip edges.                                                          | packages/ui/src/components/SpanStrip/useSpanSeek.ts:44 (useSpanSeek)                                                                    |     7 |      0 |     4 | medium   |
| D21 | Fractional windows collapse to a single accessible slider value.                                                                     | packages/ui/src/components/SpanStrip/SpanStrip.tsx:44 (SpanStrip)                                                                       |     7 |      0 |     4 | low      |
| D22 | Removing a focused swatch can leave the palette's tab stop on the wrong color.                                                       | packages/ui/src/components/SwatchGrid/SwatchButton.tsx:105 (useSwatchStop)                                                              |     7 |      0 |     3 | medium   |
| D23 | Reusing a span object lets the first occurrence's label overflow into the next occurrence.                                           | packages/ui/src/components/SpanStrip/spanLayout.ts:88 (placeSpans)                                                                      |     8 |      0 |     3 | low      |
| D24 | Moving from a swatch onto its ring's scroll band leaves a stale hover readout.                                                       | packages/ui/src/components/SwatchGrid/SwatchRings.tsx:148 (RingGroup)                                                                   |     8 |      0 |     1 | low      |
| D25 | Inner-ring swatches can lose their only keyboard route back to the preceding ring.                                                   | packages/ui/src/components/SwatchGrid/SwatchRings.tsx:209 (ringStep)                                                                    |     8 |      0 |     2 | medium   |
| D26 | The switch's keyboard focus indicator can disappear in forced-colors mode.                                                           | packages/ui/src/components/Switch/Switch.module.css:34 (.switch[data-focus-visible] .track)                                             |     8 |      0 |     1 | medium   |
| D27 | Zero-duration spans still paint a segment.                                                                                           | packages/ui/src/components/SpanStrip/spanLayout.ts:84 (placeSpans)                                                                      |     9 |      0 |     1 | low      |
| D28 | A tight curve causes separate palette groups to overlap.                                                                             | packages/ui/src/components/SwatchGrid/ringPlan.ts:85 (ringsOf)                                                                          |    10 |      0 |     1 | medium   |
| D29 | Multi-line stat labels misalign the figures within a row.                                                                            | packages/ui/src/components/StatRow/StatRow.module.css:12 (StatRow styles)                                                               |    10 |      0 |     1 | low      |
| D30 | An empty conditional Switch label suppresses its enclosing Field name                                                                | packages/ui/src/components/Switch/Switch.tsx:67 (Switch)                                                                                |     – |      0 |     0 | medium   |
| D31 | Mixed switches leave the native checkbox state binary                                                                                | packages/ui/src/components/Switch/Switch.tsx:56 (Switch)                                                                                |     – |      0 |     0 | medium   |
| D32 | The Switch keyboard focus indicator disappears in forced-colors mode.                                                                | packages/ui/src/components/Switch/Switch.module.css:34 (focused track)                                                                  |     – |      0 |     0 | low      |
| D33 | React Aria SwitchContext cannot initialize or control the wrapped switch.                                                            | packages/ui/src/components/Switch/Switch.tsx:73 (Switch)                                                                                |     – |      0 |     0 | medium   |
