# ui.components.Properties.fields: saturation

Repeated blind reviews of the area `ui.components.Properties.fields` (15 files, 1373 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.48, or 40 occasions have run.
Stopped: the next occasion's chance of a new finding is under 20% (16.1%). The next defect should cost about $0.11. `skulkr scour report ui.components.Properties.fields` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.01 |    $0.01 |     0.1 |
|   2 | codex  |       14 |  14 |       15 |  15 |   0 |       67.5 |   52.5 |    87.5% | $0.39 |    $0.03 |     2.8 |
|   3 | codex  |       12 |   3 |       18 |   9 |   9 |       21.0 |    3.0 |    16.7% | $0.30 |    $0.04 |     1.9 |
|   4 | codex  |       12 |   6 |       24 |  10 |  12 |       27.1 |    3.1 |    13.9% | $0.36 |    $0.04 |     2.4 |
|   5 | codex  |       13 |   3 |       27 |  11 |   8 |       33.0 |    6.1 |    15.2% | $0.26 |    $0.05 |     1.9 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         6 |       27 |       33.3 |    6.3 |    16.1% |       – |
| all sources | Chao2     |         6 |       27 |        5.0 |    6.3 |    16.1% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                             | where                                                                                         | first | codex | severity |
|-----|------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Folding a property group hides its rows but leaves its description visible and any interactive content reachable.                  | packages/ui/src/components/Properties/PropertyGroup.tsx:95                                    |     1 |     2 | low      |
| D2  | Giving a field an explicit accessible name breaks its visible label's click behavior.                                              | packages/ui/src/components/Properties/PropertyField.tsx:94 (PropertyField)                    |     2 |     2 | medium   |
| D3  | Changing a story argument resets the standalone controls to their initial values.                                                  | packages/ui/src/components/Properties/PropertyControl.stories.tsx:20 (Cells.render)           |     2 |     3 | low      |
| D4  | Changing a story argument resets field values and edit counters.                                                                   | packages/ui/src/components/Properties/PropertyField.stories.tsx:171 (LiveAndCommitted.render) |     2 |     3 | low      |
| D5  | Changing a story argument discards the remembered collapse state.                                                                  | packages/ui/src/components/Properties/PropertyGroup.stories.tsx:46 (Collapsible.render)       |     2 |     3 | low      |
| D6  | Changing group spacing changes the gaps but leaves controls at the outer list's height.                                            | packages/ui/src/components/Properties/PropertyGroup.css:22 (.groupBody)                       |     2 |     3 | medium   |
| D7  | Mixed fields lose the row's warning state.                                                                                         | packages/ui/src/components/Properties/PropertyField.tsx:82 (PropertyField)                    |     2 |     4 | low      |
| D8  | Pressing Escape can close row help and immediately reopen it.                                                                      | packages/ui/src/components/Properties/PropertyHelp.tsx:56 (PropertyHelp)                      |     2 |     2 | low      |
| D9  | In-row help adds a portal during hydration that the server never rendered.                                                         | packages/ui/src/components/Properties/PropertyHelp.tsx:73 (PropertyHelp)                      |     2 |     1 | medium   |
| D10 | A conditionally absent group description still renders a blank paragraph.                                                          | packages/ui/src/components/Properties/PropertyGroup.tsx:95 (PropertyGroup)                    |     2 |     3 | low      |
| D11 | The header-slot story's Remove buttons cannot remove a group.                                                                      | packages/ui/src/components/Properties/PropertyGroup.stories.tsx:107 (HeaderSlots.render)      |     2 |     4 | low      |
| D12 | Changing the help story's label leaves the old visible label on screen.                                                            | packages/ui/src/components/Properties/PropertyHelp.stories.tsx:15 (Default.render)            |     2 |     2 | low      |
| D13 | A rich group description can produce invalid paragraph nesting.                                                                    | packages/ui/src/components/Properties/PropertyGroup.tsx:95 (PropertyGroup)                    |     2 |     2 | medium   |
| D14 | The alignment story never pairs the rows whose bottom edges it claims to compare.                                                  | packages/ui/src/components/Properties/Properties.metrics.stories.tsx:28 (Palette)             |     2 |     3 | low      |
| D15 | The attached-units story's Mix slider discards edits on commit.                                                                    | packages/ui/src/components/Properties/PropertyField.stories.tsx:121 (AttachingUnits)          |     2 |     2 | low      |
| D16 | A stacked auto readout changes the case of the supplied value.                                                                     | packages/ui/src/components/Properties/PropertyAutoReadout.tsx:12 (PropertyAutoReadout)        |     3 |     2 | low      |
| D17 | Explicitly spanning color fields still occupy half a default group.                                                                | packages/ui/src/components/Properties/PropertyGroup.css:30 (default group packing)            |     3 |     1 | low      |
| D18 | Row help loses its accessible description across document or shadow boundaries.                                                    | packages/ui/src/components/Properties/PropertyHelp.tsx:75 (PropertyHelp)                      |     3 |     2 | low      |
| D19 | Multi-control fields are classified as single-control rows.                                                                        | packages/ui/src/components/Properties/PropertyField.tsx:127 (rowShape)                        |     4 |     1 | medium   |
| D20 | A conditional slider readout can hide the editable value even when it renders nothing.                                             | packages/ui/src/components/Properties/PropertyField.tsx:99 (PropertyField)                    |     4 |     1 | medium   |
| D21 | Inline sliders attach their help description to the range instead of the editable tab stop.                                        | packages/ui/src/components/Properties/PropertyField.tsx:99 (PropertyField)                    |     4 |     1 | medium   |
| D22 | A conditional help label can leave no hover target.                                                                                | packages/ui/src/components/Properties/PropertyHelp.tsx:48 (PropertyHelp)                      |     4 |     1 | low      |
| D23 | Row help mounts rich auto values twice while the tooltip is open.                                                                  | packages/ui/src/components/Properties/PropertyHelp.tsx:80 (PropertyHelp)                      |     4 |     1 | low      |
| D24 | Help rendered into another document listens for Escape on the host document and misses Escape in the document containing the help. | packages/ui/src/components/Properties/PropertyHelp.tsx:82 (PropertyHelp)                      |     4 |     1 | low      |
| D25 | Sliders drop field callbacks and parsing options from their editable readout.                                                      | packages/ui/src/components/Properties/PropertyField.tsx:98 (PropertyField)                    |     5 |     1 | medium   |
| D26 | The auto readout story's pin button cannot pin the value.                                                                          | packages/ui/src/components/Properties/PropertyAutoReadout.stories.tsx:16 (Default)            |     5 |     1 | low      |
| D27 | Editable unset fields can display a value as if it were chosen.                                                                    | packages/ui/src/components/Properties/PropertyField.tsx:79 (PropertyField)                    |     5 |     1 | medium   |
