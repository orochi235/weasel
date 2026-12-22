# ui.components.tooltip-zoom: saturation

Repeated blind reviews of the area `ui.components.tooltip-zoom` (17 files, 929 lines) at the frozen commit
`1428c328eb`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.26, or 40 occasions have run.
Stopped: D1 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.23. `skulkr scour report ui.components.tooltip-zoom` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        6 |   6 |        6 |   6 |   0 |          – |      – |        – | $0.11 |    $0.02 |     0.9 |
|   2 | codex  |        4 |   2 |        8 |   6 |   2 |       12.5 |    4.5 |    36.0% | $0.37 |    $0.06 |     1.7 |
|   3 | codex  |        4 |   1 |        9 |   6 |   1 |       14.0 |    5.0 |    36.7% | $0.29 |    $0.09 |     1.3 |
|   4 | codex  |        7 |   2 |       11 |   5 |   4 |       13.3 |    2.3 |    15.5% | $0.41 |    $0.11 |     2.0 |
|   5 | codex  |        7 |   2 |       13 |   6 |   3 |       17.8 |    4.8 |    17.1% | $0.49 |    $0.13 |     2.9 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       13 |       17.8 |    4.8 |    17.1% |       – |
| all sources | Chao2     |         5 |       13 |        5.0 |    4.8 |    17.1% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                              | where                                                                                 | first | codex | severity |
|-----|-------------------------------------------------------------------------------------|---------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Two open tooltips can leave Escape with a broken stopPropagation method             | packages/ui/src/components/Tooltip/escapePassesThrough.ts:40 (useEscapePassesThrough) |     1 |     5 | medium   |
| D2  | A held button still runs touch-cancel and pointer-cancel handlers                   | packages/ui/src/components/Tooltip/buttonTooltip.tsx:40 (stillReachable)              |     1 |     1 | low      |
| D3  | Escape on the trigger can leak when its description IDs are separated by whitespace | packages/ui/src/components/Tooltip/escapePassesThrough.ts:9 (focusOnTrigger)          |     1 |     1 | low      |
| D4  | The zoom field rounds a fractional lower bound into a different percentage grid     | packages/ui/src/components/ZoomControl/ZoomControl.tsx:86 (ZoomControl)               |     1 |     2 | medium   |
| D5  | A tint with whitespace inside var() can invalidate its own accent                   | packages/ui/src/components/accentFamily.ts:28 (readsAccent)                           |     1 |     3 | medium   |
| D6  | Saturated red can receive black ink below the stated contrast target                | packages/ui/src/components/inkOn.module.css:6 (.inkOn)                                |     1 |     5 | medium   |
| D7  | Closed Select can lose the arrow direction before React handles a real key press    | packages/ui/src/components/heldItem.ts:109 (useHeldPick)                              |     2 |     3 | medium   |
| D8  | A button disabled with a reason still runs its drop handlers                        | packages/ui/src/components/Tooltip/buttonTooltip.tsx:40 (DROPPED_PRESSES)             |     2 |     2 | medium   |
| D9  | Cancelling a typed zoom edit never calls onZoomCancel                               | packages/ui/src/components/ZoomControl/ZoomControl.tsx:79 (ZoomControl)               |     3 |     2 | medium   |
| D10 | Escape can leave its event's stopPropagation permanently replaced                   | packages/ui/src/components/Tooltip/escapePassesThrough.ts:49 (useEscapePassesThrough) |     4 |     1 | low      |
| D11 | Closed Select can step onto an option in disabledKeys                               | packages/ui/src/components/heldItem.ts:81 (pastHeld)                                  |     4 |     1 | medium   |
| D12 | Held buttons discard the caller's accessible description                            | packages/ui/src/components/Tooltip/buttonTooltip.tsx:53 (stillReachable)              |     5 |     1 | medium   |
| D13 | Canceling a zoom drag can replace the zoom that existed before the edit             | packages/ui/src/components/ZoomControl/ZoomControl.tsx:71 (ZoomControl)               |     5 |     1 | medium   |
