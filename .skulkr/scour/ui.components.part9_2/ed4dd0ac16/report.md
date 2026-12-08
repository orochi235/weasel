# ui.components.part9_2: saturation

Repeated blind reviews of the area `ui.components.part9_2` (25 files, 1199 lines) at the frozen commit
`ed4dd0ac16`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.48, or 40 occasions have run.
Stopped: the next occasion's chance of a new finding is under 20% (11.8%). The next defect should cost about $0.11. `skulkr scour report ui.components.part9_2` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.01 |    $0.01 |     0.1 |
|   2 | codex  |       14 |  14 |       15 |  15 |   0 |       67.5 |   52.5 |    87.5% | $0.28 |    $0.02 |     2.6 |
|   3 | codex  |       16 |   7 |       22 |  13 |   9 |       28.3 |    6.3 |    24.8% | $0.24 |    $0.02 |     2.0 |
|   4 | codex  |       15 |   4 |       26 |  14 |   4 |       44.4 |   18.4 |    25.6% | $0.30 |    $0.03 |     2.6 |
|   5 | codex  |       20 |   4 |       30 |  11 |   9 |       35.4 |    5.4 |    11.8% | $0.39 |    $0.04 |     2.7 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       30 |       35.4 |    5.4 |    11.8% |       – |
| all sources | Chao2     |         5 |       30 |        5.0 |    5.4 |    11.8% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                     | where                                                                                        | first | codex | severity |
|-----|------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | A focused token chip can consume Meta- or Control-modified horizontal arrow shortcuts and move chip focus. | packages/ui/src/components/TokenField/tokenFocus.ts:17                                       |     1 |     2 | low      |
| D2  | Invalid toast TTL warnings retain every distinct value for the life of the module.                         | packages/ui/src/components/Toast/queue.ts:83 (defaultTtl)                                    |     2 |     4 | low      |
| D3  | Unmounting an older refusal region can change which mounted region receives refusals.                      | packages/ui/src/components/Toast/refusals.ts:24 (holdRefusals)                               |     2 |     4 | low      |
| D4  | Numeric and string chip values can share a React key.                                                      | packages/ui/src/components/ToggleChips/ToggleChips.tsx:55 (ToggleChips)                      |     2 |     4 | low      |
| D5  | Keyboard navigation and pointer reordering stop working at the TokenField minimum.                         | packages/ui/src/components/TokenField/TokenChip.tsx:44 (TokenChip)                           |     2 |     4 | medium   |
| D6  | Focus requests miss tokens rendered as native buttons.                                                     | packages/ui/src/components/TokenField/tokenFocus.ts:9 (labelOf)                              |     2 |     4 | medium   |
| D7  | A TokenField editor stays writable after the field becomes read-only.                                      | packages/ui/src/components/TokenField/TokenField.tsx:114 (TokenField)                        |     2 |     4 | medium   |
| D8  | A removed token's editor can reopen on a later addition.                                                   | packages/ui/src/components/TokenField/TokenField.tsx:114 (TokenField)                        |     2 |     3 | medium   |
| D9  | Removing an earlier token can make the editor overwrite a neighboring token.                               | packages/ui/src/components/TokenField/TokenField.tsx:114 (TokenField)                        |     2 |     2 | medium   |
| D10 | The add input treats IME preedit commas as committed delimiters.                                           | packages/ui/src/components/TokenField/tokenDraft.ts:38 (useTokenDraft)                       |     2 |     2 | medium   |
| D11 | The TokenField input overflows a field narrower than seven rem.                                            | packages/ui/src/components/TokenField/TokenField.module.css:59 (.input)                      |     2 |     2 | low      |
| D12 | A ToolGroup grid can resolve to a flex column.                                                             | packages/ui/src/components/ToolGroup/ToolGroup.module.css:2 (.group)                         |     2 |     4 | medium   |
| D13 | Explicitly clearing the tools source falls back to unrelated scoped tools.                                 | packages/ui/src/components/ToolOptionsBar/ActiveToolOptionsBar.tsx:25 (ActiveToolOptionsBar) |     2 |     2 | medium   |
| D14 | Disabled sweep chip sets still block touch scrolling.                                                      | packages/ui/src/components/ToggleChips/ToggleChips.tsx:51 (ToggleChips)                      |     2 |     2 | medium   |
| D15 | An Alt-sweep can turn off a chip that became disabled during the drag.                                     | packages/ui/src/components/ToggleChips/ToggleChips.tsx:81 (ToggleChips)                      |     2 |     1 | medium   |
| D16 | View-transition update failures leave an unhandled promise rejection.                                      | packages/ui/src/components/Toast/queue.ts:62 (viewTransitionWrapUpdate)                      |     3 |     2 | low      |
| D17 | The default token editor displays an empty draft while keeping the old token.                              | packages/ui/src/components/TokenField/TokenEditor.tsx:52 (TokenText)                         |     3 |     1 | medium   |
| D18 | The documented token placeholder behavior disagrees with the rendered field.                               | packages/ui/src/components/TokenField/TokenField.tsx:35 (TokenFieldProps)                    |     3 |     2 | low      |
| D19 | A read-only TokenField makes its values inaccessible by keyboard.                                          | packages/ui/src/components/TokenField/TokenField.tsx:150 (TokenField)                        |     3 |     1 | medium   |
| D20 | A reorder already in progress can commit after the field is disabled.                                      | packages/ui/src/components/TokenField/TokenField.tsx:83 (TokenField)                         |     3 |     3 | medium   |
| D21 | Locked tokens advertise an edit button that does nothing.                                                  | packages/ui/src/components/TokenField/TokenField.tsx:135 (TokenField)                        |     3 |     1 | low      |
| D22 | The text editor can overwrite a newer controlled token value with stale text.                              | packages/ui/src/components/TokenField/TokenEditor.tsx:44 (TokenText)                         |     3 |     3 | medium   |
| D23 | Replacing the controlled list mid-drag can cause the reorder to move a different token.                    | packages/ui/src/components/TokenField/tokenDrag.ts:20 (useTokenDrag)                         |     4 |     2 | medium   |
| D24 | The mixed-chip story restores stale mixed state after two toggles.                                         | packages/ui/src/components/ToggleChips/ToggleChips.stories.tsx:45 (Plain)                    |     4 |     1 | low      |
| D25 | Switching to a tool without options resets state in persistent toolbar children.                           | packages/ui/src/components/ToolOptionsBar/ActiveToolOptionsBar.tsx:29 (ActiveToolOptionsBar) |     4 |     1 | medium   |
| D26 | Nested tool option controls write values that the options bar never reads back.                            | packages/ui/src/components/ToolOptionsBar/ActiveToolOptionsBar.tsx:36 (ActiveToolOptionsBar) |     4 |     1 | medium   |
| D27 | Queuing a toast without a region can interrupt an unrelated page transition.                               | packages/ui/src/components/Toast/queue.ts:55 (viewTransitionWrapUpdate)                      |     5 |     1 | low      |
| D28 | The Plain story drops disabled and read-only controls.                                                     | packages/ui/src/components/ToggleChips/ToggleChips.stories.tsx:38 (Plain)                    |     5 |     1 | low      |
| D29 | TokenField hides the reason it is held.                                                                    | packages/ui/src/components/TokenField/TokenField.tsx:77 (TokenField)                         |     5 |     1 | medium   |
| D30 | A fully disabled ToggleChips group makes its reasons unreachable by Tab.                                   | packages/ui/src/components/ToggleChips/ToggleChips.tsx:48 (ToggleChips)                      |     5 |     1 | medium   |
| D31 | Missing tool-option values display schema defaults instead of the documented unset state.                  | packages/ui/src/components/ToolOptionsBar/ToolOptionsBar.tsx:25 (ToolOptionsBarProps)        |     – |     0 | low      |
| D32 | An empty conditional fragment keeps the tool options strip visible.                                        | packages/ui/src/components/ToolOptionsBar/ToolOptionsBar.tsx:50 (ToolOptionsBar)             |     – |     0 | low      |
| D33 | Switching to a tool without options remounts persistent bar controls.                                      | packages/ui/src/components/ToolOptionsBar/ToolOptionsBar.tsx:52 (ToolOptionsBar)             |     – |     0 | medium   |
