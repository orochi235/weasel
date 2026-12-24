# prefs-editor.KindEditor: saturation

Repeated blind reviews of the area `prefs-editor.KindEditor` (10 files, 535 lines) at the frozen commit
`1428c328eb`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.26, or 40 occasions have run.
Stopped: D1 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.22. `skulkr scour report prefs-editor.KindEditor` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        9 |   9 |        9 |   9 |   0 |          – |      – |        – | $0.13 |    $0.01 |     1.1 |
|   2 | codex  |        9 |   2 |       11 |   4 |   7 |       11.6 |    0.6 |     4.9% | $0.36 |    $0.04 |     1.5 |
|   3 | codex  |       10 |   3 |       14 |   6 |   2 |       20.0 |    6.0 |    16.1% | $0.33 |    $0.06 |     1.3 |
|   4 | codex  |       10 |   1 |       15 |   6 |   1 |       20.6 |    5.6 |    14.2% | $0.36 |    $0.08 |     1.8 |
|   5 | codex  |        8 |   0 |       15 |   5 |   2 |       20.0 |    5.0 |     9.1% | $0.31 |    $0.10 |     1.3 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       15 |       20.0 |    5.0 |     9.1% |       – |
| all sources | Chao2     |         5 |       15 |        5.0 |    5.0 |     9.1% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                              | where                                                                         | first | codex | severity |
|-----|-------------------------------------------------------------------------------------|-------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Rating story exposes several checked radios for one rating                          | packages/prefs-editor/src/KindEditor/KindEditor.stories.tsx:30 (rating)       |     1 |     5 | low      |
| D2  | Changing the bench value leaves the drag ghost showing the default                  | packages/prefs-editor/src/KindEditor/Surfaces.tsx:87 (KIT_SURFACES ghost)     |     1 |     5 | medium   |
| D3  | Changing kind in Attributes carries over the previous kind's value                  | packages/prefs-editor/src/KindEditor/KindEditor.tsx:76 (editLeaf)             |     1 |     5 | medium   |
| D4  | The Attributes Key field accepts a rename the bench discards                        | packages/prefs-editor/src/KindEditor/KindEditor.tsx:108 (KindEditor)          |     1 |     5 | medium   |
| D5  | The node-properties card stays uniform for mixed list samples                       | packages/prefs-editor/src/KindEditor/PanelSurface.tsx:47 (PanelSurface)       |     1 |     5 | medium   |
| D6  | The drag ghost still follows the pointer while Disabled is on                       | packages/prefs-editor/src/KindEditor/GhostSurface.tsx:23 (GhostSurface)       |     1 |     5 | medium   |
| D7  | Open popover fields fall outside the bench's history shortcut check                 | packages/prefs-editor/src/KindEditor/KindEditor.tsx:81 (onKey)                |     1 |     1 | medium   |
| D8  | A narrow host clips access to the surfaces pane                                     | packages/prefs-editor/src/KindEditor/KindEditor.module.css:6 (.editor)        |     1 |     3 | medium   |
| D9  | Host surface IDs can collide with built-in card IDs                                 | packages/prefs-editor/src/KindEditor/Surfaces.tsx:98 (Surfaces)               |     1 |     1 | low      |
| D10 | Menus drop the host's renderer map                                                  | packages/prefs-editor/src/KindEditor/Surfaces.tsx:78 (KIT_SURFACES menu draw) |     2 |     4 | medium   |
| D11 | Editing only the second scratch node can silently clear the inspector's mixed state | packages/prefs-editor/src/KindEditor/PanelSurface.tsx:49 (PanelSurface)       |     2 |     2 | medium   |
| D12 | Syncing the scratch panel adds phantom undo steps                                   | packages/prefs-editor/src/KindEditor/PanelSurface.tsx:45 (PanelSurface)       |     3 |     1 | high     |
| D13 | The Attributes picker can select a kind that has no bench entry                     | packages/prefs-editor/src/KindEditor/KindEditor.tsx:67 (KindEditor)           |     3 |     2 | medium   |
| D14 | Opening and closing Kinds drops keyboard focus                                      | packages/prefs-editor/src/KindEditor/useKindsAnnex.tsx:21 (useKindsAnnex)     |     3 |     1 | medium   |
| D15 | The resting ghost exposes controls that accept input and discard it                 | packages/prefs-editor/src/KindEditor/GhostSurface.tsx:34 (GhostSurface)       |     4 |     1 | low      |
