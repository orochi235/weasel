# ui.components.InlineRange: saturation

Repeated blind reviews of the area `ui.components.InlineRange` (10 files, 693 lines) at the frozen commit
`7fb9c6e320`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D26 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.16. `skulkr scour report ui.components.InlineRange` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        4 |   4 |        4 |   4 |   0 |          – |      – |        – | $0.27 |    $0.07 |     1.0 |
|   2 | codex  |        9 |   5 |        9 |   5 |   4 |       10.6 |    1.6 |    14.8% | $0.35 |    $0.07 |     2.2 |
|   3 | codex  |        8 |   2 |       11 |   4 |   4 |       12.3 |    1.3 |     9.5% | $0.36 |    $0.09 |     1.9 |
|   4 | codex  |        7 |   2 |       13 |   4 |   5 |       14.2 |    1.2 |     7.8% | $0.29 |    $0.10 |     1.3 |
|   5 | codex  |        5 |   2 |       15 |   6 |   4 |       18.6 |    3.6 |    13.6% | $0.29 |    $0.10 |     1.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |        16 |       40 |       50.2 |   10.2 |    13.6% |       – |
| all sources | Chao2     |        16 |       40 |        5.0 |   10.2 |    13.6% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                     | where                                                                                  | first | codex | severity |
|-----|------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Releasing a native range thumb at its starting value ends the preview without a commit or cancel callback. | packages/ui/src/components/InlineRange/useRangeEdit.ts:46                              |     – |     0 | medium   |
| D2  | A canceled drag can commit when the native change arrives after pointerup.                                 | packages/ui/src/components/InlineRange/useRangeEdit.ts:78 (onRelease)                  |     – |     0 | medium   |
| D3  | A second pointer can end a range drag started by another pointer.                                          | packages/ui/src/components/InlineRange/useRangeEdit.ts:92 (onPress)                    |     – |     0 | medium   |
| D4  | Lost pointer capture leaves a range edit open.                                                             | packages/ui/src/components/InlineRange/useRangeEdit.ts:108 (useRangeEdit)              |     – |     0 | low      |
| D5  | A right-to-left range paints its fill and marks at left-to-right positions.                                | packages/ui/src/components/InlineRange/InlineRange.tsx:27 (marksStyle)                 |     – |     0 | medium   |
| D6  | An invalid native step string can snap the painted fill to a different grid than the native range.         | packages/ui/src/components/InlineRange/InlineRange.tsx:44 (thumbValue)                 |     – |     0 | low      |
| D7  | Blurring a range during a drag can split one drag into two commits.                                        | packages/ui/src/components/InlineRange/useRangeEdit.ts:104 (onBlur)                    |     – |     0 | medium   |
| D8  | Range drag listeners attach to the wrong document for an iframe portal.                                    | packages/ui/src/components/InlineRange/useRangeEdit.ts:92 (onPress)                    |     – |     0 | medium   |
| D9  | A range can commit a drag that returns to its displayed starting value.                                    | packages/ui/src/components/InlineRange/InlineRange.tsx:90 (InlineRange)                |     – |     0 | medium   |
| D10 | Changing a forwarded ref cancels an active drag while the range stays mounted.                             | packages/ui/src/components/InlineRange/InlineRange.tsx:91 (InlineRange)                |     – |     0 | medium   |
| D11 | Passing defaultValue to InlineRange produces a React warning.                                              | packages/ui/src/components/InlineRange/InlineRange.tsx:12 (InlineRangeProps)           |     – |     0 | low      |
| D12 | The painted fill snaps to a step grid when the native range treats uppercase ANY as allowing any step.     | packages/ui/src/components/InlineRange/InlineRange.tsx:46 (thumbValue)                 |     – |     0 | low      |
| D13 | A held range still calls native pointer and keyboard handlers.                                             | packages/ui/src/components/InlineRange/InlineRange.tsx:94 (InlineRange)                |     – |     0 | low      |
| D14 | A release missed after window blur leaves the range session open, so keyboard steps are suppressed.        | packages/ui/src/components/InlineRange/useRangeEdit.ts:110 (createRangeSession)        |     – |     0 | medium   |
| D15 | A secondary-button press claims a native range drag.                                                       | packages/ui/src/components/InlineRange/useRangeEdit.ts:103 (createRangeSession)        |     – |     0 | medium   |
| D16 | A read-only range still claims the pointer and takes Escape.                                               | packages/ui/src/components/InlineRange/useRangeEdit.ts:103 (createRangeSession)        |     – |     0 | medium   |
| D17 | The range's fill and marks run backward when right-to-left direction comes from CSS.                       | packages/ui/src/components/InlineRange/InlineRange.module.css:87 (RTL range rule)      |     – |     0 | medium   |
| D18 | A held range still calls the caller's capture-phase input handlers.                                        | packages/ui/src/components/InlineRange/InlineRange.tsx:51 (REFUSED)                    |     – |     0 | medium   |
| D19 | A drag that began while the range was held can start editing after the hold lifts.                         | packages/ui/src/components/InlineRange/useRangeEdit.ts:75 (createRangeSession.onInput) |     – |     0 | low      |
| D20 | Clicking an unset range at its displayed value leaves it unset.                                            | packages/ui/src/components/InlineRange/useRangeEdit.ts:103 (onPress)                   |     – |     0 | medium   |
| D21 | Implicit pointer capture loss can cancel a valid range release.                                            | packages/ui/src/components/InlineRange/useRangeEdit.ts:121 (onLost)                    |     – |     0 | medium   |
| D22 | An idle range consumes Escape during a pointer press even though no edit is in progress to cancel.         | packages/ui/src/components/InlineRange/useRangeEdit.ts:108 (createRangeSession)        |     – |     0 | medium   |
| D23 | An unfilled range paints its stop marks behind the track.                                                  | packages/ui/src/components/InlineRange/InlineRange.module.css:94 (.range.marks)        |     – |     0 | medium   |
| D24 | Canceling a range drag still reports later native input to the caller.                                     | packages/ui/src/components/InlineRange/useRangeEdit.ts:77 (createRangeSession.onInput) |     – |     0 | medium   |
| D25 | InlineRange loses its painted track and marks in forced colors.                                            | packages/ui/src/components/InlineRange/InlineRange.module.css:91 (range paint rules)   |     – |     0 | medium   |
| D26 | Releasing a different key commits an unset range.                                                          | packages/ui/src/components/InlineRange/rangeSession.ts:184 (createInPlace)             |     1 |     5 | low      |
| D27 | An unset range keeps a pending key step after focus leaves.                                                | packages/ui/src/components/InlineRange/rangeSession.ts:132 (onBlur)                    |     1 |     2 | low      |
| D28 | A no-motion key step is lost on the first key after window blur.                                           | packages/ui/src/components/InlineRange/rangeSession.ts:127 (onKey)                     |     1 |     5 | low      |
| D29 | A native-only drag can resume after the range was held.                                                    | packages/ui/src/components/InlineRange/rangeSession.ts:152 (hold)                      |     1 |     3 | medium   |
| D30 | Canceling a drag can reinstall document listeners after unmount.                                           | packages/ui/src/components/InlineRange/rangeSession.ts:102 (track)                     |     2 |     2 | medium   |
| D31 | A temporarily held press stops blocking property-row steps before the press is released.                   | packages/ui/src/components/InlineRange/rangeSession.ts:108 (track)                     |     2 |     1 | medium   |
| D32 | A prevented native press can still commit an unset value on click.                                         | packages/ui/src/components/InlineRange/rangeSession.ts:90 (letGo)                      |     2 |     2 | medium   |
| D33 | A CSS-only direction change can put the fill and marks opposite the thumb.                                 | packages/ui/src/components/InlineRange/rangeDirection.ts:14 (useRangeDirection)        |     2 |     2 | low      |
| D34 | A vertical native range still paints horizontal fill and mark positions.                                   | packages/ui/src/components/InlineRange/InlineRange.tsx:36 (marksStyle)                 |     2 |     3 | low      |
| D35 | A drag that started without edit callbacks can acquire them mid-press and lose its commit.                 | packages/ui/src/components/InlineRange/rangeSession.ts:67 (onInput)                    |     3 |     3 | medium   |
| D36 | Implicit touch capture can cancel the range edit when the range is inside a closed shadow root.            | packages/ui/src/components/InlineRange/rangeSession.ts:120 (onTaken)                   |     3 |     1 | low      |
| D37 | A click on an unset range can be confirmed by a later unrelated activation.                                | packages/ui/src/components/InlineRange/rangeSession.ts:91 (createRangeSession)         |     4 |     1 | low      |
| D38 | A held slider leaves touch-driven native value changes enabled.                                            | packages/ui/src/components/InlineRange/InlineRange.tsx:56 (HELD)                       |     4 |     1 | medium   |
| D39 | A lost touch release can suppress a subsequent drag.                                                       | packages/ui/src/components/InlineRange/rangeSession.ts:114 (onPress)                   |     5 |     1 | medium   |
| D40 | A held range suppresses pointer focus along with value changes.                                            | packages/ui/src/components/InlineRange/InlineRange.tsx:62 (HELD.onMouseDown)           |     5 |     1 | low      |
