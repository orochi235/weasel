# apps.draw.src.document: saturation

Repeated blind reviews of the area `apps.draw.src.document` (17 files, 945 lines) at the frozen commit
`c1f6644a67`, with no fixes between them, from `claude`, `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.48, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.81. `skulkr scour report apps.draw.src.document` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | claude |        2 |   2 |        2 |   2 |   0 |          – |      – |        – | $0.78 |    $0.39 |     1.4 |
|   2 | claude |        1 |   1 |        3 |   3 |   0 |        4.5 |    1.5 |    50.0% | $0.45 |    $0.41 |     1.0 |
|   3 | claude |        0 |   0 |        3 |   3 |   0 |        5.0 |    2.0 |    66.7% | $0.42 |    $0.55 |     1.4 |
|   4 | claude |        0 |   0 |        3 |   3 |   0 |        5.3 |    2.3 |    75.0% | $0.27 |    $0.64 |     1.0 |
|   5 | claude |        1 |   1 |        4 |   4 |   0 |        8.8 |    4.8 |    85.7% | $0.48 |    $0.60 |     1.2 |
|   6 | claude |        0 |   0 |        4 |   4 |   0 |        9.0 |    5.0 |    88.2% | $0.30 |    $0.67 |     1.0 |
|   7 | claude |        1 |   0 |        4 |   3 |   1 |        5.3 |    1.3 |    54.0% | $0.76 |    $0.86 |     1.8 |
|   8 | claude |        2 |   1 |        5 |   3 |   2 |        7.0 |    2.0 |    36.0% | $0.51 |    $0.79 |     1.2 |
|   9 | claude |        0 |   0 |        5 |   3 |   2 |        7.0 |    2.0 |    36.7% | $0.59 |    $0.91 |     0.9 |
|  10 | claude |        1 |   0 |        5 |   3 |   1 |        6.3 |    1.4 |    34.9% | $0.70 |    $1.05 |     1.6 |
|  11 | codex  |        1 |   1 |        6 |   4 |   1 |        8.7 |    2.7 |    42.3% | $0.22 |    $0.91 |     0.1 |
|  12 | codex  |        1 |   1 |        7 |   5 |   1 |       11.6 |    4.6 |    48.2% | $0.22 |    $0.81 |     0.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         3 |        2 |        2.7 |    0.7 |    50.0% |       – |
| claude         | Chao2     |        10 |        5 |        6.3 |    1.4 |    34.9% |       – |
| all sources    | Chao2     |        13 |        7 |       12.0 |   10.0 |    58.8% |       – |
| claude × codex | Chapman   |         – |        7 |       17.0 |   10.0 |        – |       0 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                               | where                                                                                                        | first | claude | codex | severity |
|-----|------------------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------------------------------|------:|-------:|------:|----------|
| D1  | draw decides which options a format reads with its own rule, the opposite of the export package's on a format that lists none                        | apps/draw/src/exportPage.ts:26 (reads)                                                                       |     1 |      1 |     0 | low      |
| D2  | A family the browser swaps for another counts as installed, so the menu lists a face it can't draw                                                   | apps/draw/src/fonts.ts:74 (isInstalled)                                                                      |     1 |      2 |     0 | low      |
| D3  | Draw hand-maintains its own list of path-effect kinds, so a kind added in core gets no routing kind and no name in draw                              | apps/draw/src/nodeKinds.ts:10 (EFFECT_KINDS)                                                                 |     2 |      3 |     0 | low      |
| D4  | Every hot reload of main.tsx adds another vite:preloadError listener that is never removed                                                           | apps/draw/src/main.tsx:22 (module body, reloadOnStaleChunks())                                               |     5 |      1 |     0 | low      |
| D5  | Enabling machine-font outlines also fetches local outlines for families a document auto-enrolled, not just the families in the menu                  | apps/draw/src/fonts.ts:124 (enableMachineFontOutlines)                                                       |     8 |      1 |     0 | low      |
| D6  | Export name builder checks for an empty name before stripping `.svg`, so a file named `.svg` exports as `.pdf` with no base filename                 | apps/draw/src/exportPage.ts:24 (export name builder)                                                         |    11 |      0 |     1 | low      |
| D7  | Export Selection is enabled when the selection has no exportable area, then returns silently with no file and no notice                              | apps/draw/src/exportPage.ts:53 (export selection), apps/draw/src/fileCommands.ts:105                         |    12 |      0 |     1 | –        |
| D8  | Discard leaves mode edits applied once bounded history evicts them, undoing only those still on the undo stack with no indication of partial discard | apps/draw/src/modality/machine.ts:119 (discardSinceEntry)                                                    |     – |      0 |     0 | low      |
| D9  | Discard in a history-recording soft mode can leave the mode's own discarded edit on the redo stack                                                   | apps/draw/src/modality/machine.ts:122 (discardSinceEntry)                                                    |     – |      0 |     0 | medium   |
| D10 | Discard keeps edits the mode coalesced into the entry on top at entry once that entry has been undone                                                | apps/draw/src/modality/machine.ts:148 (restoreTopAtEntry), machine.ts:80 (observer recording undone entries) |     – |      0 |     0 | medium   |
| D11 | Discard in a history-recording soft mode does not revert a pre-entry history entry that the mode redid, so it stays applied after discard            | apps/draw/src/modality/machine.ts:79 (enterMode's observer), :114 (discardSinceEntry)                        |     – |      0 |     0 | low      |
| D12 | Discard's reapply of pre-entry entries that were lost can merge them into one history entry                                                          | apps/draw/src/modality/machine.ts:139 (discardSinceEntry)                                                    |     – |      0 |     0 | low      |
