# labkit.controls.panelRows: saturation

Repeated blind reviews of the area `labkit.controls.panelRows` (8 files, 899 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.29, or 40 occasions have run.
Stopped: D26 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.27. `skulkr scour report labkit.controls.panelRows` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.01 |    $0.01 |     0.1 |
|   2 | codex  |       13 |  12 |       13 |  12 |   1 |       29.5 |   16.5 |    73.5% | $0.40 |    $0.03 |     2.8 |
|   3 | codex  |       12 |   7 |       20 |  14 |   6 |       30.9 |   10.9 |    37.7% | $0.34 |    $0.04 |     2.4 |
|   4 | codex  |       13 |   1 |       21 |   7 |  10 |       22.8 |    1.8 |     9.2% | $0.34 |    $0.05 |     2.4 |
|   5 | codex  |       13 |   4 |       25 |   9 |   7 |       29.6 |    4.6 |    12.2% | $0.46 |    $0.06 |     2.5 |
|   6 | codex  |        8 |   8 |       33 |  17 |   7 |       50.2 |   17.2 |    23.9% | $0.42 |    $0.06 |     2.0 |
|   7 | codex  |        7 |   2 |       35 |  14 |  12 |       42.0 |    7.0 |    16.0% | $0.35 |    $0.07 |     1.7 |
|   8 | codex  |        8 |   1 |       36 |  13 |   9 |       44.2 |    8.2 |    14.3% | $0.35 |    $0.07 |     1.7 |
|   9 | codex  |        6 |   0 |       36 |  13 |   8 |       45.4 |    9.4 |    13.7% | $0.34 |    $0.08 |     1.4 |
|  10 | codex  |        5 |   2 |       38 |  15 |   8 |       50.7 |   12.7 |    15.4% | $0.33 |    $0.09 |     1.5 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       13 |       19.0 |    6.0 |    16.3% |       – |
| all sources | Chao2     |        11 |       38 |       10.0 |   12.8 |    15.6% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                              | where                                                             | first | codex | severity |
|-----|---------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------|------:|------:|----------|
| D1  | Resettable toolbar groups render without a group reset control.                                                     | packages/labkit/src/controls/panelNode.tsx:155                    |     1 |     2 | medium   |
| D2  | Replacing the schema leaves old auto draft snapshots live                                                           | packages/labkit/src/controls/panelAuto.ts:95 (draftPinning)       |     2 |     2 | medium   |
| D3  | A group write leaves superseded child draft snapshots live                                                          | packages/labkit/src/controls/panelAuto.ts:88 (usePanelWrites)     |     2 |     2 | medium   |
| D4  | Row reset can unpin a resolver whose auto toggle is blocked to prevent a crash                                      | packages/labkit/src/controls/rowAuto.ts:98 (useRowAuto)           |     2 |     4 | high     |
| D5  | Lifted fields silently lose their validation messages                                                               | packages/labkit/src/controls/panelHeadings.tsx:33 (liftedControl) |     2 |     3 | medium   |
| D6  | An unframed section ignores the panel's one-up packing                                                              | packages/labkit/src/controls/panelNode.tsx:110 (groupRow)         |     2 |     4 | medium   |
| D7  | A section label and a group path can control the same fold                                                          | packages/labkit/src/controls/panelHeadings.tsx:69 (sectionKey)    |     2 |     4 | medium   |
| D8  | Visibility and enablement conditions see stale pinned values for auto settings                                      | packages/labkit/src/controls/panelRows.tsx:73 (conditionsAt)      |     2 |     3 | medium   |
| D9  | A hidden group can still open from a bar                                                                            | packages/labkit/src/controls/panelNode.tsx:91 (barRow)            |     2 |     1 | medium   |
| D10 | Show hidden controls does not apply to leaves inside a bar                                                          | packages/labkit/src/controls/panelNode.tsx:78 (barRow)            |     2 |     1 | low      |
| D11 | Unframed section groups discard their help text                                                                     | packages/labkit/src/controls/panelNode.tsx:112 (groupRow)         |     2 |     2 | low      |
| D12 | Promoting an auto field to a heading removes its auto control                                                       | packages/labkit/src/controls/panelHeadings.tsx:33 (liftedControl) |     2 |     3 | medium   |
| D13 | An absent encoded auto value is replaced with a decoded default                                                     | packages/labkit/src/controls/rowAuto.ts:21 (autoRowValue)         |     2 |     3 | medium   |
| D14 | A provisional edit back through the initial value restores an unrelated stored value.                               | packages/labkit/src/controls/panelAuto.ts:96 (draftPinning)       |     3 |     3 | medium   |
| D15 | A framed section uses only half of a two-column panel.                                                              | packages/labkit/src/controls/panelRows.tsx:147 (body)             |     3 |     1 | medium   |
| D16 | An outer section label can suppress a grandchild group's own heading.                                               | packages/labkit/src/controls/panelNode.tsx:158 (nodeRow)          |     3 |     2 | medium   |
| D17 | Hiding the first tab can switch away from a still-visible selected tab.                                             | packages/labkit/src/controls/panelRows.tsx:122 (rowsFor)          |     3 |     3 | medium   |
| D18 | An auto leaf with no resolver can still trigger an unchecked cycle in another leaf.                                 | packages/labkit/src/controls/rowAuto.ts:87 (useRowAuto)           |     3 |     1 | medium   |
| D19 | Pair eligibility runs a leaf's encoding on fabricated input.                                                        | packages/labkit/src/controls/panelPaths.ts:49 (pairableAt)        |     3 |     2 | medium   |
| D20 | Pairing changes the sibling data a pinned encoding writes against.                                                  | packages/labkit/src/controls/rows.tsx:103 (PairedRow)             |     3 |     1 | medium   |
| D21 | Reordering schema fields resets the panel's auto pins                                                               | packages/labkit/src/controls/panelAuto.ts:19 (schemaShape)        |     4 |     2 | medium   |
| D22 | Lifting a control removes its changed marker.                                                                       | packages/labkit/src/controls/panelHeadings.tsx:33 (liftedControl) |     5 |     1 | medium   |
| D23 | A section that shares a group's title removes the group's reset button.                                             | packages/labkit/src/controls/panelNode.tsx:158 (nodeRow)          |     5 |     1 | medium   |
| D24 | A controlled Auto mark affects a leaf that never opted into Auto.                                                   | packages/labkit/src/controls/rowAuto.ts:71 (useRowAuto)           |     5 |     1 | medium   |
| D25 | Pairing removes the per-field reset for edited settings.                                                            | packages/labkit/src/controls/rows.tsx:100 (PairedRow)             |     5 |     1 | medium   |
| D26 | A disabled paired cell offers a reset that does nothing                                                             | packages/labkit/src/controls/panelNode.tsx:238 (pairedRow)        |     6 |     5 | medium   |
| D27 | Lifting a control into a heading removes its reset                                                                  | packages/labkit/src/controls/panelHeadings.tsx:49 (liftedControl) |     6 |     4 | medium   |
| D28 | A resettable tab has no group reset                                                                                 | packages/labkit/src/controls/panelRows.tsx:132 (panelRows)        |     6 |     4 | medium   |
| D29 | Resetting an object-valued leaf can leave it pinned                                                                 | packages/labkit/src/controls/panelAuto.ts:73 (usePanelWrites)     |     6 |     1 | medium   |
| D30 | Hiding a leading tab can remount the strip across a hidden row                                                      | packages/labkit/src/controls/panelPaths.ts:56 (tabRunKey)         |     6 |     5 | medium   |
| D31 | Two empty paired-cell errors produce an invalid row                                                                 | packages/labkit/src/controls/rows.tsx:36 (pairError)              |     6 |     5 | low      |
| D32 | Group reset disappears when a differently named group merges into a section                                         | packages/labkit/src/controls/panelNode.tsx:151 (mergedResets)     |     6 |     2 | medium   |
| D33 | Canceling a live draft leaves an already pinned value changed                                                       | packages/labkit/src/controls/panelAuto.ts:92 (draftPinning)       |     6 |     1 | medium   |
| D34 | A canceled edit can restore a draft snapshot left from a previous visit to the same schema                          | packages/labkit/src/controls/panelAuto.ts:56 (drafted)            |     7 |     3 | medium   |
| D35 | A section label containing a hash can produce the same fold key as another heading, so the two share collapse state | packages/labkit/src/controls/panelHeadings.tsx:94 (sectionKey)    |     7 |     1 | low      |
| D36 | Pairing a field removes the ability to return it to auto                                                            | packages/labkit/src/controls/panelPaths.ts:43 (pairableAt)        |     8 |     1 | medium   |
| D37 | Switching schema can resolve a cycle using the previous schema's auto paths                                         | packages/labkit/src/controls/panelAuto.ts:31 (usePanelAuto)       |    10 |     1 | medium   |
| D38 | Lab tab groups drop their descriptions                                                                              | packages/labkit/src/controls/panelRows.tsx:130 (panelRows)        |    10 |     1 | low      |
