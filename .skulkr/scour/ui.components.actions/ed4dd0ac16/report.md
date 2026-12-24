# ui.components.actions: saturation

Repeated blind reviews of the area `ui.components.actions` (20 files, 1242 lines) at the frozen commit
`ed4dd0ac16`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.24. `skulkr scour report ui.components.actions` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.01 |    $0.01 |     0.1 |
|   2 | codex  |        9 |   8 |        9 |   8 |   1 |       16.0 |    7.0 |    64.0% | $0.29 |    $0.03 |     2.0 |
|   3 | codex  |       10 |   5 |       14 |   9 |   4 |       20.8 |    6.8 |    31.2% | $0.26 |    $0.04 |     1.8 |
|   4 | codex  |       10 |   4 |       18 |   9 |   7 |       22.3 |    4.3 |    19.8% | $0.24 |    $0.04 |     1.7 |
|   5 | codex  |       13 |   3 |       20 |   8 |   5 |       25.1 |    5.1 |    14.5% | $0.34 |    $0.06 |     2.6 |
|   6 | codex  |        6 |   5 |       25 |  13 |   5 |       39.1 |   14.1 |    24.0% | $0.37 |    $0.06 |     1.7 |
|   7 | codex  |        8 |   5 |       30 |  15 |   8 |       42.1 |   12.1 |    23.2% | $0.42 |    $0.06 |     1.9 |
|   8 | codex  |        6 |   3 |       33 |  17 |   7 |       51.1 |   18.1 |    24.9% | $0.36 |    $0.07 |     1.4 |
|   9 | codex  |        5 |   0 |       33 |  14 |   9 |       42.7 |    9.7 |    18.3% | $0.37 |    $0.08 |     1.6 |
|  10 | codex  |        5 |   1 |       34 |  15 |   8 |       46.7 |   12.7 |    18.9% | $0.33 |    $0.09 |     1.6 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       14 |       20.5 |    6.5 |    19.9% |       – |
| all sources | Chao2     |        10 |       34 |       10.0 |   12.7 |    18.9% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                               | where                                                                                   | first | codex | severity |
|-----|----------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | The action preview closes when the pointer leaves or the button loses focus, even if the other state remains active. | packages/ui/src/components/ActionButton/ActionButton.tsx:114–117                        |     1 |     5 | medium   |
| D2  | Custom disabled reasons can leave action state stale after a dep update.                                             | packages/ui/src/components/ActionBar/useActionStates.ts:38 (useActionStates)            |     2 |     4 | low      |
| D3  | ActionButton drops React callback-ref cleanup.                                                                       | packages/ui/src/components/ActionButton/ActionButton.tsx:94 (ActionButton)              |     2 |     2 | medium   |
| D4  | An unavailable action still appears to accept edits.                                                                 | packages/ui/src/components/ActionEdit/useActionEdit.ts:37 (useActionEdit)               |     2 |     2 | medium   |
| D5  | A fresh non-plain settings value makes the external-store snapshot unstable.                                         | packages/ui/src/components/ActionSettings/useActionSettings.ts:34 (useActionSettings)   |     2 |     3 | medium   |
| D6  | Editing a nested setting drops sibling parameters supplied by the variant.                                           | packages/ui/src/components/ActionSettings/useActionSettings.ts:47 (useActionSettings)   |     2 |     2 | medium   |
| D7  | Long unbroken callout titles overflow the header.                                                                    | packages/ui/src/components/Callout/Callout.module.css:261 (.title)                      |     2 |     1 | low      |
| D8  | Action state omits the world point that the trigger passes to enabled.                                               | packages/ui/src/components/ActionBar/useActionStates.ts:33 (useActionStates)            |     2 |     3 | medium   |
| D9  | ActionBar documentation misstates its keyboard behavior.                                                             | packages/ui/src/components/ActionBar/ActionBar.tsx:59 (ActionBar)                       |     2 |     3 | low      |
| D10 | Hiding a row button's label removes its full-width row styling.                                                      | packages/ui/src/components/ActionButton/ActionButton.tsx:87 (ActionButton)              |     3 |     1 | low      |
| D11 | Switching actions can leave the previous action's draft visible.                                                     | packages/ui/src/components/ActionEdit/useActionEdit.ts:33 (useActionEdit)               |     3 |     3 | medium   |
| D12 | A borderless Callout still draws a stroked arrow edge.                                                               | packages/ui/src/components/Callout/Callout.module.css:232 (.arrow svg)                  |     3 |     3 | low      |
| D13 | Editing the Grades story args resets which Callout is open.                                                          | packages/ui/src/components/Callout/Callout.stories.tsx:34 (Grades)                      |     3 |     1 | low      |
| D14 | The settings form exceeds its positioning boundary in a narrow host.                                                 | packages/ui/src/components/ActionSettings/ActionSettings.module.css:7 (.body)           |     3 |     1 | low      |
| D15 | Hovering a pressed action replaces its accent background with the border color.                                      | packages/ui/src/components/ActionButton/ActionButton.module.css:34                      |     4 |     2 | medium   |
| D16 | Palette action buttons ignore their hover grade.                                                                     | packages/ui/src/components/ActionButton/ActionButton.module.css:52                      |     4 |     1 | low      |
| D17 | Changes made in the settings form do not affect an ongoing action.                                                   | packages/ui/src/components/ActionSettings/useActionSettings.ts:47 (useActionSettings)   |     4 |     1 | medium   |
| D18 | The grade still controls the callout border and title when an explicit tint is set.                                  | packages/ui/src/components/Callout/Callout.module.css:186                               |     4 |     2 | medium   |
| D19 | Provider-only toolbars can evaluate an action's enabled predicate incorrectly.                                       | packages/ui/src/components/ActionBar/useActionStates.ts:30 (useActionStates)            |     5 |     1 | medium   |
| D20 | Tall settings forms can leave fields beyond the scrollable viewport.                                                 | packages/ui/src/components/ActionSettings/ActionSettings.module.css:6 (body)            |     5 |     1 | medium   |
| D21 | Shared toolbar settings can display values from a different scope than the one they edit.                            | packages/ui/src/components/ActionSettings/useActionSettings.ts:25 (useActionSettings)   |     5 |     2 | medium   |
| D22 | Enabling an action while it is already hovered leaves its preview absent.                                            | packages/ui/src/components/ActionButton/usePreviewWhileNear.ts:30 (usePreviewWhileNear) |     6 |     4 | medium   |
| D23 | A long action label can overflow its settings row.                                                                   | packages/ui/src/components/ActionButton/ActionButton.module.css:70 (.row)               |     6 |     1 | low      |
| D24 | Button state ignores the invocation point provided by an action tuning when evaluating enabled.                      | packages/ui/src/components/ActionBar/itemEnabled.ts:24 (itemEnabledFor)                 |     6 |     5 | medium   |
| D25 | A plain toolbar button accepts an ongoing action but cannot run it.                                                  | packages/ui/src/components/ActionBar/ActionBar.tsx:67 (ActionBar)                       |     6 |     1 | medium   |
| D26 | Localized callout footer buttons can extend past the callout.                                                        | packages/ui/src/components/Callout/Callout.module.css:300 (.footer)                     |     6 |     2 | low      |
| D27 | A live preview can survive a change to what the button does.                                                         | packages/ui/src/components/ActionButton/usePreviewWhileNear.ts:29 (usePreviewWhileNear) |     7 |     4 | medium   |
| D28 | Replacing the registry commits an in-progress control edit.                                                          | packages/ui/src/components/ActionEdit/useActionEdit.ts:37 (useActionEdit)               |     7 |     1 | medium   |
| D29 | Releasing a slider after Escape can reapply the canceled action.                                                     | packages/ui/src/components/ActionEdit/useActionEdit.ts:37 (useActionEdit)               |     7 |     2 | medium   |
| D30 | Settings can miss dependency updates that land between render and commit.                                            | packages/ui/src/components/ActionSettings/useActionSettings.ts:42 (useActionSettings)   |     7 |     1 | low      |
| D31 | Settings triggers lose the action button's full-width row layout.                                                    | packages/ui/src/components/ActionSettings/ActionSettings.module.css:1 (.trigger)        |     7 |     1 | low      |
| D32 | Touch contact starts a hover preview on the way to a tap.                                                            | packages/ui/src/components/ActionButton/ActionButton.tsx:115 (ActionButton)             |     8 |     1 | low      |
| D33 | Holding down a pressed action replaces its accent background while keeping its accent foreground.                    | packages/ui/src/components/ActionButton/ActionButton.module.css:41 (.action:active)     |     8 |     3 | low      |
| D34 | Links in the callout body force horizontal scrolling.                                                                | packages/ui/src/components/Callout/Callout.module.css:293 (.body)                       |     8 |     2 | low      |
| D35 | A drag whose preview was refused can still run the action on release.                                                | packages/ui/src/components/ActionEdit/useActionEdit.ts:43 (useActionEdit)               |    10 |     1 | medium   |
