# labkit.dragging: saturation

Repeated blind reviews of the area `labkit.dragging` (12 files, 890 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Stopped: fewer than 1 defect per thousand lines estimated unseen (0.00). No new defect is expected. `skulkr scour report labkit.dragging` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        0 |   0 |        0 |   0 |   0 |          – |      – |        – | $0.01 |        – |     0.1 |
|   2 | codex  |        8 |   8 |        8 |   8 |   0 |       22.0 |   14.0 |    77.8% | $0.24 |    $0.03 |     1.6 |
|   3 | codex  |        6 |   1 |        9 |   4 |   5 |       10.1 |    1.1 |    12.7% | $0.31 |    $0.06 |     1.9 |
|   4 | codex  |        8 |   0 |        9 |   1 |   3 |        9.1 |    0.1 |     1.5% | $0.33 |    $0.10 |     1.6 |
|   5 | codex  |        7 |   0 |        9 |   0 |   1 |        9.0 |    0.0 |     0.0% | $0.35 |    $0.14 |     1.9 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         6 |        9 |        9.0 |    0.0 |     0.0% |       – |
| all sources | Chao2     |         6 |        9 |        5.0 |    0.0 |     0.0% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                  | where                                                                    | first | codex | severity |
|-----|-------------------------------------------------------------------------|--------------------------------------------------------------------------|------:|------:|----------|
| D1  | Concurrent drags of a shared palette item can drop into the wrong trial | packages/labkit/src/dragdrop/DragDropRuntime.tsx:120 (useDragDrop)       |     2 |     4 | medium   |
| D2  | Clicking a palette button leaves keyboard focus on the previous control | packages/labkit/src/dragdrop/Palette.tsx:23 (Palette)                    |     2 |     3 | medium   |
| D3  | Keyboard placement writes to a collapsed canvas                         | packages/labkit/src/dragdrop/DragDropRuntime.tsx:244 (PaletteDropTarget) |     2 |     3 | medium   |
| D4  | Long palette labels can push a column outside the panel                 | packages/labkit/src/dragdrop/Palette.less:3 (.lk-palette)                |     2 |     3 | low      |
| D5  | The feedback layer can overwrite a consumer layer with the same id      | packages/labkit/src/dragdrop/feedbackLayer.ts:19 (withDragFeedback)      |     2 |     4 | low      |
| D6  | The TrialTransport font fixture renders no transport controls           | packages/labkit/src/fontCascade.fixtures.tsx:31 (FIXTURES)               |     2 |     4 | low      |
| D7  | Drop feedback can remain valid after the destination becomes invalid    | packages/labkit/src/dragdrop/DragDropRuntime.tsx:108 (useDragDrop)       |     2 |     3 | medium   |
| D8  | Drop refusal text can be entirely offscreen                             | packages/labkit/src/dragdrop/DragGhost.tsx:17 (DragGhost)                |     2 |     3 | medium   |
| D9  | Consecutive placements can validate against the same stale state.       | packages/labkit/src/dragdrop/DragDropRuntime.tsx:134 (useDragDrop)       |     3 |     2 | medium   |
