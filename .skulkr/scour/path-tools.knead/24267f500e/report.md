# path-tools.knead: saturation

Repeated blind reviews of the area `path-tools.knead` (9 files, 884 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.48, or 40 occasions have run.
Stopped: the next occasion's chance of a new finding is under 20% (15.0%). The next defect should cost about $0.17. `skulkr scour report path-tools.knead` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.01 |    $0.01 |     0.1 |
|   2 | codex  |       10 |   9 |       10 |   9 |   1 |       19.0 |    9.0 |    66.9% | $0.34 |    $0.03 |     2.1 |
|   3 | codex  |        9 |   5 |       15 |  11 |   3 |       28.4 |   13.4 |    43.2% | $0.39 |    $0.05 |     2.5 |
|   4 | codex  |       10 |   3 |       18 |  10 |   4 |       27.4 |    9.4 |    26.3% | $0.33 |    $0.06 |     2.1 |
|   5 | codex  |        9 |   1 |       19 |   7 |   6 |       22.3 |    3.3 |    12.6% | $0.34 |    $0.07 |     2.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         6 |       20 |       24.4 |    4.4 |    15.0% |       – |
| all sources | Chao2     |         6 |       20 |        5.0 |    4.4 |    15.0% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                               | where                                                                                                                                      | first | codex | severity |
|-----|--------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Host keeps the caller's mutable selection Set, so later mutations change selectedAnchors without notifying subscribers               | packages/path-tools/src/host/createPathEditHost.ts:89 (setSelectedAnchors)                                                                 |     – |     0 | low      |
| D2  | Knead uses a circular world radius from the larger axis extent, so under anisotropic scale it moves points outside the visible brush | packages/path-tools/src/knead/knead.ts:67 (pxReach)                                                                                        |     2 |     4 | medium   |
| D3  | Knead applies the same brush movement twice when a group and its editable path descendant are both operands.                         | packages/path-tools/src/knead/kneadTargets.ts:29; packages/path-tools/src/knead/knead.ts:92                                                |     1 |     3 | medium   |
| D4  | A negative finite handle angle step silently disables step snapping                                                                  | packages/path-tools/src/handleSnap/handleSnap.ts:58 (handleSnapSource)                                                                     |     2 |     3 | low      |
| D5  | A failed mode transition changes the host's held path                                                                                | packages/path-tools/src/host/createPathEditHost.ts:80 (setEditingId)                                                                       |     2 |     1 | low      |
| D6  | An empty-string path id is treated as a close in a mode-backed host                                                                  | packages/path-tools/src/host/createPathEditHost.ts:81 (setEditingId), packages/path-tools/src/host/usePathEditMode.ts:27 (usePathEditMode) |     2 |     1 | low      |
| D7  | Changing the editable predicate leaves path-edit subscribers stale                                                                   | packages/path-tools/src/host/usePathEditMode.ts:24 (usePathEditMode)                                                                       |     2 |     4 | medium   |
| D8  | A stationary or zero-strength Knead dab can replace editable text                                                                    | packages/path-tools/src/knead/knead.ts:90 (strokeFrom)                                                                                     |     2 |     1 | low      |
| D9  | The package entry example overstates what the combined preset enables                                                                | packages/path-tools/src/index.ts:4 (package documentation)                                                                                 |     2 |     2 | low      |
| D10 | Knead drops motion between the last move event and release                                                                           | packages/path-tools/src/knead/knead.ts:160 (kneadAction)                                                                                   |     2 |     1 | medium   |
| D11 | A failing Knead commit can leave the text conversion journal open                                                                    | packages/path-tools/src/knead/knead.ts:105 (strokeFrom)                                                                                    |     2 |     1 | medium   |
| D12 | Knead deforms unrelated artwork when the selection has no editable outlines                                                          | packages/path-tools/src/knead/kneadTargets.ts:31 (kneadTargets)                                                                            |     3 |     3 | medium   |
| D13 | Knead misses text first reached on the last pointer move                                                                             | packages/path-tools/src/knead/knead.ts:90 (strokeFrom.dab)                                                                                 |     3 |     3 | medium   |
| D14 | Switching paths directly through the host carries the old path's anchor selection                                                    | packages/path-tools/src/host/createPathEditHost.ts:87 (createPathEditHost)                                                                 |     3 |     2 | medium   |
| D15 | Handle snapping misses step directions across the half-turn for custom increments                                                    | packages/path-tools/src/handleSnap/handleSnap.ts:59 (handleSnapSource)                                                                     |     3 |     2 | low      |
| D16 | A target-only host calls close again after the target has closed                                                                     | packages/path-tools/src/host/createPathEditHost.ts:77 (createPathEditHost)                                                                 |     3 |     1 | low      |
| D17 | Handle snapping ignores one direction of the opposite handle’s line                                                                  | packages/path-tools/src/handleSnap/handleSnap.ts:54 (handleSnapSource)                                                                     |     4 |     2 | medium   |
| D18 | Retargeting within the same mode emits an extra host notification                                                                    | packages/path-tools/src/host/createPathEditHost.ts:85 (createPathEditHost)                                                                 |     4 |     2 | low      |
| D19 | Adjusting one Knead setting rewrites the other setting across the stroke                                                             | packages/path-tools/src/knead/knead.ts:166 (kneadAction replay)                                                                            |     4 |     2 | medium   |
| D20 | The package reference points readers to a draw preset that core does not export.                                                     | packages/path-tools/src/index.ts:3 (package documentation)                                                                                 |     5 |     1 | low      |
