# path-tools.girth: saturation

Repeated blind reviews of the area `path-tools.girth` (8 files, 795 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Stopped: D2 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.15. `skulkr scour report path-tools.girth` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        2 |   1 |        2 |   2 |   0 |          – |      – |        – | $0.01 |    $0.00 |     0.2 |
|   2 | codex  |       14 |  12 |       15 |  14 |   1 |       37.8 |   22.8 |    76.6% | $0.39 |    $0.03 |     3.6 |
|   3 | codex  |       12 |   2 |       17 |   7 |   9 |       18.8 |    1.8 |    10.9% | $0.24 |    $0.04 |     1.9 |
|   4 | codex  |       12 |   2 |       19 |   8 |   3 |       27.0 |    8.0 |    16.4% | $0.22 |    $0.05 |     1.8 |
|   5 | codex  |       14 |   1 |       20 |   7 |   3 |       26.5 |    6.5 |    11.1% | $0.38 |    $0.06 |     2.6 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         6 |       20 |       26.8 |    6.8 |    11.1% |       – |
| all sources | Chao2     |         6 |       20 |        5.0 |    6.8 |    11.1% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                      | where                                                                      | first | codex | severity |
|-----|-------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------|------:|------:|----------|
| D1  | useFilletControls omits getServerSnapshot from useSyncExternalStore, so server rendering throws             | packages/path-tools/src/fillet/useFilletControls.ts:61 (useFilletControls) |     2 |     4 | low      |
| D2  | Girth drag grips an anchor on a different subpath from the grabbed stroke edge                              | packages/path-tools/src/girth/widthEdit.ts:104 (gripAt)                    |     1 |     5 | medium   |
| D3  | An overlapping stroke can block clearing another stroke's visible width point.                              | packages/path-tools/src/girth/girthActions.ts:138                          |     1 |     4 | medium   |
| D4  | Leaving the canvas with Alt or Shift held leaves the Girth grab marker visible                              | packages/path-tools/src/girth/useGirthTool.ts:79 (useGirthTool)            |     2 |     1 | medium   |
| D5  | Girth's overlay retains deleted or undone width points                                                      | packages/path-tools/src/girth/girthOverlay.ts:38 (createGirthOverlay)      |     2 |     4 | medium   |
| D6  | Girth can grab a stroke much farther away than its configured screen reach                                  | packages/path-tools/src/girth/girthActions.ts:75 (found)                   |     2 |     4 | medium   |
| D7  | Adding a width point changes per-anchor colors                                                              | packages/path-tools/src/girth/widthEdit.ts:213 (storedWith)                |     2 |     4 | medium   |
| D8  | The width-point overlay and clear hit area disagree with an aligned stroke's drawn edge                     | packages/path-tools/src/girth/widthEdit.ts:153 (widthPointNear)            |     2 |     3 | medium   |
| D9  | The Girth drag marker jumps away from the edge of a nibbed or aligned stroke                                | packages/path-tools/src/girth/girthActions.ts:103 (edgeOf)                 |     2 |     1 | medium   |
| D10 | Girth barely moves a thin nib's edge in response to a full drag                                             | packages/path-tools/src/girth/widthEdit.ts:166 (gripAt)                    |     2 |     4 | medium   |
| D11 | Dragging a bevel's stroke can shrink the bevel                                                              | packages/path-tools/src/girth/widthEdit.ts:174 (gripAt)                    |     2 |     3 | medium   |
| D12 | Girth can grab a stroke through a dash gap                                                                  | packages/path-tools/src/girth/widthEdit.ts:84 (edgeAt)                     |     2 |     4 | medium   |
| D13 | Girth commits the last move sample when release lands elsewhere                                             | packages/path-tools/src/girth/girthActions.ts:171 (dragAction)             |     2 |     1 | medium   |
| D14 | Replaying a Girth drag can use a reach the tool explicitly overrides                                        | packages/path-tools/src/girth/girthActions.ts:183 (dragAction)             |     2 |     1 | medium   |
| D15 | The fillet panel reads corner indices from a different path than the action edits                           | packages/path-tools/src/fillet/useFilletControls.ts:41 (snapshot)          |     2 |     2 | medium   |
| D16 | An invalid tool-level reach can prevent Girth from grabbing strokes or let it grab strokes at any distance. | packages/path-tools/src/girth/useGirthTool.ts:48 (useGirthTool)            |     3 |     2 | low      |
| D17 | Girth accepts grabs in an invisible semicircle beyond a butt cap.                                           | packages/path-tools/src/girth/widthEdit.ts:98 (widthEdgeAt)                |     3 |     2 | medium   |
| D18 | Width lines show unscaled offsets when stroke rendering scales them.                                        | packages/path-tools/src/girth/girthOverlay.ts:47 (createGirthOverlay)      |     4 |     1 | medium   |
| D19 | A one-sided drag pins the untouched side to the current base width.                                         | packages/path-tools/src/girth/widthEdit.ts:204 (draggedWidth)              |     4 |     1 | medium   |
| D20 | Switching tools during a Girth drag restores the focus that deactivation cleared.                           | packages/path-tools/src/girth/girthActions.ts:176 (dragAction)             |     5 |     1 | medium   |
