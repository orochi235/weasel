# ui.components.SwatchGrid: saturation

Repeated blind reviews of the area `ui.components.SwatchGrid` (10 files, 1129 lines) at the frozen commit
`06357968c5`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.26, or 40 occasions have run.
Stopped: D3 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.21. `skulkr scour report ui.components.SwatchGrid` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        6 |   6 |        6 |   6 |   0 |          – |      – |        – | $0.55 |    $0.09 |     2.7 |
|   2 | codex  |        8 |   4 |       10 |   6 |   4 |       12.3 |    2.3 |    18.4% | $0.52 |    $0.11 |     2.8 |
|   3 | codex  |        8 |   2 |       12 |   6 |   2 |       18.0 |    6.0 |    20.5% | $0.43 |    $0.12 |     1.8 |
|   4 | codex  |       12 |   4 |       16 |   8 |   2 |       28.0 |   12.0 |    20.2% | $0.54 |    $0.13 |     2.6 |
|   5 | codex  |        9 |   1 |       17 |   7 |   3 |       23.5 |    6.5 |    13.4% | $0.45 |    $0.15 |     1.9 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| claude      | Chao2     |         5 |        1 |        1.0 |    0.0 |     0.0% |       – |
| codex       | Chao2     |        10 |       26 |       39.6 |   13.6 |    16.4% |       – |
| all sources | Chao2     |        15 |       27 |        5.0 |   16.8 |    18.2% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                       | where                                                                                      | first | codex | severity |
|-----|----------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | A standalone `SwatchButton` with a glyph draws the glyph over an ancestor, not the swatch    | packages/ui/src/components/SwatchGrid/SwatchGrid.module.css:2 (.grid > .swatch / .glyph)   |     – |     0 | medium   |
| D2  | Removing a focused swatch can leave the palette's tab stop on the wrong color.               | packages/ui/src/components/SwatchGrid/SwatchButton.tsx:105 (useSwatchStop)                 |     – |     0 | medium   |
| D3  | The hover readout keeps showing a swatch after the pointer has left it                       | packages/ui/src/components/SwatchGrid/swatchReadout.ts:41 (useSwatchReadout)               |     1 |     5 | medium   |
| D4  | Adding a recent-colors store can make the preset palette disappear                           | packages/ui/src/components/SwatchGrid/ringPlan.ts:100 (shareFoldedRings)                   |     1 |     5 | medium   |
| D5  | Arrow keys reverse direction at a clipped swatch on an RTL ring                              | packages/ui/src/components/SwatchGrid/SwatchRings.tsx:264 (ringSpotOf)                     |     1 |     5 | medium   |
| D6  | Removing a focused swatch can leave its name in the readout indefinitely                     | packages/ui/src/components/SwatchGrid/swatchReadout.ts:21 (useSwatchReadout)               |     1 |     5 | medium   |
| D7  | Neighboring grid swatches can paint over the keyboard focus outline                          | packages/ui/src/components/SwatchGrid/SwatchGrid.module.css:48 (.swatch:focus-visible)     |     1 |     1 | low      |
| D8  | SwatchButton accepts a native aria-pressed prop and silently overwrites it                   | packages/ui/src/components/SwatchGrid/SwatchButton.tsx:124 (SwatchButtonProps)             |     1 |     2 | low      |
| D9  | Focusing the lead of a curved palette leaves the previous swatch showing in the readout      | packages/ui/src/components/SwatchGrid/swatchReadout.ts:50 (useSwatchReadout)               |     2 |     3 | medium   |
| D10 | The Pinned story disables pinned swatches when options have explicit ids                     | packages/ui/src/components/SwatchGrid/SwatchGrid.stories.tsx:79 (Pinned)                   |     2 |     4 | low      |
| D11 | Changing the theme gap can leave ring spacing at the old value                               | packages/ui/src/components/SwatchGrid/swatchMetrics.ts:24 (readMetrics)                    |     2 |     3 | low      |
| D12 | A swatch that is explicitly enabled is styled as disabled                                    | packages/ui/src/components/SwatchGrid/SwatchGrid.module.css:111 (disabled swatch selector) |     2 |     2 | low      |
| D13 | Folded palettes can reserve nearly the entire arc for the gap between them                   | packages/ui/src/components/SwatchGrid/ringPlan.ts:113 (splitRing)                          |     3 |     1 | medium   |
| D14 | A focused palette disabled without a reason still responds to arrow-key navigation           | packages/ui/src/components/SwatchGrid/SwatchGrid.tsx:130 (SwatchGridLine)                  |     3 |     2 | medium   |
| D15 | Palettes can be given rings that the clearance check already rejected                        | packages/ui/src/components/SwatchGrid/SwatchRings.tsx:63 (SwatchRings)                     |     4 |     1 | medium   |
| D16 | Applying a recent color can leave keyboard focus on a swatch that is no longer visible       | packages/ui/src/components/SwatchGrid/ringFocus.ts:19 (useRingFocus)                       |     4 |     1 | medium   |
| D17 | A disabled standalone SwatchButton still runs the press handlers passed to it                | packages/ui/src/components/SwatchGrid/SwatchButton.tsx:168 (SwatchButton)                  |     4 |     1 | medium   |
| D18 | Ring layout ignores a text direction set by the palette's class and uses the wrong direction | packages/ui/src/components/SwatchGrid/SwatchRings.tsx:57 (SwatchRings)                     |     4 |     1 | low      |
| D19 | A fold can put a palette on a ring too small to show even one swatch                         | packages/ui/src/components/SwatchGrid/ringPlan.ts:84 (ringsOf)                             |     5 |     1 | medium   |
| D20 | Ring arrow keys include swatches from nested palettes.                                       | packages/ui/src/components/SwatchGrid/SwatchRings.tsx:129 (RingGroup)                      |     – |     0 | medium   |
| D21 | Swatch previews stay active after the pointer moves off the swatch.                          | packages/ui/src/components/SwatchGrid/SwatchGrid.tsx:117 (SwatchGridLine)                  |     – |     0 | medium   |
| D22 | Leaving the swatch palette with one input clears a preview still held by the other.          | packages/ui/src/components/SwatchGrid/SwatchGrid.tsx:115 (SwatchGridLine)                  |     – |     0 | low      |
| D23 | Ring spacing stays stale when a palette lead resizes on its own.                             | packages/ui/src/components/SwatchGrid/SwatchRings.tsx:57 (useSwatchMetrics)                |     – |     0 | medium   |
| D24 | Arrow navigation can stall on an overflowing closed ring.                                    | packages/ui/src/components/SwatchGrid/SwatchRings.tsx:231 (ringKeyDown)                    |     – |     0 | low      |
| D25 | Moving from a swatch onto its ring's scroll band leaves a stale hover readout.               | packages/ui/src/components/SwatchGrid/SwatchRings.tsx:148 (RingGroup)                      |     – |     0 | low      |
| D26 | Inner-ring swatches can lose their only keyboard route back to the preceding ring.           | packages/ui/src/components/SwatchGrid/SwatchRings.tsx:209 (ringStep)                       |     – |     0 | medium   |
| D27 | A tight curve causes separate palette groups to overlap.                                     | packages/ui/src/components/SwatchGrid/ringPlan.ts:85 (ringsOf)                             |     – |     0 | medium   |
