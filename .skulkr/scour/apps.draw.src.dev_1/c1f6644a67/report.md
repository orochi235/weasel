# apps.draw.src.dev_1: saturation

Repeated blind reviews of the area `apps.draw.src.dev_1` (23 files, 1939 lines) at the frozen commit
`c1f6644a67`, with no fixes between them, from `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.10, or 40 occasions have run.
Stopped: the next occasion's chance of a new finding is under 20% (13.9%). The next defect should cost about $2.89. `skulkr scour report apps.draw.src.dev_1` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | claude |        4 |   4 |        4 |   4 |   0 |          – |      – |        – | $1.74 |    $0.43 |     3.2 |
|   2 | claude |        5 |   3 |        7 |   5 |   2 |       10.1 |    3.1 |    30.9% | $1.38 |    $0.44 |     3.6 |
|   3 | claude |        4 |   1 |        8 |   5 |   1 |       16.3 |    8.3 |    32.1% | $0.97 |    $0.51 |     2.6 |
|   4 | claude |        2 |   1 |        9 |   6 |   1 |       22.5 |   13.5 |    36.0% | $1.45 |    $0.61 |     3.5 |
|   5 | claude |        3 |   0 |        9 |   5 |   1 |       19.0 |   10.0 |    25.3% | $1.50 |    $0.78 |     3.3 |
|   6 | claude |        3 |   0 |        9 |   3 |   3 |       10.3 |    1.3 |     9.7% | $1.36 |    $0.93 |     3.3 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         1 |        1 |          – |      – |        – |       – |
| claude      | Chao2     |         6 |        9 |       10.3 |    1.3 |     9.7% |       – |
| all sources | Chao2     |         7 |       10 |       12.3 |    2.3 |    13.9% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                      | where                                                                                  | first | claude | severity |
|-----|-----------------------------------------------------------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------------------|------:|-------:|----------|
| D1  | Source links put the raw checkout path after vscode://file/ unescaped, so a path containing '#' or other URL delimiters is truncated; callback links share the construction | apps/draw/src/dev/detail/sourceLinks.tsx:74                                            |     – |      0 | low      |
| D2  | Navigating to an entry while a filter is active silently drops the selection, because the render-phase check clears a selection the active filters exclude                  | apps/draw/src/dev/RegistryInspector.tsx:117 (RegistryInspector)                        |     1 |      3 | medium   |
| D3  | The Tokens panel's gesture set claims to cover every gesture in the grammar but lists only 7 of them                                                                        | apps/draw/src/dev/badgeTokens.ts:47 (GESTURE_VALUES)                                   |     1 |      4 | low      |
| D4  | The entry-kind token set leaves out a kind that the detail panels render                                                                                                    | apps/draw/src/dev/badgeTokens.ts:144 (KIND_VALUES)                                     |     1 |      2 | low      |
| D5  | The route token set's description and docs describe an obsolete route grammar                                                                                               | apps/draw/src/dev/badgeTokens.ts:175 (routeTokenSet.description; also :22 and :158)    |     1 |      6 | low      |
| D6  | RouteBadge re-implements devtools' route renderer and renders routes differently from it                                                                                    | apps/draw/src/dev/detail/RouteBadge.tsx:45 (RouteBadge)                                |     2 |      1 | low      |
| D7  | toolNameColumn is documented as rendering a navigating EntryLink but renders plain text                                                                                     | apps/draw/src/dev/detail/GestureDetail.tsx:166 (toolNameColumn)                        |     2 |      1 | low      |
| D8  | The hash-mirroring mount effect clears a pending deep link from the URL before the link resolves                                                                            | apps/draw/src/dev/RegistryInspector.tsx:125 (RegistryInspector, hash-mirroring effect) |     2 |      1 | low      |
| D9  | The entry-kind token set lists kinds the inspector no longer has                                                                                                            | apps/draw/src/dev/badgeTokens.ts:140 (KIND_VALUES)                                     |     3 |      2 | low      |
| D10 | RouteBadge draws a wildcard key arg as a `*` keycap, so "any key" reads as the Asterisk key                                                                                 | apps/draw/src/dev/detail/RouteBadge.tsx:47 (RouteBadge)                                |     4 |      2 | low      |
