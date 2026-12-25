# path-tools.knead: saturation

Repeated blind reviews of the area `path-tools.knead` (8 files, 884 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D21 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.28. `skulkr scour report path-tools.knead` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.01 |    $0.01 |     0.1 |
|   2 | codex  |       10 |   8 |       10 |   9 |   1 |       19.0 |    9.0 |    66.9% | $0.34 |    $0.03 |     2.1 |
|   3 | codex  |        9 |   5 |       15 |  11 |   3 |       28.4 |   13.4 |    43.2% | $0.39 |    $0.05 |     2.5 |
|   4 | codex  |       10 |   3 |       18 |  10 |   4 |       27.4 |    9.4 |    26.3% | $0.33 |    $0.06 |     2.1 |
|   5 | codex  |        9 |   1 |       19 |   7 |   6 |       22.3 |    3.3 |    12.6% | $0.34 |    $0.07 |     2.2 |
|   6 | codex  |        5 |   5 |       24 |  12 |   6 |       34.0 |   10.0 |    22.7% | $0.30 |    $0.07 |     1.1 |
|   7 | codex  |        5 |   2 |       26 |  11 |   9 |       31.8 |    5.8 |    17.6% | $0.27 |    $0.08 |     1.1 |
|   8 | codex  |        4 |   0 |       26 |  10 |   7 |       32.3 |    6.3 |    15.7% | $0.27 |    $0.09 |     1.0 |
|   9 | codex  |        6 |   2 |       28 |  11 |   8 |       34.7 |    6.7 |    15.8% | $0.28 |    $0.09 |     0.9 |
|  10 | codex  |        4 |   0 |       28 |  11 |   7 |       35.8 |    7.8 |    15.3% | $0.28 |    $0.10 |     1.0 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |        9 |       11.4 |    2.4 |    14.8% |       – |
| all sources | Chao2     |        11 |       29 |       10.0 |    9.4 |    16.5% |       – |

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
| D21 | When the mode machine's target changes to another path, the host carries the old path's anchor selection over to the new path        | packages/path-tools/src/host/createPathEditHost.ts:132 (createPathEditHost)                                                                |     6 |     5 | medium   |
| D22 | A refused retarget clears the anchor selection on the path that is still being edited                                                | packages/path-tools/src/host/createPathEditHost.ts:115 (setEditingId)                                                                      |     6 |     5 | medium   |
| D23 | Host options for a target-backed host accept an exit mode that the host never uses                                                   | packages/path-tools/src/host/createPathEditHost.ts:53 (PathEditHostOptions)                                                                |     6 |     1 | low      |
| D24 | Creating a host reads the mode machine's target even when the machine is not in path-edit mode                                       | packages/path-tools/src/host/createPathEditHost.ts:87 (createPathEditHost)                                                                 |     6 |     5 | medium   |
| D25 | A later render sends a path-open notification again after it was already delivered                                                   | packages/path-tools/src/host/usePathEditMode.ts:64 (usePathEditMode)                                                                       |     6 |     2 | low      |
| D26 | When the editable predicate changes, the open path can close and subscribers are never notified                                      | packages/path-tools/src/host/usePathEditMode.ts:64 (usePathEditMode)                                                                       |     7 |     3 | medium   |
| D27 | Snap guides stop short of a handle that was lengthened during the drag                                                               | packages/path-tools/src/handleSnap/handleSnap.ts:50 (handleSnapSource)                                                                     |     7 |     1 | low      |
| D28 | Closing a strict path-edit mode through the host silently does nothing                                                               | packages/path-tools/src/host/createMachinePathEditHost.ts:21 (createMachinePathEditHost)                                                   |     9 |     1 | medium   |
| D29 | The package overview points Drape users to a subpath that does not export the Drape factory                                          | packages/path-tools/src/index.ts:4 (package documentation)                                                                                 |     9 |     1 | low      |
