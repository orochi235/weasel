# labkit.controls.panelRows: saturation

Repeated blind reviews of the area `labkit.controls.panelRows` (8 files, 899 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Stopped: the next occasion's chance of a new finding is under 20% (13.0%). The next defect should cost about $0.16. `skulkr scour report labkit.controls.panelRows` rewrites this file from the ledger.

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

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         6 |       25 |       29.8 |    4.8 |    13.0% |       – |
| all sources | Chao2     |         6 |       25 |        5.0 |    4.8 |    13.0% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                | where                                                             | first | codex | severity |
|-----|---------------------------------------------------------------------------------------|-------------------------------------------------------------------|------:|------:|----------|
| D1  | Resettable toolbar groups render without a group reset control.                       | packages/labkit/src/controls/panelNode.tsx:155                    |     1 |     2 | medium   |
| D2  | Replacing the schema leaves old auto draft snapshots live                             | packages/labkit/src/controls/panelAuto.ts:95 (draftPinning)       |     2 |     2 | medium   |
| D3  | A group write leaves superseded child draft snapshots live                            | packages/labkit/src/controls/panelAuto.ts:88 (usePanelWrites)     |     2 |     2 | medium   |
| D4  | Row reset can unpin a resolver whose auto toggle is blocked to prevent a crash        | packages/labkit/src/controls/rowAuto.ts:98 (useRowAuto)           |     2 |     4 | high     |
| D5  | Lifted fields silently lose their validation messages                                 | packages/labkit/src/controls/panelHeadings.tsx:33 (liftedControl) |     2 |     3 | medium   |
| D6  | An unframed section ignores the panel's one-up packing                                | packages/labkit/src/controls/panelNode.tsx:110 (groupRow)         |     2 |     4 | medium   |
| D7  | A section label and a group path can control the same fold                            | packages/labkit/src/controls/panelHeadings.tsx:69 (sectionKey)    |     2 |     4 | medium   |
| D8  | Visibility and enablement conditions see stale pinned values for auto settings        | packages/labkit/src/controls/panelRows.tsx:73 (conditionsAt)      |     2 |     3 | medium   |
| D9  | A hidden group can still open from a bar                                              | packages/labkit/src/controls/panelNode.tsx:91 (barRow)            |     2 |     1 | medium   |
| D10 | Show hidden controls does not apply to leaves inside a bar                            | packages/labkit/src/controls/panelNode.tsx:78 (barRow)            |     2 |     1 | low      |
| D11 | Unframed section groups discard their help text                                       | packages/labkit/src/controls/panelNode.tsx:112 (groupRow)         |     2 |     2 | low      |
| D12 | Promoting an auto field to a heading removes its auto control                         | packages/labkit/src/controls/panelHeadings.tsx:33 (liftedControl) |     2 |     3 | medium   |
| D13 | An absent encoded auto value is replaced with a decoded default                       | packages/labkit/src/controls/rowAuto.ts:21 (autoRowValue)         |     2 |     3 | medium   |
| D14 | A provisional edit back through the initial value restores an unrelated stored value. | packages/labkit/src/controls/panelAuto.ts:96 (draftPinning)       |     3 |     3 | medium   |
| D15 | A framed section uses only half of a two-column panel.                                | packages/labkit/src/controls/panelRows.tsx:147 (body)             |     3 |     1 | medium   |
| D16 | An outer section label can suppress a grandchild group's own heading.                 | packages/labkit/src/controls/panelNode.tsx:158 (nodeRow)          |     3 |     2 | medium   |
| D17 | Hiding the first tab can switch away from a still-visible selected tab.               | packages/labkit/src/controls/panelRows.tsx:122 (rowsFor)          |     3 |     3 | medium   |
| D18 | An auto leaf with no resolver can still trigger an unchecked cycle in another leaf.   | packages/labkit/src/controls/rowAuto.ts:87 (useRowAuto)           |     3 |     1 | medium   |
| D19 | Pair eligibility runs a leaf's encoding on fabricated input.                          | packages/labkit/src/controls/panelPaths.ts:49 (pairableAt)        |     3 |     2 | medium   |
| D20 | Pairing changes the sibling data a pinned encoding writes against.                    | packages/labkit/src/controls/rows.tsx:103 (PairedRow)             |     3 |     1 | medium   |
| D21 | Reordering schema fields resets the panel's auto pins                                 | packages/labkit/src/controls/panelAuto.ts:19 (schemaShape)        |     4 |     2 | medium   |
| D22 | Lifting a control removes its changed marker.                                         | packages/labkit/src/controls/panelHeadings.tsx:33 (liftedControl) |     5 |     1 | medium   |
| D23 | A section that shares a group's title removes the group's reset button.               | packages/labkit/src/controls/panelNode.tsx:158 (nodeRow)          |     5 |     1 | medium   |
| D24 | A controlled Auto mark affects a leaf that never opted into Auto.                     | packages/labkit/src/controls/rowAuto.ts:71 (useRowAuto)           |     5 |     1 | medium   |
| D25 | Pairing removes the per-field reset for edited settings.                              | packages/labkit/src/controls/rows.tsx:100 (PairedRow)             |     5 |     1 | medium   |
