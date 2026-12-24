# ui.components.Disabled: saturation

Repeated blind reviews of the area `ui.components.Disabled` (10 files, 723 lines) at the frozen commit
`6190c203fe`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.29, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.24. `skulkr scour report ui.components.Disabled` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        6 |   6 |        6 |   6 |   0 |          – |      – |        – | $0.35 |    $0.06 |     1.8 |
|   2 | codex  |        5 |   4 |       10 |   9 |   1 |       19.0 |    9.0 |    66.9% | $0.38 |    $0.07 |     2.0 |
|   3 | codex  |        5 |   2 |       12 |   9 |   2 |       25.5 |   13.5 |    46.0% | $0.40 |    $0.09 |     2.0 |
|   4 | codex  |        4 |   1 |       13 |   9 |   1 |       26.5 |   13.5 |    41.9% | $0.27 |    $0.11 |     1.0 |
|   5 | codex  |        5 |   1 |       14 |   8 |   3 |       22.5 |    8.5 |    26.9% | $0.29 |    $0.12 |     1.4 |
|   6 | codex  |        4 |   1 |       15 |   9 |   2 |       31.9 |   16.9 |    28.5% | $0.35 |    $0.14 |     1.6 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| all sources | Chao2     |        14 |       19 |        6.0 |   33.4 |    31.6% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                               | where                                                                                 | first | codex | severity |
|-----|--------------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | A held control's reason tooltip closes on pointer-out while focus is still inside it, and on blur while the pointer is still over it | packages/ui/src/components/Disabled/HoldReason.tsx:65 (follow, `leave`)               |     – |     0 | medium   |
| D2  | Changing the hold reason while the control is focused hides the tooltip                                                              | packages/ui/src/components/Disabled/HoldReason.tsx:33 (useHoldReason)                 |     – |     0 | medium   |
| D3  | A control that already has focus when it becomes held never shows its hold-reason tooltip                                            | packages/ui/src/components/Disabled/HoldReason.tsx:36 (useHoldReason)                 |     – |     0 | medium   |
| D4  | The shared hold tests never check that an enabled control's edit path works, so a broken one passes                                  | packages/ui/src/components/Disabled/testing/holdCases.fixtures.tsx:57 (describeHold)  |     – |     0 | low      |
| D5  | Pressing the read-only story's action button has no observable effect.                                                               | packages/ui/src/components/Disabled/Disabled.stories.tsx:25 (Controls)                |     – |     0 | low      |
| D6  | React Aria fields announce a reason-held disabled control as read-only                                                               | packages/ui/src/components/Disabled/racHold.ts:22 (racHold)                           |     1 |     3 | medium   |
| D7  | A nested reason marker forgets reasons still told by ancestors                                                                       | packages/ui/src/components/Disabled/Disabled.tsx:115 (ReasonTold)                     |     1 |     1 | low      |
| D8  | Removing the focused child can leave the hold tooltip open                                                                           | packages/ui/src/components/Disabled/HoldReason.tsx:32 (useHoldReason)                 |     1 |     2 | medium   |
| D9  | Held test paths can mask a write or leave later paths untested                                                                       | packages/ui/src/components/Disabled/testing/holdCases.fixtures.tsx:43 (expectRefused) |     1 |     4 | low      |
| D10 | The shared hold suite can pass with missing description targets                                                                      | packages/ui/src/components/Disabled/testing/holdCases.fixtures.tsx:105 (describeHold) |     1 |     1 | low      |
| D11 | Removing an optional callback retains its closure for the lifetime of the control                                                    | packages/ui/src/components/Disabled/heldCallbacks.ts:76 (createCallbackGate)          |     1 |     1 | low      |
| D12 | Markdown punctuation in a hold reason is interpreted as formatting in the tooltip, changing the reason's meaning                     | packages/ui/src/components/Disabled/HoldReason.tsx:48 (useHoldReason)                 |     2 |     1 | low      |
| D13 | Suppressing duplicate tooltips also drops the hold reason from nested focus targets                                                  | packages/ui/src/components/Disabled/controlHold.tsx:98 (useControlHold)               |     2 |     5 | medium   |
| D14 | A control focused inside a shadow root does not show its hold-reason tooltip when it becomes held                                    | packages/ui/src/components/Disabled/HoldReason.tsx:69 (follow)                        |     2 |     2 | medium   |
| D15 | The shared hold fixture passes a multi-target control even when some of its focus targets are no longer reachable while held         | packages/ui/src/components/Disabled/testing/holdCases.fixtures.tsx:90 (describeHold)  |     2 |     4 | low      |
| D16 | A held BarPopover can bind its reason tooltip to a hidden portal anchor                                                              | packages/ui/src/components/Disabled/HoldReason.tsx:31 (useHoldReason)                 |     3 |     1 | medium   |
| D17 | A hold reason tooltip stays open when the focused user presses Escape                                                                | packages/ui/src/components/Disabled/HoldReason.tsx:94 (follow)                        |     3 |     1 | medium   |
| D18 | A touch contact starts the hold tooltip's hover timer                                                                                | packages/ui/src/components/Disabled/HoldReason.tsx:74 (follow)                        |     4 |     1 | low      |
| D19 | A hold reason tooltip opened by hover intercepts Escape pressed on an unrelated control                                              | packages/ui/src/components/Disabled/HoldReason.tsx:47 (useHoldReason)                 |     5 |     1 | medium   |
| D20 | A hold applied synchronously from a final preview callback can strand that preview                                                   | packages/ui/src/components/Disabled/heldCallbacks.ts:63 (createCallbackGate)          |     6 |     1 | medium   |
