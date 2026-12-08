# ui.components.actions: saturation

Repeated blind reviews of the area `ui.components.actions` (19 files, 1242 lines) at the frozen commit
`ed4dd0ac16`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.48, or 40 occasions have run.
Stopped: D1 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.11. `skulkr scour report ui.components.actions` rewrites this file from the ledger.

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
|   5 | codex  |       13 |   3 |       21 |   9 |   5 |       27.5 |    6.5 |    16.4% | $0.34 |    $0.05 |     2.6 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       21 |       27.5 |    6.5 |    16.4% |       – |
| all sources | Chao2     |         5 |       21 |        5.0 |    6.5 |    16.4% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                               | where                                                                                 | first | codex | severity |
|-----|----------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | The action preview closes when the pointer leaves or the button loses focus, even if the other state remains active. | packages/ui/src/components/ActionButton/ActionButton.tsx:114–117                      |     1 |     5 | medium   |
| D2  | Custom disabled reasons can leave action state stale after a dep update.                                             | packages/ui/src/components/ActionBar/useActionStates.ts:38 (useActionStates)          |     2 |     4 | low      |
| D3  | ActionButton drops React callback-ref cleanup.                                                                       | packages/ui/src/components/ActionButton/ActionButton.tsx:94 (ActionButton)            |     2 |     2 | medium   |
| D4  | An unavailable action still appears to accept edits.                                                                 | packages/ui/src/components/ActionEdit/useActionEdit.ts:37 (useActionEdit)             |     2 |     2 | medium   |
| D5  | A fresh non-plain settings value makes the external-store snapshot unstable.                                         | packages/ui/src/components/ActionSettings/useActionSettings.ts:34 (useActionSettings) |     2 |     3 | medium   |
| D6  | Editing a nested setting drops sibling parameters supplied by the variant.                                           | packages/ui/src/components/ActionSettings/useActionSettings.ts:47 (useActionSettings) |     2 |     2 | medium   |
| D7  | Long unbroken callout titles overflow the header.                                                                    | packages/ui/src/components/Callout/Callout.module.css:261 (.title)                    |     2 |     1 | low      |
| D8  | Action state omits the world point that the trigger passes to enabled.                                               | packages/ui/src/components/ActionBar/useActionStates.ts:33 (useActionStates)          |     2 |     3 | medium   |
| D9  | ActionBar documentation misstates its keyboard behavior.                                                             | packages/ui/src/components/ActionBar/ActionBar.tsx:59 (ActionBar)                     |     2 |     3 | low      |
| D10 | Hiding a row button's label removes its full-width row styling.                                                      | packages/ui/src/components/ActionButton/ActionButton.tsx:87 (ActionButton)            |     3 |     1 | low      |
| D11 | Switching actions can leave the previous action's draft visible.                                                     | packages/ui/src/components/ActionEdit/useActionEdit.ts:33 (useActionEdit)             |     3 |     3 | medium   |
| D12 | A borderless Callout still draws a stroked arrow edge.                                                               | packages/ui/src/components/Callout/Callout.module.css:232 (.arrow svg)                |     3 |     3 | low      |
| D13 | Editing the Grades story args resets which Callout is open.                                                          | packages/ui/src/components/Callout/Callout.stories.tsx:34 (Grades)                    |     3 |     1 | low      |
| D14 | The settings form exceeds its positioning boundary in a narrow host.                                                 | packages/ui/src/components/ActionSettings/ActionSettings.module.css:7 (.body)         |     3 |     1 | low      |
| D15 | Hovering a pressed action replaces its accent background with the border color.                                      | packages/ui/src/components/ActionButton/ActionButton.module.css:34                    |     4 |     2 | medium   |
| D16 | Palette action buttons ignore their hover grade.                                                                     | packages/ui/src/components/ActionButton/ActionButton.module.css:52                    |     4 |     1 | low      |
| D17 | Changes made in the settings form do not affect an ongoing action.                                                   | packages/ui/src/components/ActionSettings/useActionSettings.ts:47 (useActionSettings) |     4 |     1 | medium   |
| D18 | The grade still controls the callout border and title when an explicit tint is set.                                  | packages/ui/src/components/Callout/Callout.module.css:186                             |     4 |     2 | medium   |
| D19 | Provider-only toolbars can evaluate an action's enabled predicate incorrectly.                                       | packages/ui/src/components/ActionBar/useActionStates.ts:30 (useActionStates)          |     5 |     1 | medium   |
| D20 | Tall settings forms can leave fields beyond the scrollable viewport.                                                 | packages/ui/src/components/ActionSettings/ActionSettings.module.css:6 (body)          |     5 |     1 | medium   |
| D21 | Shared toolbar settings can display values from a different scope than the one they edit.                            | packages/ui/src/components/ActionSettings/useActionSettings.ts:25 (useActionSettings) |     5 |     1 | medium   |
