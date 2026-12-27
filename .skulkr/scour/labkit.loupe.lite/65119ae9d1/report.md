# labkit.loupe.lite: saturation

Repeated blind reviews of the area `labkit.loupe.lite` (19 files, 1355 lines) at the frozen commit
`65119ae9d1`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.36, or 40 occasions have run.
Stopped: D40 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.32. `skulkr ledger report labkit.loupe.lite` rewrites this file from the ledger.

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
|   6 | codex  |       10 |  10 |       32 |  20 |   3 |       87.6 |   55.6 |    32.5% | $0.43 |    $0.06 |     2.2 |
|   7 | codex  |        7 |   5 |       36 |  22 |   5 |       77.5 |   41.5 |    32.0% | $0.34 |    $0.06 |     1.7 |
|   8 | codex  |       10 |  10 |       46 |  32 |   5 |      135.6 |   89.6 |    41.4% | $0.51 |    $0.06 |     4.4 |
|   9 | codex  |        7 |   1 |       47 |  27 |  11 |       76.5 |   29.5 |    30.3% | $0.49 |    $0.07 |     4.6 |
|  10 | codex  |       10 |   2 |       49 |  28 |   6 |      107.8 |   58.8 |    29.7% | $0.50 |    $0.08 |     4.3 |
|  11 | codex  |        9 |   1 |       50 |  28 |   6 |      109.4 |   59.4 |    27.1% | $0.49 |    $0.08 |     4.3 |
|  12 | codex  |        7 |   1 |       51 |  28 |   7 |      102.3 |   51.3 |    25.3% | $0.47 |    $0.09 |     3.0 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       15 |       22.2 |    7.2 |    12.2% |       – |
| all sources | Chao2     |        12 |       51 |       12.0 |   51.3 |    25.3% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                              | where                                                                     | first | codex | severity |
|-----|---------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------|------:|------:|----------|
| D1  | A visible lite lens can keep sampling stale screen coordinates after its host moves.                                | packages/labkit/src/loupe/lite/useLitePlacement.ts:76                     |     1 |     5 | medium   |
| D2  | A newly attached or replaced lens-report callback misses the currently visible lens.                                | packages/labkit/src/loupe/lite/useLensReport.ts:15                        |     1 |     4 | medium   |
| D3  | The LiteLoupe mode documentation promises a source switch the option cannot make.                                   | packages/labkit/src/loupe/lite/types.ts:62 (LoupeOptions)                 |     2 |     3 | medium   |
| D4  | The Lite lab preset story eagerly imports the full loupe.                                                           | packages/labkit/src/loupe/lite/LiteLoupe.stories.tsx:3 (LabPreset)        |     2 |     3 | low      |
| D5  | The portaled bubble uses host dimensions without converting them to the portal's scale.                             | packages/labkit/src/loupe/lite/LiteLoupe.tsx:171 (LiteLoupe)              |     2 |     4 | medium   |
| D6  | A border or scroll on the lab body offsets the portal.                                                              | packages/labkit/src/loupe/lite/useLitePlacement.ts:42 (placementOf)       |     2 |     3 | low      |
| D7  | Unmounting a hollow loupe can leave its last drawing on a retained tiled surface.                                   | packages/labkit/src/loupe/lite/useLensDamage.ts:59 (useLensDamage)        |     2 |     3 | medium   |
| D8  | The Lite eyedropper ignores the click position and requires a prior hover.                                          | packages/labkit/src/loupe/lite/useLoupe.ts:241 (useLoupe)                 |     2 |     1 | medium   |
| D9  | Replacing the host element behind a stable ref leaves the dispatcher attached to the old host.                      | packages/labkit/src/loupe/lite/LoupeGestures.tsx:48 (LoupeGestures)       |     2 |     3 | medium   |
| D10 | Lab-region color sampling probes the wrong document when the lite loupe is portaled into a popout.                  | packages/labkit/src/loupe/lite/LabLiteLoupe.tsx:31 (LabLiteLoupe)         |     2 |     4 | medium   |
| D11 | Enabling the lens under a stationary pointer reports the previous aim before reporting the current one.             | packages/labkit/src/loupe/lite/useLoupe.ts:212 (useLoupe)                 |     2 |     2 | medium   |
| D12 | Removing the active source can leave the last sampled color reported indefinitely.                                  | packages/labkit/src/loupe/lite/useLoupe.ts:227 (useLoupe)                 |     2 |     2 | medium   |
| D13 | DOM content in the bubble can intercept input and take keyboard focus.                                              | packages/labkit/src/loupe/lite/LoupeBubble.tsx:61 (LoupeBubble)           |     3 |     1 | medium   |
| D14 | A themed host with paint containment clips the lens where it extends past the host.                                 | packages/labkit/src/loupe/lite/useLitePlacement.ts:45 (placementOf)       |     3 |     1 | medium   |
| D15 | The loupe never starts tracking a host assigned to an external ref after mount.                                     | packages/labkit/src/loupe/lite/LiteLoupe.tsx:59 (useLiteHost)             |     3 |     2 | medium   |
| D16 | A followed camera can remain stuck on a view between frames.                                                        | packages/labkit/src/loupe/lite/useFollowed.ts:19 (useFollowed)            |     3 |     1 | low      |
| D17 | The eyedropper treats clipped square corners as magnified content.                                                  | packages/labkit/src/loupe/lite/useLoupe.ts:72 (insideLens)                |     3 |     1 | low      |
| D18 | A stationary lite lens keeps displaying an old region after the underlying content changes.                         | packages/labkit/src/loupe/lite/LiteLoupe.tsx:155 (LiteLoupe)              |     4 |     1 | medium   |
| D19 | Replacing onLens while the lens is visible leaves the previous drawing owner without a signal to clear its drawing. | packages/labkit/src/loupe/lite/useLensReport.ts:17 (useLensReport)        |     4 |     1 | medium   |
| D20 | After a host change, hollow-lens damage can invalidate the new host and leave the previous drawing on the old host. | packages/labkit/src/loupe/lite/useLensDamage.ts:50 (useLensDamage)        |     4 |     1 | medium   |
| D21 | LiteLoupe continues to render the live source when pixel mode is selected.                                          | packages/labkit/src/loupe/lite/LiteLoupe.tsx:127 (LiteLoupe)              |     5 |     1 | medium   |
| D22 | Canvas zoom consumes the wheel event before the lab-wide lite loupe can magnify.                                    | packages/labkit/src/loupe/lite/LabLiteLoupe.tsx:39 (LabLiteLoupe)         |     5 |     1 | medium   |
| D23 | Focusable elements in the aria-hidden magnified DOM copy stay in the tab order, creating duplicate tab stops        | packages/labkit/src/loupe/LoupeBubble.tsx:49                              |     – |     0 | medium   |
| D24 | A themed portal that is itself inside paint containment can still clip the loupe.                                   | packages/labkit/src/loupe/lite/liteSeat.ts:22 (unclippedHostOf)           |     6 |     1 | medium   |
| D25 | The themed fallback walk for an unclipped host stops at a shadow root.                                              | packages/labkit/src/loupe/lite/liteSeat.ts:22 (unclippedHostOf)           |     6 |     1 | low      |
| D26 | A scaled portal changes the magnification of a raw canvas relative to its eyedropper.                               | packages/labkit/src/loupe/lite/LiteLoupe.tsx:163 (LiteLoupe)              |     6 |     1 | medium   |
| D27 | A re-rendered region can show one source and pick from another.                                                     | packages/labkit/src/loupe/lite/LiteLoupe.tsx:131 (LiteLoupe)              |     6 |     1 | medium   |
| D28 | A shown lens can survive removal of its host.                                                                       | packages/labkit/src/loupe/lite/useLitePlacement.ts:101 (useLitePlacement) |     6 |     1 | medium   |
| D29 | Changing the theme leaves a still loupe in its previous theme.                                                      | packages/labkit/src/loupe/lite/useLitePlacement.ts:106 (useLitePlacement) |     6 |     2 | low      |
| D30 | Color subscribers keep the last color when the loupe closes.                                                        | packages/labkit/src/loupe/lite/useLoupe.ts:148 (useResampleWhileShown)    |     6 |     2 | medium   |
| D31 | Frame-driven color changes do not update LoupeState.color.                                                          | packages/labkit/src/loupe/lite/useLoupe.ts:149 (useResampleWhileShown)    |     6 |     1 | medium   |
| D32 | Programmatic picks accept points clipped out of the lens.                                                           | packages/labkit/src/loupe/lite/useLoupe.ts:282 (useLoupe)                 |     6 |     1 | low      |
| D33 | A hollow routed loupe can keep reporting the previous region after a layout change.                                 | packages/labkit/src/loupe/lite/useHostMoves.ts:49 (useRoutedRemeasure)    |     6 |     1 | low      |
| D34 | Scrolling moves an open hover lens away from its stationary pointer.                                                | packages/labkit/src/loupe/lite/useLitePlacement.ts:94 (useLitePlacement)  |     7 |     1 | medium   |
| D35 | A clipped themed body can be selected again by the body fallback, so the lens is still clipped.                     | packages/labkit/src/loupe/lite/liteSeat.ts:34 (liteSeatOf)                |     7 |     2 | low      |
| D36 | Picking from a displaced lens without a point samples the pointer position instead of the lens's aim.               | packages/labkit/src/loupe/lite/useLoupe.ts:282 (useLoupe)                 |     7 |     1 | medium   |
| D37 | Changing the sampling callback leaves the old color under a still lens.                                             | packages/labkit/src/loupe/lite/useLoupe.ts:253 (useLoupe)                 |     7 |     1 | medium   |
| D38 | Replacing a tracked element preserves hover state from the removed element.                                         | packages/labkit/src/loupe/lite/useLoupe.ts:247 (useLoupe)                 |     7 |     1 | medium   |
| D39 | A still pointer can open a lens after the host has scrolled away from under it.                                     | packages/labkit/src/loupe/lite/useFollowHost.ts:37 (useFollowHost)        |     8 |     4 | medium   |
| D40 | Scrolling inside a shadow root is not noticed, leaving the lens at its old host position.                           | packages/labkit/src/loupe/lite/useHostMoves.ts:25 (useHostMoves)          |     8 |     5 | medium   |
| D41 | Square-lens picking uses a different corner radius from the drawn bubble.                                           | packages/labkit/src/loupe/lite/useLoupe.ts:173 (useLensPick)              |     8 |     5 | medium   |
| D42 | A layout shift can leave the lens and its host-relative aim stale.                                                  | packages/labkit/src/loupe/lite/useFollowHost.ts:37 (useFollowHost)        |     8 |     5 | medium   |
| D43 | Moving the lens seat out of a clipped theme drops that theme's density.                                             | packages/labkit/src/loupe/lite/liteSeat.ts:69 (liteSeatOf)                |     8 |     5 | medium   |
| D44 | A reflected portal can display the opposite side of the patch from the one the eyedropper picks.                    | packages/labkit/src/loupe/lite/useLitePlacement.ts:81 (placementOf)       |     8 |     5 | medium   |
| D45 | Clearing a story's pending flag can leave a still lite lens routed to the old content.                              | packages/labkit/src/loupe/lite/useHostMoves.ts:54 (useRoutedRemeasure)    |     8 |     1 | medium   |
| D46 | Hollow-lens damage can miss the previous tiles when the host moves over a fixed surface.                            | packages/labkit/src/loupe/lite/useLensDamage.ts:37 (invalidate)           |     8 |     3 | medium   |
| D47 | A themed canvas can be chosen as the lens's seat and swallow the lens as fallback content.                          | packages/labkit/src/loupe/lite/liteSeat.ts:67 (liteSeatOf)                |     8 |     1 | medium   |
| D48 | A clipped portal host can cut off a lens placed outside it.                                                         | packages/labkit/src/loupe/lite/liteSeat.ts:33 (isClipped)                 |     8 |     2 | medium   |
| D49 | A non-sampling Live region masks readable pixels in the lab eyedropper.                                             | packages/labkit/src/loupe/lite/LabLiteLoupe.tsx:30 (LabLiteLoupe)         |     9 |     1 | medium   |
| D50 | A lite lens that falls back between Live and Pixels can keep drawing the previous region.                           | packages/labkit/src/loupe/lite/liteSource.ts:12 (liteSourcesOf)           |    10 |     1 | medium   |
| D51 | Changing a portal ancestor's clipping can leave the visible lens in the rejected seat.                              | packages/labkit/src/loupe/lite/useLitePlacement.ts:112 (useLitePlacement) |    10 |     2 | medium   |
| D52 | The raw-canvas story tracks blank space next to the canvas                                                          | packages/labkit/src/loupe/lite/LiteLoupe.stories.tsx:43 (RawCanvas)       |    11 |     1 | low      |
| D53 | The lite lab's toolbar eyedropper bypasses the magnified view                                                       | packages/labkit/src/loupe/lite/LabLiteLoupe.tsx:31 (LabLiteLoupe)         |    12 |     1 | medium   |
