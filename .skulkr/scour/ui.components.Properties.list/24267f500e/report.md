# ui.components.Properties.list: saturation

Repeated blind reviews of the area `ui.components.Properties.list` (11 files, 1357 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D18 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.45. `skulkr scour report ui.components.Properties.list` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.01 |    $0.01 |     0.2 |
|   2 | codex  |        9 |   9 |       10 |  10 |   0 |       32.5 |   22.5 |    81.8% | $0.28 |    $0.03 |     2.0 |
|   3 | codex  |        7 |   0 |       10 |   3 |   7 |       10.4 |    0.4 |     5.3% | $0.26 |    $0.05 |     1.5 |
|   4 | codex  |        8 |   2 |       12 |   4 |   3 |       14.0 |    2.0 |    10.7% | $0.31 |    $0.07 |     2.0 |
|   5 | codex  |        9 |   4 |       16 |   6 |   5 |       18.9 |    2.9 |    12.1% | $0.26 |    $0.07 |     1.8 |
|   6 | codex  |        4 |   4 |       20 |  10 |   5 |       28.3 |    8.3 |    21.4% | $0.34 |    $0.07 |     1.3 |
|   7 | codex  |        5 |   2 |       22 |   9 |   8 |       26.3 |    4.3 |    15.8% | $0.33 |    $0.08 |     1.2 |
|   8 | codex  |        4 |   1 |       23 |   9 |   7 |       28.1 |    5.1 |    15.3% | $0.33 |    $0.09 |     1.1 |
|   9 | codex  |        5 |   0 |       23 |   8 |   6 |       27.7 |    4.7 |    12.7% | $0.36 |    $0.11 |     1.2 |
|  10 | codex  |        4 |   0 |       23 |   8 |   5 |       28.8 |    5.8 |    12.3% | $0.31 |    $0.12 |     1.0 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |        7 |        7.8 |    0.8 |     6.1% |       – |
| all sources | Chao2     |        11 |       23 |       10.0 |    5.8 |    12.5% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                      | where                                                                                            | first | codex | severity |
|-----|-----------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Block children inside a property note produce invalid server-rendered markup that can cause hydration to fail.              | packages/ui/src/components/Properties/PropertyList.tsx:59,69                                     |     1 |     1 | low      |
| D2  | The color pairing interruption story never renders its advertised slider.                                                   | packages/ui/src/components/Properties/PropertyList.stories.tsx:72 (ColorPairingBrokenBySlider)   |     2 |     2 | low      |
| D3  | Inner spacing presets leave field height and padding at the outer list's preset.                                            | packages/ui/src/components/Properties/PropertyList.css:11 (.list)                                |     2 |     2 | medium   |
| D4  | Heading levels other than h3 occupy only one cell in paired lists.                                                          | packages/ui/src/components/Properties/PropertyList.css:36 (.listPairs heading selector)          |     2 |     2 | low      |
| D5  | A quiet twisty can appear outside a titlebar panel on keyboard focus.                                                       | packages/ui/src/components/Properties/PropertyPanel.css:35 (.foldTwistyTrailing.foldTwistyQuiet) |     2 |     4 | medium   |
| D6  | A graded sheet keeps its grade-colored edge and title when given an explicit tint.                                          | packages/ui/src/components/Properties/PropertyPanel.stance.css:324 (graded panel slots)          |     2 |     3 | medium   |
| D7  | NoTitle exposes a packing control that has no effect.                                                                       | packages/ui/src/components/Properties/PropertyPanel.stories.tsx:92 (NoTitle)                     |     2 |     4 | low      |
| D8  | The TintList editor shows Bubbles parameters for Classic and Wavy cards.                                                    | packages/ui/src/components/Properties/PropertyPanel.stories.tsx:587 (TintList)                   |     2 |     4 | low      |
| D9  | TintList forgets a card's settings when its editor closes.                                                                  | packages/ui/src/components/Properties/PropertyPanel.stories.tsx:340 (TailBody)                   |     2 |     4 | low      |
| D10 | The Bubbles Gap slider starts at a value its track cannot select.                                                           | packages/ui/src/components/Properties/PropertyPanel.stories.tsx:348 (TailBody)                   |     2 |     2 | low      |
| D11 | Explicit normal spacing fails to reset the field height and title gap to their defaults.                                    | packages/ui/src/components/Properties/PropertyList.css:62 (.spacingNormal)                       |     4 |     1 | low      |
| D12 | A color field requesting a full-width row occupies only one cell in the default list.                                       | packages/ui/src/components/Properties/PropertyList.css:34 (.listPairs > .span)                   |     4 |     2 | medium   |
| D13 | An untitled open panel with a folded-only twisty cannot be folded by pointer.                                               | packages/ui/src/components/Properties/PropertyPanel.css:43 (hidden trailing twisty)              |     5 |     1 | medium   |
| D14 | A tint that references the accent invalidates the panel fill and scoped accent.                                             | packages/ui/src/components/Properties/PropertyPanel.stance.css:345 (tinted panel accent)         |     5 |     1 | medium   |
| D15 | The NoTitle story's slider discards input.                                                                                  | packages/ui/src/components/Properties/PropertyPanel.stories.tsx:96 (NoTitle)                     |     5 |     1 | low      |
| D16 | The ListWithoutChrome story's slider discards input.                                                                        | packages/ui/src/components/Properties/PropertyPanel.stories.tsx:96 (ListWithoutChrome)           |     5 |     1 | low      |
| D17 | An untitled collapsible panel with `twisty="folded"` cannot be folded with the pointer                                      | packages/ui/src/components/Properties/PropertyPanel.tsx:66 (PropertyPanel)                       |     – |     0 | low      |
| D18 | On an open panel, the quiet trailing fold twisty that appears on keyboard focus sits on top of the header's action buttons. | packages/ui/src/components/Properties/PropertyPanel.css:37 (.foldTwistyTrailing.foldTwistyQuiet) |     6 |     5 | medium   |
| D19 | A nested panel inherits text selection from a debug parent panel and has no way to turn it off.                             | packages/ui/src/components/Properties/PropertyPanel.tsx:77 (PropertyPanel)                       |     6 |     3 | low      |
| D20 | Turning on disclosure (collapsible) for a panel remounts its children, which loses their state.                             | packages/ui/src/components/Properties/PropertyPanel.tsx:86 (PropertyPanel)                       |     6 |     5 | medium   |
| D21 | Read-only readout fields ignore the field height that the property list sets.                                               | packages/ui/src/components/Properties/PropertyReadout.module.css:7 (.readout)                    |     6 |     4 | low      |
| D22 | Long read-only values overflow their cells in paired property lists.                                                        | packages/ui/src/components/Properties/PropertyReadout.module.css:11 (.readout)                   |     7 |     3 | medium   |
| D23 | The Stances gallery story exposes controls that its fixed examples ignore.                                                  | packages/ui/src/components/Properties/PropertyPanel.stories.tsx:231 (Stances)                    |     7 |     1 | low      |
| D24 | A graded panel leaves its descendant controls on the stance accent instead of the grade's color.                            | packages/ui/src/components/Properties/PropertyPanel.stance.css:366 (stance accent rule)          |     8 |     1 | medium   |
