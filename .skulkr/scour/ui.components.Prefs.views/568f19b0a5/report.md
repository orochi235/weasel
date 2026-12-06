# ui.components.Prefs.part1: saturation

Repeated blind reviews of the area `ui.components.Prefs.part1` (40 files, 3922 lines) at the frozen commit
`568f19b0a5`, with no fixes between them, from `codex`, `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.21, or 40 occasions have run.
Stopped: fewer than 1 defect per thousand lines estimated unseen (0.54). The next defect should cost about $1.37. `skulkr scour report ui.components.Prefs.part1` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        2 |   2 |        2 |   2 |   0 |          – |      – |        – | $0.22 |    $0.11 |     0.3 |
|   2 | claude |        4 |   4 |        6 |   6 |   0 |       13.5 |    7.5 |    71.4% | $1.54 |    $0.29 |     2.8 |
|   3 | claude |        2 |   1 |        7 |   6 |   1 |       12.0 |    5.0 |    64.3% | $0.63 |    $0.34 |     2.1 |
|   4 | claude |        2 |   0 |        7 |   5 |   1 |       10.8 |    3.8 |    44.1% | $0.65 |    $0.43 |     1.9 |
|   5 | claude |        4 |   1 |        8 |   4 |   3 |       10.1 |    2.1 |    20.8% | $0.81 |    $0.48 |     2.5 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         1 |        2 |          – |      – |        – |       – |
| claude         | Chao2     |         4 |        7 |       10.0 |    3.0 |    25.0% |       – |
| all sources    | Chao2     |         5 |        8 |        5.0 |    2.1 |    20.8% |       – |
| codex × claude | Chapman   |         – |        8 |       11.0 |    3.0 |        – |       1 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                      | where                                                                    | first | codex | claude | severity |
|-----|---------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------|------:|------:|-------:|----------|
| D1  | GroupTabs throws on an empty tabs array by reading tabs[0].id                                                                               | packages/ui/src/components/Prefs/GroupTabs.tsx:32 (GroupTabs)            |     1 |     1 |      0 | low      |
| D2  | SplitRow keys terminal rows by display label, giving duplicate keys and misrouted local state when options share a label                    | packages/ui/src/components/Prefs/SplitRow.tsx:120 (SplitRow)             |     1 |     1 |      1 | low      |
| D3  | A filterable bar-root form remounts its filter field, losing focus, when the query starts or stops matching                                 | packages/ui/src/components/Prefs/PrefsForm.tsx:254 (PrefsFormBody)       |     2 |     0 |      4 | medium   |
| D4  | A non-text list's add and remove controls stay enabled while its item's enableIf disables every entry                                       | packages/ui/src/components/Prefs/ListLeaf.tsx:67 (ListLeaf)              |     2 |     0 |      2 | medium   |
| D5  | MapEditor drops a just-added or half-typed row whenever the owner's echoed value isn't reference-equal                                      | packages/ui/src/components/Prefs/MapEditor.tsx:19 (holds)                |     2 |     0 |      2 | low      |
| D6  | The resizable rail's width is not kept across reloads                                                                                       | packages/ui/src/components/Prefs/RailLayout.tsx:39 (RailLayout)          |     2 |     0 |      1 | low      |
| D7  | A pane's run of rows is keyed by its first entry, so a condition hiding or revealing a group or the leading leaf remounts the rows after it | packages/ui/src/components/Prefs/PrefsPane.tsx:69 (PrefsPane / paneRuns) |     3 |     0 |      1 | low      |
| D8  | A rail page's as: 'panel' group heads itself h5 directly under the page's h3, skipping h4                                                   | packages/ui/src/components/Prefs/PrefsPane.tsx:255 (PanePanel)           |     5 |     0 |      1 | low      |
