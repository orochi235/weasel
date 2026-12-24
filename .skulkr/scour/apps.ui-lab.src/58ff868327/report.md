# apps.ui-lab.src: saturation

Repeated blind reviews of the area `apps.ui-lab.src` (40 files, 2034 lines) at the frozen commit
`58ff868327`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.26, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.12. `skulkr scour report apps.ui-lab.src` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        5 |   5 |        5 |   5 |   0 |          – |      – |        – | $0.47 |    $0.09 |     1.4 |
|   2 | codex  |        8 |   5 |       10 |   7 |   3 |       14.1 |    4.1 |    29.0% | $0.47 |    $0.09 |     1.3 |
|   3 | codex  |        9 |   4 |       14 |   9 |   2 |       27.5 |   13.5 |    33.5% | $0.54 |    $0.11 |     1.8 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         4 |       14 |       29.2 |   15.2 |    35.6% |       – |
| claude      | Chao2     |        18 |        1 |        1.0 |    0.0 |     0.0% |       – |
| all sources | Chao2     |        22 |       15 |        3.0 |   23.9 |    42.7% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                              | where                                                                                    | first | codex | severity |
|-----|-------------------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | The Bar-on-an-arc lab treats any overlay on the page that has a placement as the bar's popover, so it can measure the wrong element | packages/ui/src/components/Bar/lab/useBarMeasure.ts:52 (read)                            |     – |     0 | low      |
| D2  | The ui-lab root never clips overflow, so the page can scroll                                                                        | apps/ui-lab/src/app.css:1 (html, body, #root)                                            |     – |     0 | low      |
| D3  | Segmented lab exports target Button rules                                                                                           | packages/ui/src/components/Button/lab/buttonLabConfig.ts:103 (exportDeltas)              |     – |     0 | medium   |
| D4  | Variant and Label controls have no effect on the default lab target                                                                 | packages/ui/src/components/Button/lab/ButtonLabView.tsx:21 (Target)                      |     – |     0 | low      |
| D5  | The magnified lab preview crops tall buttons within the available settings                                                          | packages/ui/src/components/Button/lab/ButtonLab.stories.module.css:14 (.stage and .zoom) |     – |     0 | low      |
| D6  | The gloss endpoint slider moves the endpoint in the opposite direction                                                              | packages/ui/src/components/Button/lab/ButtonLab.stories.tsx:37 (Lab)                     |     – |     0 | low      |
| D7  | The Grid backdrop renders horizontal stripes instead of a grid.                                                                     | packages/ui/src/components/Button/lab/ButtonLab.stories.module.css:64 (.grid)            |     – |     0 | low      |
| D8  | Exported Button Lab shape changes can make drawn button dimensions differ from measured dimensions.                                 | packages/ui/src/components/Button/lab/buttonLabConfig.ts:95 (SHIPS_AS)                   |     – |     0 | medium   |
| D9  | The lab exports glass settings that have no effect on the selected button variant.                                                  | packages/ui/src/components/Button/lab/buttonLabConfig.ts:103 (exportDeltas)              |     – |     0 | low      |
| D10 | The arc lab brings back a mixed state after the user resolves it                                                                    | packages/ui/src/components/Segmented/lab/SegmentsArcView.tsx:48 (SegmentsArcView)        |     – |     0 | low      |
| D11 | The arc lab shows a zero radius for a ring with no swatches to measure                                                              | packages/ui/src/components/SwatchStrip/lab/useRingReading.ts:39 (readRings)              |     – |     0 | low      |
| D12 | The arc story promises arrow navigation across a boundary the strip cannot cross                                                    | packages/ui/src/components/SwatchStrip/lab/SwatchArcView.tsx:59 (SwatchArcView)          |     – |     0 | low      |
| D13 | Arc readouts label the full spread as a plus-or-minus distance                                                                      | packages/ui/src/components/SwatchStrip/lab/SwatchArcView.tsx:15 (ringRows)               |     – |     0 | low      |
| D14 | Ring readouts omit partly visible swatches.                                                                                         | packages/ui/src/components/SwatchStrip/lab/useRingReading.ts:36 (readRings)              |     – |     0 | low      |
| D15 | The arc lab allows radii that let the palette cover the recent ring’s hit targets.                                                  | packages/ui/src/components/SwatchStrip/lab/SwatchArc.stories.tsx:20 (OnAnArc)            |     – |     0 | medium   |
| D16 | The lab displays the wrong reorder shortcut on Windows and Linux.                                                                   | packages/ui/src/components/ToolbarDock/lab/ToolbarDock.stories.tsx:68 (DockLab)          |     – |     0 | low      |
| D17 | The radio arc story restores an old selection when its choices return.                                                              | packages/ui/src/components/RadioGroup/lab/RadioArcView.tsx:42 (RadioArcView)             |     – |     0 | low      |
| D18 | The arc story reselects a removed section when the tab count grows                                                                  | packages/ui/src/components/Tabs/lab/TabsArcView.tsx:39 (TabsArcView)                     |     – |     0 | low      |
| D19 | The scroll-offset readout falls back to zero when no item fits                                                                      | apps/ui-lab/src/bar/useBarMeasure.ts:68 (offsetOf)                                       |     1 |     3 | medium   |
| D20 | Unlinking the sliders can restore a stale straight value                                                                            | apps/ui-lab/src/slider/SliderArcView.tsx:23 (useTwinThumbs)                              |     1 |     3 | medium   |
| D21 | The straight slider becomes shorter than the arc at wide sweeps                                                                     | apps/ui-lab/src/slider/SliderArc.stories.module.css:15 (.line)                           |     1 |     3 | medium   |
| D22 | Changing knobs leaves old export code visible                                                                                       | apps/ui-lab/src/button/ButtonLabView.tsx:62 (ButtonLabView)                              |     1 |     2 | medium   |
| D23 | The top segmented bar restores a choice that was removed                                                                            | apps/ui-lab/src/segmented/SegmentsArcView.tsx:29 (SegmentsArcView)                       |     1 |     2 | low      |
| D24 | Intentional differences between unlinked slider twins are flagged as mismatches                                                     | apps/ui-lab/src/slider/SliderArcView.tsx:84 (SliderArcView)                              |     2 |     1 | low      |
| D25 | Changing the Accent knob for a neutral or ghost button has no effect on its preview                                                 | apps/ui-lab/src/button/ButtonLab.stories.tsx:20 (Lab)                                    |     2 |     1 | low      |
| D26 | Exporting a confirm glass adjustment also changes neutral buttons                                                                   | apps/ui-lab/src/button/buttonLabExport.ts:43 (buttonDeltas)                              |     2 |     1 | low      |
| D27 | Exported font weight discards the theme's medium weight                                                                             | apps/ui-lab/src/button/buttonLabExport.ts:10 (SHIPS_AS)                                  |     2 |     1 | low      |
| D28 | The segmented height export leaves curved and grid row sizing at the old height                                                     | apps/ui-lab/src/button/buttonLabExport.ts:16 (SEGMENTED_SHIPS_AS)                        |     2 |     1 | medium   |
| D29 | The Bar lab calculates positions from the wrong end in RTL                                                                          | apps/ui-lab/src/bar/BarArcView.tsx:34 (BarArcView)                                       |     3 |     1 | medium   |
| D30 | Rounded item widths accumulate error in the bar's scroll readout                                                                    | apps/ui-lab/src/bar/useBarMeasure.ts:69 (offsetOf)                                       |     3 |     1 | low      |
| D31 | Export gives no feedback when the clipboard write fails                                                                             | apps/ui-lab/src/button/ButtonLabView.tsx:41 (exportNow)                                  |     3 |     1 | low      |
| D32 | The button height and font exports target md even when the sample is drawn at sm                                                    | apps/ui-lab/src/button/ButtonLabView.tsx:29 (Target)                                     |     3 |     1 | low      |
