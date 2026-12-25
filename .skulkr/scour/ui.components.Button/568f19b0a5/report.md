# ui.components.Button: saturation

Repeated blind reviews of the area `ui.components.Button` (11 files, 1396 lines) at the frozen commit
`568f19b0a5`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D28 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.20. `skulkr scour report ui.components.Button` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.21 |    $0.21 |     0.2 |
|   2 | codex  |        1 |   0 |        1 |   0 |   1 |        1.0 |    0.0 |     0.0% | $0.01 |    $0.23 |     0.1 |
|   3 | codex  |       12 |  12 |       13 |  12 |   1 |       35.0 |   22.0 |    79.1% | $0.24 |    $0.04 |     2.4 |
|   4 | codex  |       15 |   6 |       19 |   9 |  10 |       22.0 |    3.0 |    17.8% | $0.23 |    $0.04 |     2.0 |
|   5 | codex  |       11 |   5 |       24 |  13 |   6 |       35.3 |   11.3 |    26.4% | $0.20 |    $0.04 |     1.5 |
|   6 | codex  |       12 |   3 |       27 |  11 |   9 |       32.6 |    5.6 |    15.9% | $0.20 |    $0.04 |     1.7 |
|   7 | codex  |        5 |   5 |       32 |  16 |   9 |       44.2 |   12.2 |    23.6% | $0.29 |    $0.04 |     0.9 |
|   8 | codex  |        7 |   4 |       36 |  17 |  12 |       46.5 |   10.5 |    22.1% | $0.31 |    $0.05 |     1.3 |
|   9 | codex  |        5 |   4 |       40 |  20 |  13 |       53.7 |   13.7 |    24.9% | $0.31 |    $0.05 |     1.2 |
|  10 | codex  |        6 |   1 |       41 |  18 |  14 |       51.4 |   10.4 |    20.5% | $0.31 |    $0.06 |     1.1 |
|  11 | codex  |        5 |   2 |       43 |  20 |  12 |       58.2 |   15.2 |    22.3% | $0.29 |    $0.06 |     0.9 |
|  12 | codex  |        5 |   1 |       44 |  19 |  14 |       55.8 |   11.8 |    19.5% | $0.28 |    $0.07 |     0.9 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         6 |       17 |       22.3 |    5.3 |    18.8% |       – |
| all sources | Chao2     |        12 |       44 |       12.0 |   11.8 |    19.5% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                       | where                                                                                      | first | codex | severity |
|-----|------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | domButton.measure drops fullWidth, so a full-width button measures at its intrinsic width but draws at 100% of its container | packages/ui/src/components/Button/Button.tsx:221 (domButton.measure)                       |     1 |     2 | low      |
| D2  | Pressed link buttons acquire the boxed toggle treatment                                                                      | packages/ui/src/components/Button/Button.module.css:293 (.pressed modifier)                |     3 |     2 | low      |
| D3  | An icon-only link keeps the boxed button width                                                                               | packages/ui/src/components/Button/Button.module.css:125 (.iconOnly size rule)              |     3 |     1 | low      |
| D4  | Native raw HTML content throws even with no children supplied                                                                | packages/ui/src/components/Button/Button.tsx:174 (Button)                                  |     3 |     2 | medium   |
| D5  | Measured labels count whitespace the DOM collapses                                                                           | packages/ui/src/components/Button/Button.tsx:190 (buttonFaceOf)                            |     3 |     3 | medium   |
| D6  | Non-SVG icons can make buttons wider than their measured width                                                               | packages/ui/src/components/Button/Button.module.css:313 (size-specific icon slot rules)    |     3 |     3 | medium   |
| D7  | Pressing a solid button shows gloss even with the button gloss hook at zero                                                  | packages/ui/src/components/Button/Button.module.css:183 (active gloss rules)               |     3 |     4 | low      |
| D8  | Segmented lab exports target Button rules                                                                                    | packages/ui/src/components/Button/lab/buttonLabConfig.ts:103 (exportDeltas)                |     3 |     4 | medium   |
| D9  | Variant and Label controls have no effect on the default lab target                                                          | packages/ui/src/components/Button/lab/ButtonLabView.tsx:21 (Target)                        |     3 |     3 | low      |
| D10 | Equator Tint changes the export without changing the neutral solid preview                                                   | packages/ui/src/components/Button/Button.module.css:198 (neutral solid glass gradient)     |     3 |     3 | low      |
| D11 | The magnified lab preview crops tall buttons within the available settings                                                   | packages/ui/src/components/Button/lab/ButtonLab.stories.module.css:14 (.stage and .zoom)   |     3 |     2 | low      |
| D12 | A numeric zero in a leading or trailing icon slot disappears                                                                 | packages/ui/src/components/Button/Button.tsx:190 (buttonFaceOf)                            |     3 |     3 | low      |
| D13 | The gloss endpoint slider moves the endpoint in the opposite direction                                                       | packages/ui/src/components/Button/lab/ButtonLab.stories.tsx:37 (Lab)                       |     3 |     1 | low      |
| D14 | Drawing a button can discard the target ref                                                                                  | packages/ui/src/components/Button/Button.tsx:223 (domButton.draw)                          |     4 |     1 | medium   |
| D15 | The toolbar example moves focus while allowing the arrow key to scroll the page                                              | packages/ui/src/components/Button/Button.native.stories.tsx:43 (rove)                      |     4 |     2 | low      |
| D16 | A disabled button with a reason still runs a native click capture handler                                                    | packages/ui/src/components/Button/Button.tsx:162 (Button)                                  |     4 |     1 | medium   |
| D17 | Empty conditional children leave a phantom label gap                                                                         | packages/ui/src/components/Button/Button.tsx:181 (rendersNothing)                          |     4 |     2 | low      |
| D18 | Labels supplied by a React component can measure as zero width                                                               | packages/ui/src/components/Button/Button.tsx:189 (buttonFaceOf)                            |     4 |     2 | medium   |
| D19 | Measured part positions are reversed from the DOM in right-to-left layouts                                                   | packages/ui/src/components/Button/Button.tsx:221 (domButton.measure)                       |     4 |     1 | medium   |
| D20 | Button consumes single-use iterable labels before rendering them.                                                            | packages/ui/src/components/Button/Button.tsx:152 (Button)                                  |     5 |     1 | low      |
| D21 | Multiple mounted instances of the native Button stories reuse IDs.                                                           | packages/ui/src/components/Button/Button.native.stories.tsx:65 (FormSubmitter)             |     5 |     2 | low      |
| D22 | The icon-only story control can produce a button with no accessible label.                                                   | packages/ui/src/components/Button/Button.stories.tsx:29 (Button story metadata)            |     5 |     1 | low      |
| D23 | The Grid backdrop renders horizontal stripes instead of a grid.                                                              | packages/ui/src/components/Button/lab/ButtonLab.stories.module.css:64 (.grid)              |     5 |     2 | low      |
| D24 | Exported Button Lab shape changes can make drawn button dimensions differ from measured dimensions.                          | packages/ui/src/components/Button/lab/buttonLabConfig.ts:95 (SHIPS_AS)                     |     5 |     1 | medium   |
| D25 | A ghost button retains its hover background during a pointer press.                                                          | packages/ui/src/components/Button/Button.module.css:245 (ghost hover and active selectors) |     6 |     1 | low      |
| D26 | The lab exports glass settings that have no effect on the selected button variant.                                           | packages/ui/src/components/Button/lab/buttonLabConfig.ts:103 (exportDeltas)                |     6 |     1 | low      |
| D27 | Confirming solid buttons bypass the resolved grade and stance accent.                                                        | packages/ui/src/components/Button/Button.module.css:132 (solid confirm rules)              |     6 |     1 | low      |
| D28 | Measuring a button whose label is a generator consumes the label, so the later draw has no label to render                   | packages/ui/src/components/Button/Button.tsx:224 (domButton.measure)                       |     7 |     5 | medium   |
| D29 | An empty iterable label is treated as content and reserves a label gap                                                       | packages/ui/src/components/Button/Button.tsx:181 (buttonFaceOf)                            |     7 |     1 | low      |
| D30 | Text icons can spill out of the fixed-size icon slot                                                                         | packages/ui/src/components/Button/Button.module.css:322 (.iconSlot)                        |     7 |     1 | low      |
| D31 | Full width has no effect on a link button                                                                                    | packages/ui/src/components/Button/Button.module.css:305 (.fullWidth)                       |     7 |     2 | low      |
| D32 | The icon-only story control turns full labels into clipped square content                                                    | packages/ui/src/components/Button/Button.stories.tsx:33 (meta.render)                      |     7 |     2 | low      |
| D33 | domButton.measure drops inline sizing overrides, so a button sized by inline style measures differently from how it draws    | packages/ui/src/components/Button/Button.tsx:229 (domButton.measure)                       |     8 |     4 | medium   |
| D34 | Icon-only props accept leading and trailing icons that are then silently discarded                                           | packages/ui/src/components/Button/Button.tsx:63 (ButtonIconOnly)                           |     8 |     2 | medium   |
| D35 | The roving toolbar example's arrow keys move focus opposite to the visual direction in right-to-left layouts                 | packages/ui/src/components/Button/Button.native.stories.tsx:41 (rove)                      |     8 |     1 | low      |
| D36 | Deleting a row by keyboard in the close-button example loses focus                                                           | packages/ui/src/components/Button/Button.close.stories.tsx:52 (CloseRemovingRows)          |     8 |     3 | low      |
| D37 | Multiword link buttons cannot wrap across lines in prose                                                                     | packages/ui/src/components/Button/Button.module.css:268 (.variant_link)                    |     9 |     2 | low      |
| D38 | The icon-only story control creates unnamed buttons in stories with custom renders                                           | packages/ui/src/components/Button/Button.stories.tsx:140 (WithIcons)                       |     9 |     4 | low      |
| D39 | A bold label is measured at the button's base font weight, so its measured width differs from its drawn width                | packages/ui/src/components/Button/Button.tsx:229 (domButton.measure)                       |     9 |     1 | medium   |
| D40 | A named decorative icon changes the accessible name of a button with a visible label                                         | packages/ui/src/components/Button/Button.tsx:204 (ButtonPartSlot)                          |     9 |     1 | low      |
| D41 | A label containing hidden text is measured as if that text were visible, so the measured width differs from the drawn width  | packages/ui/src/components/Button/Button.tsx:181 (buttonFaceOf)                            |    10 |     1 | low      |
| D42 | Hovering a graded ghost toggle replaces its held bevel                                                                       | packages/ui/src/components/Button/Button.module.css:257 (graded ghost hover rule)          |    11 |     2 | low      |
| D43 | Link buttons run their icons directly into their labels, with no gap between them                                            | packages/ui/src/components/Button/Button.module.css:267 (link variant)                     |    11 |     1 | low      |
| D44 | Icon-only buttons accept width options that are then silently ignored                                                        | packages/ui/src/components/Button/Button.tsx:64 (ButtonIconOnly)                           |    12 |     1 | low      |
