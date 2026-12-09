# ui.components.SwatchStrip: saturation

Repeated blind reviews of the area `ui.components.SwatchStrip` (10 files, 649 lines) at the frozen commit
`ed4dd0ac16`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.48, or 40 occasions have run.
Stopped: D2 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.15. `skulkr scour report ui.components.SwatchStrip` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.01 |    $0.01 |     0.2 |
|   2 | codex  |        6 |   6 |        7 |   7 |   0 |       17.5 |   10.5 |    75.0% | $0.19 |    $0.03 |     1.4 |
|   3 | codex  |        9 |   3 |       10 |   4 |   6 |       10.9 |    0.9 |    10.0% | $0.19 |    $0.04 |     1.5 |
|   4 | codex  |        9 |   4 |       14 |   8 |   1 |       24.5 |   10.5 |    29.5% | $0.24 |    $0.04 |     1.9 |
|   5 | codex  |        9 |   2 |       16 |   9 |   1 |       30.4 |   14.4 |    25.1% | $0.24 |    $0.05 |     1.6 |
|   6 | codex  |        4 |   0 |       16 |   7 |   3 |       22.8 |    6.8 |    15.3% | $0.20 |    $0.07 |     1.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         6 |       16 |       22.8 |    6.8 |    15.3% |       – |
| all sources | Chao2     |         6 |       16 |        6.0 |    6.8 |    15.3% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                      | where                                                                           | first | codex | severity |
|-----|---------------------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------------|------:|------:|----------|
| D1  | The strip silently switches back to a previously unavailable palette when it returns, replacing the fallback swatches the user is browsing. | packages/ui/src/components/SwatchStrip/SwatchStrip.tsx:99                       |     1 |     1 | low      |
| D2  | The default story reloads with three recent colors                                                                                          | packages/ui/src/components/SwatchStrip/SwatchStrip.stories.tsx:46 (Default)     |     2 |     5 | low      |
| D3  | Nearly opaque recents lose their opacity in the accessible label                                                                            | packages/ui/src/components/SwatchStrip/SwatchStrip.tsx:60 (describeColor)       |     2 |     5 | low      |
| D4  | Switching palettes on an arc removes the focused picker                                                                                     | packages/ui/src/components/SwatchStrip/SwatchStrip.tsx:137 (SwatchStrip)        |     2 |     3 | medium   |
| D5  | Distinct CSS colors can mark the wrong swatch current                                                                                       | packages/ui/src/components/SwatchStrip/SwatchStrip.tsx:66 (colorKey)            |     2 |     4 | low      |
| D6  | The arc lab shows a zero radius for a ring with no swatches to measure                                                                      | packages/ui/src/components/SwatchStrip/lab/useRingReading.ts:39 (readRings)     |     2 |     5 | low      |
| D7  | The arc story promises arrow navigation across a boundary the strip cannot cross                                                            | packages/ui/src/components/SwatchStrip/lab/SwatchArcView.tsx:59 (SwatchArcView) |     2 |     4 | low      |
| D8  | A blank value can mark an unrelated blank swatch current                                                                                    | packages/ui/src/components/SwatchStrip/SwatchStrip.tsx:71 (same)                |     3 |     1 | low      |
| D9  | Equivalent spellings of currentColor fail to match                                                                                          | packages/ui/src/components/SwatchStrip/SwatchStrip.tsx:66 (colorKey)            |     3 |     2 | low      |
| D10 | Arc readouts label the full spread as a plus-or-minus distance                                                                              | packages/ui/src/components/SwatchStrip/lab/SwatchArcView.tsx:15 (ringRows)      |     3 |     2 | low      |
| D11 | Standard’s Green and Orange swatches apply CSS colors that differ from the colors their names identify.                                     | packages/ui/src/components/SwatchStrip/palettes.ts:27 (STANDARD_PALETTE)        |     4 |     1 | low      |
| D12 | Ring readouts omit partly visible swatches.                                                                                                 | packages/ui/src/components/SwatchStrip/lab/useRingReading.ts:36 (readRings)     |     4 |     1 | low      |
| D13 | The arc lab allows radii that let the palette cover the recent ring’s hit targets.                                                          | packages/ui/src/components/SwatchStrip/lab/SwatchArc.stories.tsx:20 (OnAnArc)   |     4 |     1 | medium   |
| D14 | Applying a recent swatch on the inner ring drops keyboard focus.                                                                            | packages/ui/src/components/SwatchStrip/SwatchStrip.tsx:132 (SwatchStrip)        |     4 |     1 | medium   |
| D15 | Equivalent CSS color keyword aliases can leave the current swatch unmarked.                                                                 | packages/ui/src/components/SwatchStrip/SwatchStrip.tsx:66 (colorKey)            |     5 |     2 | low      |
| D16 | Adding a recents store remounts the existing palette controls.                                                                              | packages/ui/src/components/SwatchStrip/SwatchStrip.tsx:188 (SwatchStrip)        |     5 |     1 | low      |
