# labkit.dragging: saturation

Repeated blind reviews of the area `labkit.dragging` (12 files, 890 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.37. `skulkr scour report labkit.dragging` rewrites this file from the ledger.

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
|   6 | codex  |        6 |   6 |       15 |   6 |   1 |       21.3 |    6.3 |    16.1% | $0.29 |    $0.10 |     1.0 |
|   7 | codex  |        4 |   2 |       17 |   6 |   3 |       22.1 |    5.1 |    13.2% | $0.29 |    $0.11 |     1.1 |
|   8 | codex  |        5 |   1 |       18 |   5 |   3 |       21.6 |    3.6 |     9.7% | $0.26 |    $0.12 |     0.8 |
|   9 | codex  |        5 |   0 |       18 |   4 |   2 |       21.6 |    3.6 |     7.3% | $0.26 |    $0.13 |     1.0 |
|  10 | codex  |        5 |   0 |       18 |   2 |   4 |       18.4 |    0.5 |     2.6% | $0.30 |    $0.15 |     1.0 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| all sources | Chao2     |        11 |       18 |       10.0 |    0.5 |     2.6% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                          | where                                                                    | first | codex | severity |
|-----|---------------------------------------------------------------------------------|--------------------------------------------------------------------------|------:|------:|----------|
| D1  | Concurrent drags of a shared palette item can drop into the wrong trial         | packages/labkit/src/dragdrop/DragDropRuntime.tsx:120 (useDragDrop)       |     2 |     4 | medium   |
| D2  | Clicking a palette button leaves keyboard focus on the previous control         | packages/labkit/src/dragdrop/Palette.tsx:23 (Palette)                    |     2 |     3 | medium   |
| D3  | Keyboard placement writes to a collapsed canvas                                 | packages/labkit/src/dragdrop/DragDropRuntime.tsx:244 (PaletteDropTarget) |     2 |     3 | medium   |
| D4  | Long palette labels can push a column outside the panel                         | packages/labkit/src/dragdrop/Palette.less:3 (.lk-palette)                |     2 |     3 | low      |
| D5  | The feedback layer can overwrite a consumer layer with the same id              | packages/labkit/src/dragdrop/feedbackLayer.ts:19 (withDragFeedback)      |     2 |     4 | low      |
| D6  | The TrialTransport font fixture renders no transport controls                   | packages/labkit/src/fontCascade.fixtures.tsx:31 (FIXTURES)               |     2 |     4 | low      |
| D7  | Drop feedback can remain valid after the destination becomes invalid            | packages/labkit/src/dragdrop/DragDropRuntime.tsx:108 (useDragDrop)       |     2 |     3 | medium   |
| D8  | Drop refusal text can be entirely offscreen                                     | packages/labkit/src/dragdrop/DragGhost.tsx:17 (DragGhost)                |     2 |     3 | medium   |
| D9  | Consecutive placements can validate against the same stale state.               | packages/labkit/src/dragdrop/DragDropRuntime.tsx:134 (useDragDrop)       |     3 |     2 | medium   |
| D10 | Undo can make a valid palette placement look occupied                           | packages/labkit/src/dragdrop/DragDropRuntime.tsx:147 (useDragDrop)       |     6 |     5 | medium   |
| D11 | Batched placements can announce an addition that gets rejected                  | packages/labkit/src/dragdrop/DragDropRuntime.tsx:148 (useDragDrop)       |     6 |     3 | medium   |
| D12 | First placement throws for an undefined initial state                           | packages/labkit/src/dragdrop/DragDropRuntime.tsx:147 (useDragDrop)       |     6 |     2 | medium   |
| D13 | Drag feedback stays at the old world point after a camera change                | packages/labkit/src/dragdrop/DragDropRuntime.tsx:130 (useDragDrop)       |     6 |     1 | medium   |
| D14 | Long drag labels and refusal reasons are clipped on narrow screens              | packages/labkit/src/dragdrop/DragGhost.less:3 (.lk-drag-ghost)           |     6 |     5 | medium   |
| D15 | A secondary press starts a drag for standalone Palette consumers                | packages/labkit/src/dragdrop/Palette.tsx:27 (Palette)                    |     6 |     1 | low      |
| D16 | Moving the pointer can draw an old drop verdict at the new spot                 | packages/labkit/src/dragdrop/feedbackLayer.ts:14 (withDragFeedback)      |     7 |     4 | medium   |
| D17 | An accepted drop probes the release twice                                       | packages/labkit/src/dragdrop/DragDropRuntime.tsx:150 (useDragDrop)       |     7 |     2 | low      |
| D18 | Secondary-button presses on a palette item steal focus from the current control | packages/labkit/src/dragdrop/Palette.tsx:22 (Palette)                    |     8 |     2 | low      |
