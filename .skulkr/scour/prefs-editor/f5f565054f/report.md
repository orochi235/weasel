# prefs-editor: saturation

Repeated blind reviews of the area `prefs-editor` (11 files, 719 lines) at the frozen commit
`f5f565054f`, with no fixes between them, from `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Not stopped yet. The next defect should cost about $1.62. `skulkr scour report prefs-editor` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | claude |        2 |   2 |        2 |   2 |   0 |          – |      – |        – | $1.05 |    $0.53 |     2.9 |
|   2 | claude |        2 |   2 |        4 |   3 |   1 |        4.8 |    0.8 |    36.0% | $0.62 |    $0.42 |     1.6 |
|   3 | claude |        2 |   1 |        5 |   3 |   2 |        6.5 |    1.5 |    25.7% | $1.23 |    $0.58 |     4.0 |
|   4 | claude |        1 |   1 |        6 |   4 |   2 |        9.0 |    3.0 |    37.5% | $0.77 |    $0.61 |     2.5 |
|   5 | claude |        2 |   2 |        8 |   6 |   2 |       15.2 |    7.2 |    51.4% | $1.20 |    $0.61 |     4.4 |
|   6 | claude |        5 |   3 |       11 |   8 |   2 |       24.3 |   13.3 |    48.5% | $0.82 |    $0.52 |     2.5 |
|   7 | claude |        3 |   0 |       11 |   6 |   4 |       14.9 |    3.9 |    27.3% | $0.97 |    $0.61 |     3.3 |
|   8 | claude |        1 |   1 |       12 |   7 |   4 |       17.4 |    5.4 |    31.7% | $1.15 |    $0.65 |     3.1 |
|   9 | claude |        4 |   0 |       12 |   5 |   5 |       14.2 |    2.2 |    17.4% | $1.04 |    $0.74 |     3.0 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| all sources | Chao2     |         9 |       12 |        9.0 |    2.2 |    17.4% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                      | where                                                                                                                                   | first | claude | severity |
|-----|---------------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------------------------------------------------------------------------|------:|-------:|----------|
| D1  | Repointing an "is not set" row to another pref flips it to "is set"                                                                         | packages/prefs-editor/src/PrefConditionEditor/ConditionRow.tsx:107 (ConditionRow, pref picker `onSelectionChange` → `rowAt(next, row)`) |     1 |      1 | medium   |
| D2  | A slow Paste failing after a later Copy overwrites the Copy's status                                                                        | packages/prefs-editor/src/PrefConditionEditor/ConditionClipboard.tsx:44 (ConditionClipboard, paste `say`)                               |     1 |      2 | low      |
| D3  | A slow Copy's late status overwrites the status of a later press                                                                            | packages/prefs-editor/src/PrefConditionEditor/ConditionClipboard.tsx:38 (ConditionClipboard, copy)                                      |     2 |      2 | low      |
| D4  | When the parent does not apply a remove, every later row's key still shifts, so rows take the wrong identity                                | packages/prefs-editor/src/PrefConditionEditor/ConditionGroupRows.tsx:19 (useRowKeys), :55 (remove)                                      |     2 |      5 | low      |
| D5  | A clipboard status that was cleared shows again when the condition changes back to the one it was said against                              | packages/prefs-editor/src/PrefConditionEditor/ConditionClipboard.tsx:69 (ConditionClipboard)                                            |     3 |      3 | low      |
| D6  | A compared number can be set to ±Infinity, which the condition then cannot be written with                                                  | packages/prefs-editor/src/PrefConditionEditor/ConditionRow.tsx:63 (ValueControl)                                                        |     4 |      1 | low      |
| D7  | A number comparison's value is clamped to the leaf's own bounds, so a strict comparison typed at or past a bound changes meaning            | packages/prefs-editor/src/PrefConditionEditor/ConditionRow.tsx:60 (ValueControl)                                                        |     5 |      1 | low      |
| D8  | The clipboard status's role="status" region mounts along with its text, so screen readers often never announce "Copied." or a paste failure | packages/prefs-editor/src/PrefConditionEditor/ConditionClipboard.tsx:63 (ConditionClipboard)                                            |     5 |      2 | low      |
| D9  | Changing a clause's comparison remounts its controls, so the picker just used loses focus                                                   | packages/prefs-editor/src/PrefConditionEditor/ConditionRow.tsx:117 (ConditionRow, `<Fragment key={comparison}>`)                        |     6 |      1 | medium   |
| D10 | The invalid-condition row puts its JSON in the comparison columns, leaving the wide first column empty                                      | packages/prefs-editor/src/PrefConditionEditor/PrefConditionEditor.tsx:105 (PrefConditionEditor, malformed branch)                       |     6 |      1 | low      |
| D11 | An entry exclusion leaves out the entry's field whichever list it names                                                                     | packages/prefs-editor/src/PrefConditionEditor/PrefConditionEditor.tsx:24 (excluded, `from === 'item'` branch)                           |     6 |      2 | low      |
| D12 | The editor for a list's or map's item showIf never tells the user that the condition is never applied                                       | packages/prefs-editor/src/PrefConditionEditor/PrefConditionEditor.tsx:95 (PrefConditionEditor, `site` memo)                             |     8 |      2 | medium   |
