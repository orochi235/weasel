# labkit.loupe.lite: saturation

Repeated blind reviews of the area `labkit.loupe.lite` (16 files, 1355 lines) at the frozen commit
`65119ae9d1`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.48, or 40 occasions have run.
Stopped: D1 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.12. `skulkr scour report labkit.loupe.lite` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        2 |   2 |        2 |   2 |   0 |          – |      – |        – | $0.02 |    $0.01 |     0.2 |
|   2 | codex  |       12 |  10 |       12 |  10 |   2 |       24.5 |   12.5 |    51.0% | $0.43 |    $0.04 |     3.0 |
|   3 | codex  |       13 |   5 |       17 |   9 |   6 |       21.5 |    4.5 |    20.0% | $0.34 |    $0.05 |     2.6 |
|   4 | codex  |       10 |   3 |       20 |   9 |   5 |       26.1 |    6.1 |    17.3% | $0.32 |    $0.06 |     2.2 |
|   5 | codex  |       10 |   2 |       22 |  10 |   3 |       35.3 |   13.3 |    18.1% | $0.35 |    $0.07 |     2.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       22 |       35.3 |   13.3 |    18.1% |       – |
| all sources | Chao2     |         5 |       22 |        5.0 |   13.3 |    18.1% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                              | where                                                               | first | codex | severity |
|-----|---------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------|------:|------:|----------|
| D1  | A visible lite lens can keep sampling stale screen coordinates after its host moves.                                | packages/labkit/src/loupe/lite/useLitePlacement.ts:76               |     1 |     5 | medium   |
| D2  | A newly attached or replaced lens-report callback misses the currently visible lens.                                | packages/labkit/src/loupe/lite/useLensReport.ts:15                  |     1 |     4 | medium   |
| D3  | The LiteLoupe mode documentation promises a source switch the option cannot make.                                   | packages/labkit/src/loupe/lite/types.ts:62 (LoupeOptions)           |     2 |     3 | medium   |
| D4  | The Lite lab preset story eagerly imports the full loupe.                                                           | packages/labkit/src/loupe/lite/LiteLoupe.stories.tsx:3 (LabPreset)  |     2 |     3 | low      |
| D5  | The portaled bubble uses host dimensions without converting them to the portal's scale.                             | packages/labkit/src/loupe/lite/LiteLoupe.tsx:171 (LiteLoupe)        |     2 |     4 | medium   |
| D6  | A border or scroll on the lab body offsets the portal.                                                              | packages/labkit/src/loupe/lite/useLitePlacement.ts:42 (placementOf) |     2 |     3 | low      |
| D7  | Unmounting a hollow loupe can leave its last drawing on a retained tiled surface.                                   | packages/labkit/src/loupe/lite/useLensDamage.ts:59 (useLensDamage)  |     2 |     3 | medium   |
| D8  | The Lite eyedropper ignores the click position and requires a prior hover.                                          | packages/labkit/src/loupe/lite/useLoupe.ts:241 (useLoupe)           |     2 |     1 | medium   |
| D9  | Replacing the host element behind a stable ref leaves the dispatcher attached to the old host.                      | packages/labkit/src/loupe/lite/LoupeGestures.tsx:48 (LoupeGestures) |     2 |     3 | medium   |
| D10 | Lab-region color sampling probes the wrong document when the lite loupe is portaled into a popout.                  | packages/labkit/src/loupe/lite/LabLiteLoupe.tsx:31 (LabLiteLoupe)   |     2 |     4 | medium   |
| D11 | Enabling the lens under a stationary pointer reports the previous aim before reporting the current one.             | packages/labkit/src/loupe/lite/useLoupe.ts:212 (useLoupe)           |     2 |     2 | medium   |
| D12 | Removing the active source can leave the last sampled color reported indefinitely.                                  | packages/labkit/src/loupe/lite/useLoupe.ts:227 (useLoupe)           |     2 |     2 | medium   |
| D13 | DOM content in the bubble can intercept input and take keyboard focus.                                              | packages/labkit/src/loupe/lite/LoupeBubble.tsx:61 (LoupeBubble)     |     3 |     1 | medium   |
| D14 | A themed host with paint containment clips the lens where it extends past the host.                                 | packages/labkit/src/loupe/lite/useLitePlacement.ts:45 (placementOf) |     3 |     1 | medium   |
| D15 | The loupe never starts tracking a host assigned to an external ref after mount.                                     | packages/labkit/src/loupe/lite/LiteLoupe.tsx:59 (useLiteHost)       |     3 |     2 | medium   |
| D16 | A followed camera can remain stuck on a view between frames.                                                        | packages/labkit/src/loupe/lite/useFollowed.ts:19 (useFollowed)      |     3 |     1 | low      |
| D17 | The eyedropper treats clipped square corners as magnified content.                                                  | packages/labkit/src/loupe/lite/useLoupe.ts:72 (insideLens)          |     3 |     1 | low      |
| D18 | A stationary lite lens keeps displaying an old region after the underlying content changes.                         | packages/labkit/src/loupe/lite/LiteLoupe.tsx:155 (LiteLoupe)        |     4 |     1 | medium   |
| D19 | Replacing onLens while the lens is visible leaves the previous drawing owner without a signal to clear its drawing. | packages/labkit/src/loupe/lite/useLensReport.ts:17 (useLensReport)  |     4 |     1 | medium   |
| D20 | After a host change, hollow-lens damage can invalidate the new host and leave the previous drawing on the old host. | packages/labkit/src/loupe/lite/useLensDamage.ts:50 (useLensDamage)  |     4 |     1 | medium   |
| D21 | LiteLoupe continues to render the live source when pixel mode is selected.                                          | packages/labkit/src/loupe/lite/LiteLoupe.tsx:127 (LiteLoupe)        |     5 |     1 | medium   |
| D22 | Canvas zoom consumes the wheel event before the lab-wide lite loupe can magnify.                                    | packages/labkit/src/loupe/lite/LabLiteLoupe.tsx:39 (LabLiteLoupe)   |     5 |     1 | medium   |
