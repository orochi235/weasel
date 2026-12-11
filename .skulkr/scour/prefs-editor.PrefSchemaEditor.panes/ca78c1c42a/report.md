# prefs-editor.PrefSchemaEditor.panes: saturation

Repeated blind reviews of the area `prefs-editor.PrefSchemaEditor.panes` (36 files, 2982 lines) at the frozen commit
`ca78c1c42a`, with no fixes between them, from `codex`, `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Stopped: fewer than 1 defect per thousand lines estimated unseen (0.50). The next defect should cost about $1.06. `skulkr scour report prefs-editor.PrefSchemaEditor.panes` rewrites this file from the ledger.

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

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         1 |        2 |          – |      – |        – |       – |
| claude         | Chao2     |         4 |        4 |        4.0 |    0.0 |     0.0% |       – |
| all sources    | Chao2     |         5 |        5 |        5.0 |    1.5 |    23.1% |       – |
| codex × claude | Chapman   |         – |        5 |        6.5 |    1.5 |        – |       1 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                             | where                                                                                                                                                  | first | codex | claude | severity |
|-----|--------------------------------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------------------------------------------------------------------------|------:|------:|-------:|----------|
| D1  | An empty editable action catalog hides the Actions pane, which also holds Add action group, so the first group can't be created and the pane can't be brought back | packages/prefs-editor/src/PrefSchemaEditor/Shelf.tsx:69                                                                                                |     1 |     1 |      0 | medium   |
| D2  | Icon names that differ only in non-word characters normalize to the same option ID, so aria-activedescendant can point at the wrong option                         | packages/prefs-editor/src/PrefSchemaEditor/IconPicker.tsx:16                                                                                           |     1 |     1 |      3 | low      |
| D3  | Settings and Parts lists hide filter matches inside branches the reader folded, and start new branches folded                                                      | packages/prefs-editor/src/PrefSchemaEditor/SettingsTree.tsx:69 (SettingsTree), packages/prefs-editor/src/PrefSchemaEditor/PartsList.tsx:70 (PartsList) |     2 |     0 |      2 | medium   |
| D4  | NumberText commits on every blur even when the text is unchanged                                                                                                   | packages/prefs-editor/src/PrefSchemaEditor/NumberText.tsx:24 (commit)                                                                                  |     2 |     0 |      4 | medium   |
| D5  | Kind picker stores the string "null" as the kind when the Select reports a cleared selection                                                                       | packages/prefs-editor/src/PrefSchemaEditor/AddNodeDialog.tsx:60 (AddNodeForm)                                                                          |     3 |     0 |      3 | low      |
