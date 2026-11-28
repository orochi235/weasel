# prefs-editor: saturation

Repeated blind reviews of the area `prefs-editor` (10 files, 657 lines) at the frozen commit
`ca78c1c42a`, with no fixes between them, from `codex`, `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 15%, the next defect would cost over $1.96, or 40 occasions have run.
Stopped: ready to fix: 15.2 known defects per thousand lines, at least 5. The next defect should cost about $0.71. `skulkr scour report prefs-editor` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        2 |   2 |        2 |   2 |   0 |          – |      – |        – | $0.17 |    $0.09 |     0.2 |
|   2 | claude |        4 |   4 |        6 |   6 |   0 |       13.5 |    7.5 |   100.0% | $1.08 |    $0.21 |     2.0 |
|   3 | claude |        4 |   1 |        7 |   4 |   3 |        8.8 |    1.8 |    22.9% | $0.74 |    $0.28 |     1.9 |
|   4 | claude |        4 |   2 |        9 |   6 |   1 |       22.5 |   13.5 |    38.6% | $0.77 |    $0.31 |     1.8 |
|   5 | claude |        3 |   1 |       10 |   6 |   2 |       17.2 |    7.2 |    30.3% | $0.68 |    $0.34 |     1.9 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         1 |        2 |          – |      – |        – |       – |
| claude         | Chao2     |         4 |        8 |       11.0 |    3.0 |    20.0% |       – |
| all sources    | Chao2     |         5 |       10 |       17.2 |    7.2 |    30.3% |       – |
| codex × claude | Chapman   |         – |       10 |       26.0 |   16.0 |        – |       0 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                | where                                                                                                                                                       | first | codex | claude | severity |
|-----|-------------------------------------------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------------------------------------------------------------------------------------------------|------:|------:|-------:|----------|
| D1  | An outstanding clipboard read resolving after a newer condition edit (or after a later paste) overwrites that edit with its stale result              | packages/prefs-editor/src/PrefConditionEditor/ConditionClipboard.tsx:36                                                                                     |     1 |     1 |      0 | medium   |
| D2  | Copy reports success for conditions with non-finite numeric values that JSON.stringify writes as null, so Paste rejects them or changes their meaning | packages/prefs-editor/src/PrefConditionEditor/ConditionClipboard.tsx:18                                                                                     |     1 |     1 |      0 | low      |
| D3  | Adding a group to an empty editor writes { any: [] }, a condition that never holds, and the group disappears into the root                            | packages/prefs-editor/src/PrefConditionEditor/ConditionGroupRows.tsx:77 (ConditionGroupRows, "Any of…" button); PrefConditionEditor.tsx:117 (rootCondition) |     2 |     0 |      2 | medium   |
| D4  | Paste's failure message is tagged with the value from before the await, so it never shows if the value changed in the meantime                        | packages/prefs-editor/src/PrefConditionEditor/ConditionClipboard.tsx:18 (say, inside paste)                                                                 |     2 |     0 |      1 | low      |
| D5  | A pref with no name gets its path as the picker label, but its text value starts with a blank                                                         | packages/prefs-editor/src/PrefConditionEditor/PrefConditionEditor.tsx:107 (prefOptions)                                                                     |     2 |     0 |      3 | low      |
| D6  | The row's own fallback option labels an entry field "this entry:", while the picker names it for the item                                             | packages/prefs-editor/src/PrefConditionEditor/ConditionRow.tsx:98 (ConditionRow, where)                                                                     |     2 |     0 |      4 | low      |
| D7  | Rows are keyed by index, so removing a row hands later rows' control state to the wrong condition                                                     | packages/prefs-editor/src/PrefConditionEditor/ConditionGroupRows.tsx:61 (ConditionGroupRows, key={i})                                                       |     3 |     0 |      1 | low      |
| D8  | An exclude entry naming a whole entry (e.g. `phases.*`) leaves none of that entry's fields out of the picker                                          | packages/prefs-editor/src/PrefConditionEditor/PrefConditionEditor.tsx:22 (excluded)                                                                         |     4 |     0 |      2 | low      |
| D9  | The clipboard status message is tied to the identity of `value`, so it never shows when the consumer builds a fresh `value` on every render           | packages/prefs-editor/src/PrefConditionEditor/ConditionClipboard.tsx:41 (ConditionClipboard)                                                                |     4 |     0 |      1 | low      |
| D10 | Copy's "Copied." status is tagged with a value other than the one copied, so it can show against a condition that was never copied                    | packages/prefs-editor/src/PrefConditionEditor/ConditionClipboard.tsx:19 (copy)                                                                              |     5 |     0 |      1 | low      |
