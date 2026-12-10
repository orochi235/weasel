# ui.components.Button: saturation

Repeated blind reviews of the area `ui.components.Button` (15 files, 1396 lines) at the frozen commit
`568f19b0a5`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Stopped: the next occasion's chance of a new finding is under 20% (15.9%). The next defect should cost about $0.09. `skulkr scour report ui.components.Button` rewrites this file from the ledger.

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

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         6 |       27 |       32.6 |    5.6 |    15.9% |       – |
| all sources | Chao2     |         6 |       27 |        6.0 |    5.6 |    15.9% |       – |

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
