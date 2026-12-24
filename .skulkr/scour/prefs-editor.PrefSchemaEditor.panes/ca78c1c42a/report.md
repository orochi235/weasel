# prefs-editor.PrefSchemaEditor.panes: saturation

Repeated blind reviews of the area `prefs-editor.PrefSchemaEditor.panes` (36 files, 2982 lines) at the frozen commit
`ca78c1c42a`, with no fixes between them, from `codex`, `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.31, or 40 occasions have run.
Stopped: D9 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.20. `skulkr scour report prefs-editor.PrefSchemaEditor.panes` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        2 |   2 |        2 |   2 |   0 |          – |      – |        – | $0.17 |    $0.09 |     0.2 |
|   2 | claude |        2 |   2 |        4 |   4 |   0 |        7.0 |    3.0 |    60.0% | $1.63 |    $0.45 |     2.9 |
|   3 | claude |        3 |   1 |        5 |   3 |   2 |        6.5 |    1.5 |    25.7% | $0.80 |    $0.52 |     2.3 |
|   4 | claude |        3 |   0 |        5 |   2 |   1 |        5.4 |    0.4 |    15.0% | $0.76 |    $0.67 |     2.3 |
|   5 | claude |        4 |   0 |        5 |   1 |   1 |        5.0 |    0.0 |     4.8% | $0.77 |    $0.83 |     2.2 |
|   6 | codex  |        1 |   1 |        6 |   2 |   1 |        6.4 |    0.4 |    11.1% | $0.14 |    $0.71 |     0.1 |
|   7 | codex  |        6 |   6 |       12 |   8 |   1 |       24.0 |   12.0 |    36.6% | $0.46 |    $0.39 |     1.7 |
|   8 | codex  |       11 |   7 |       19 |  11 |   5 |       29.6 |   10.6 |    30.4% | $0.52 |    $0.28 |     2.4 |
|   9 | codex  |        8 |   3 |       22 |  11 |   6 |       31.0 |    9.0 |    24.2% | $0.41 |    $0.26 |     1.5 |
|  10 | codex  |       10 |   4 |       26 |  12 |   7 |       35.3 |    9.3 |    21.2% | $0.74 |    $0.25 |     3.5 |
|  11 | codex  |        7 |   2 |       28 |  11 |   9 |       34.1 |    6.1 |    16.6% | $0.48 |    $0.25 |     2.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         6 |       23 |       28.2 |    5.2 |    17.6% |       – |
| all sources    | Chao2     |        11 |       28 |       11.0 |   36.0 |    56.3% |       – |
| codex × claude | Chapman   |         – |       28 |       64.0 |   36.0 |        – |       1 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                             | where                                                                                                                                                  | first | codex | claude | severity |
|-----|--------------------------------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------------------------------------------------------------------------|------:|------:|-------:|----------|
| D1  | An empty editable action catalog hides the Actions pane, which also holds Add action group, so the first group can't be created and the pane can't be brought back | packages/prefs-editor/src/PrefSchemaEditor/Shelf.tsx:69                                                                                                |     1 |     1 |      0 | medium   |
| D2  | Icon names that differ only in non-word characters normalize to the same option ID, so aria-activedescendant can point at the wrong option                         | packages/prefs-editor/src/PrefSchemaEditor/IconPicker.tsx:16                                                                                           |     1 |     1 |      3 | low      |
| D3  | Settings and Parts lists hide filter matches inside branches the reader folded, and start new branches folded                                                      | packages/prefs-editor/src/PrefSchemaEditor/SettingsTree.tsx:69 (SettingsTree), packages/prefs-editor/src/PrefSchemaEditor/PartsList.tsx:70 (PartsList) |     2 |     0 |      2 | medium   |
| D4  | NumberText commits on every blur even when the text is unchanged                                                                                                   | packages/prefs-editor/src/PrefSchemaEditor/NumberText.tsx:24 (commit)                                                                                  |     2 |     0 |      4 | medium   |
| D5  | Kind picker stores the string "null" as the kind when the Select reports a cleared selection                                                                       | packages/prefs-editor/src/PrefSchemaEditor/AddNodeDialog.tsx:60 (AddNodeForm)                                                                          |     3 |     0 |      3 | low      |
| D6  | Undo while typing in an asset editor text field steps the asset's history and changes the document instead of reverting the uncommitted draft                      | packages/prefs-editor/src/PrefSchemaEditor/AssetEditor.tsx:45                                                                                          |     6 |     1 |      0 | medium   |
| D7  | Copy can return a different literal from the one on screen                                                                                                         | packages/prefs-editor/src/PrefSchemaEditor/ExportPanel.tsx:42 (ExportPanel)                                                                            |     7 |     3 |      0 | medium   |
| D8  | Menu previews discard aliases into node property schemas                                                                                                           | packages/prefs-editor/src/PrefSchemaEditor/PreviewPane.tsx:85 (MenuPreview)                                                                            |     7 |     2 |      0 | medium   |
| D9  | A pane without pages can show a rail-entry drag ghost                                                                                                              | packages/prefs-editor/src/PrefSchemaEditor/StructurePane.tsx:187 (StructurePane)                                                                       |     7 |     5 |      0 | low      |
| D10 | An accepted suffix can silently ignore the scale entered for it                                                                                                    | packages/prefs-editor/src/PrefSchemaEditor/UnitAttr.tsx:51 (UnitEditor)                                                                                |     7 |     2 |      0 | medium   |
| D11 | Filtering Actions can hide a row whose displayed key matches                                                                                                       | packages/prefs-editor/src/PrefSchemaEditor/ActionList.tsx:21 (toRows)                                                                                  |     7 |     3 |      0 | low      |
| D12 | The asset editor throws when the host removes its final visible asset                                                                                              | packages/prefs-editor/src/PrefSchemaEditor/AssetEditor.tsx:128 (AssetEditor)                                                                           |     7 |     3 |      0 | high     |
| D13 | Copy silently fails when the clipboard is unavailable                                                                                                              | packages/prefs-editor/src/PrefSchemaEditor/ExportPanel.tsx:10 (Copy)                                                                                   |     8 |     2 |      0 | low      |
| D14 | The current asset can remain hidden after it changes headings                                                                                                      | packages/prefs-editor/src/PrefSchemaEditor/AssetList.tsx:65 (AssetList)                                                                                |     8 |     2 |      0 | medium   |
| D15 | Add group opens a dialog for a bundle branch that cannot be added                                                                                                  | packages/prefs-editor/src/PrefSchemaEditor/StructurePane.tsx:173 (StructurePane)                                                                       |     8 |     3 |      0 | medium   |
| D16 | Menu and toolbar schemas offer a Page tool without a page rail                                                                                                     | packages/prefs-editor/src/PrefSchemaEditor/StructurePane.tsx:170 (StructurePane)                                                                       |     8 |     1 |      0 | low      |
| D17 | Unnamed accepted suffixes can carry over to another preference                                                                                                     | packages/prefs-editor/src/PrefSchemaEditor/UnitAttr.tsx:41 (UnitEditor)                                                                                |     8 |     1 |      0 | medium   |
| D18 | A menu preview gives the wrong explanation when it has only value controls                                                                                         | packages/prefs-editor/src/PrefSchemaEditor/PreviewPane.tsx:95 (MenuPreview)                                                                            |     8 |     2 |      0 | medium   |
| D19 | Properties preview ignores the editor's drag wiring                                                                                                                | packages/prefs-editor/src/PrefSchemaEditor/PreviewPane.tsx:77 (PreviewPane)                                                                            |     8 |     2 |      0 | medium   |
| D20 | The link button bypasses the structure tree's shape rule                                                                                                           | packages/prefs-editor/src/PrefSchemaEditor/StructurePane.tsx:153 (StructurePane)                                                                       |     9 |     1 |      0 | medium   |
| D21 | Switching assets leaves action attributes active                                                                                                                   | packages/prefs-editor/src/PrefSchemaEditor/AssetEditor.tsx:231 (AssetEditor)                                                                           |     9 |     2 |      0 | medium   |
| D22 | Editing a scale silently discards an unresolved suffix rename                                                                                                      | packages/prefs-editor/src/PrefSchemaEditor/UnitAttr.tsx:58 (UnitEditor)                                                                                |     9 |     1 |      0 | low      |
| D23 | Read-only schema previews offer controls whose edits are rejected                                                                                                  | packages/prefs-editor/src/PrefSchemaEditor/AssetEditor.tsx:225 (AssetEditor)                                                                           |    10 |     1 |      0 | low      |
| D24 | The icon picker can focus an offscreen option                                                                                                                      | packages/prefs-editor/src/PrefSchemaEditor/IconPicker.tsx:24 (IconPicker)                                                                              |    10 |     2 |      0 | low      |
| D25 | The unit editor stores suffixes the number parser cannot read                                                                                                      | packages/prefs-editor/src/PrefSchemaEditor/UnitAttr.tsx:50 (UnitEditor)                                                                                |    10 |     1 |      0 | low      |
| D26 | Locking Attributes does not disable custom controls through the form                                                                                               | packages/prefs-editor/src/PrefSchemaEditor/AttributesPane.tsx:32 (Lockable)                                                                            |    10 |     1 |      0 | low      |
| D27 | Dragging an alias within its own schema loses the target in the ghost                                                                                              | packages/prefs-editor/src/PrefSchemaEditor/NodeGhost.tsx:36 (NodeGhost)                                                                                |    11 |     1 |      0 | medium   |
| D28 | Editing a closed menu makes its preview open again                                                                                                                 | packages/prefs-editor/src/PrefSchemaEditor/PreviewPane.tsx:93 (MenuPreview)                                                                            |    11 |     1 |      0 | low      |
