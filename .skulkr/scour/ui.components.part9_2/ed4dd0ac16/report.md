# ui.components.part9_2: saturation

Repeated blind reviews of the area `ui.components.part9_2` (47 files, 1199 lines) at the frozen commit
`ed4dd0ac16`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D71 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.21. `skulkr scour report ui.components.part9_2` rewrites this file from the ledger.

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
|   6 | codex  |        7 |   7 |       37 |  18 |   9 |       52.0 |   15.0 |    20.5% | $0.47 |    $0.05 |     1.7 |
|   7 | codex  |        9 |   4 |       41 |  17 |  14 |       49.8 |    8.8 |    16.3% | $0.41 |    $0.05 |     1.3 |
|   8 | codex  |        7 |   3 |       44 |  19 |  12 |       57.2 |   13.2 |    18.1% | $0.40 |    $0.06 |     1.6 |
|   9 | codex  |        7 |   1 |       45 |  19 |  10 |       61.0 |   16.0 |    17.5% | $0.42 |    $0.06 |     1.6 |
|  10 | codex  |        7 |   2 |       47 |  20 |  10 |       65.0 |   18.0 |    17.5% | $0.41 |    $0.07 |     1.4 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       17 |       31.4 |   14.4 |    23.0% |       – |
| all sources | Chao2     |        10 |       47 |       10.0 |   18.0 |    17.5% |       – |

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
| D34 | Explicitly clearing the tools source falls back to unrelated scoped tools.                                 | packages/ui/src/components/ToolOptionsBar/ActiveToolOptionsBar.tsx:25 (ActiveToolOptionsBar) |     – |     0 | medium   |
| D35 | Switching to a tool without options resets state in persistent toolbar children.                           | packages/ui/src/components/ToolOptionsBar/ActiveToolOptionsBar.tsx:29 (ActiveToolOptionsBar) |     – |     0 | medium   |
| D36 | Nested tool option controls write values that the options bar never reads back.                            | packages/ui/src/components/ToolOptionsBar/ActiveToolOptionsBar.tsx:36 (ActiveToolOptionsBar) |     – |     0 | medium   |
| D37 | A tool carry can survive palette unmount and deliver a stale tool payload.                                 | packages/ui/src/components/ToolPalette/useToolCarry.tsx:34                                   |     – |     0 | medium   |
| D38 | A click on a carry-enabled tool can also drop its payload.                                                 | packages/ui/src/components/ToolPalette/useToolCarry.tsx:34 (useToolCarry)                    |     – |     0 | medium   |
| D39 | Carry release clicks are suppressed in the wrong window for embedded palettes.                             | packages/ui/src/components/ToolPalette/useToolCarry.tsx:45 (useToolCarry)                    |     – |     0 | medium   |
| D40 | Development stack warnings retain arbitrary missing ids for the lifetime of the page.                      | packages/ui/src/components/ToolPalette/stacks.ts:48 (warnStacks)                             |     – |     0 | low      |
| D41 | Canceling a tool carry with Escape can still select the tool.                                              | packages/ui/src/components/ToolPalette/useToolCarry.tsx:47 (useToolCarry)                    |     – |     0 | medium   |
| D42 | An open stack menu can still run a tool that became disabled.                                              | packages/ui/src/components/ToolRail/RailStack.tsx:50 (RailStack)                             |     – |     0 | medium   |
| D43 | Grid arrow navigation compresses away cells occupied by slots.                                             | packages/ui/src/components/ToolRail/ToolRail.tsx:43 (ToolRail)                               |     – |     0 | medium   |
| D44 | A temporarily filtered stack forgets its last used tool.                                                   | packages/ui/src/components/ToolPalette/stacks.ts:28 (placeSlots)                             |     – |     0 | medium   |
| D45 | The command story marks Grid as a second current tool.                                                     | packages/ui/src/components/ToolRail/ToolRail.stories.tsx:36 (Demo)                           |     – |     0 | low      |
| D46 | Long unbroken tooltip text spills out of its bubble.                                                       | packages/ui/src/components/Tooltip/Tooltip.module.css:12 (.tooltip)                          |     – |     0 | low      |
| D47 | Removing the first ungrouped rail item remounts its surviving neighbors.                                   | packages/ui/src/components/ToolRail/items.ts:73 (railRuns)                                   |     – |     0 | medium   |
| D48 | The keyboard-navigation story misidentifies the button in the tab order.                                   | packages/ui/src/components/ToolPalette/ToolPalette.stories.tsx:75 (KeyboardNav)              |     – |     0 | low      |
| D49 | Focusable skips validation when its child changes.                                                         | packages/ui/src/components/Tooltip/Focusable.tsx:66 (Focusable)                              |     – |     0 | low      |
| D50 | Native dragging can cancel an enabled in-app carry.                                                        | packages/ui/src/components/ToolPalette/ToolPalette.tsx:143 (ToolPaletteRail)                 |     – |     0 | medium   |
| D51 | Two simultaneous tool carries display one another's ghosts.                                                | packages/ui/src/components/ToolPalette/useToolCarry.tsx:39 (useToolCarry)                    |     – |     0 | low      |
| D52 | A stack loses its last-used tool when a visibility change moves the stack into another group.              | packages/ui/src/components/ToolPalette/ToolPalette.tsx:147 (ToolPaletteRail)                 |     – |     0 | medium   |
| D53 | A secondary pointer press on the stack trigger closes the open menu.                                       | packages/ui/src/components/ToolRail/RailStack.tsx:72 (RailStack)                             |     – |     0 | low      |
| D54 | Using a native meter as a tooltip trigger raises an interactive-role warning.                              | packages/ui/src/components/Tooltip/Focusable.tsx:46 (triggerProblem)                         |     – |     0 | low      |
| D55 | Missing tool-option values display schema defaults instead of the documented unset state.                  | packages/ui/src/components/ToolOptionsBar/ToolOptionsBar.tsx:25 (ToolOptionsBarProps)        |     – |     0 | low      |
| D56 | An empty conditional fragment keeps the tool options strip visible.                                        | packages/ui/src/components/ToolOptionsBar/ToolOptionsBar.tsx:50 (ToolOptionsBar)             |     – |     0 | low      |
| D57 | Switching to a tool without options remounts persistent bar controls.                                      | packages/ui/src/components/ToolOptionsBar/ToolOptionsBar.tsx:52 (ToolOptionsBar)             |     – |     0 | medium   |
| D58 | Two open tooltips can leave Escape with a broken stopPropagation method                                    | packages/ui/src/components/Tooltip/escapePassesThrough.ts:40 (useEscapePassesThrough)        |     – |     0 | medium   |
| D59 | A held button still runs touch-cancel and pointer-cancel handlers                                          | packages/ui/src/components/Tooltip/buttonTooltip.tsx:40 (stillReachable)                     |     – |     0 | low      |
| D60 | Escape on the trigger can leak when its description IDs are separated by whitespace                        | packages/ui/src/components/Tooltip/escapePassesThrough.ts:9 (focusOnTrigger)                 |     – |     0 | low      |
| D61 | The zoom field rounds a fractional lower bound into a different percentage grid                            | packages/ui/src/components/ZoomControl/ZoomControl.tsx:86 (ZoomControl)                      |     – |     0 | medium   |
| D62 | A tint with whitespace inside var() can invalidate its own accent                                          | packages/ui/src/components/accentFamily.ts:28 (readsAccent)                                  |     – |     0 | medium   |
| D63 | Saturated red can receive black ink below the stated contrast target                                       | packages/ui/src/components/inkOn.module.css:6 (.inkOn)                                       |     – |     0 | medium   |
| D64 | Closed Select can lose the arrow direction before React handles a real key press                           | packages/ui/src/components/heldItem.ts:109 (useHeldPick)                                     |     – |     0 | medium   |
| D65 | A button disabled with a reason still runs its drop handlers                                               | packages/ui/src/components/Tooltip/buttonTooltip.tsx:40 (DROPPED_PRESSES)                    |     – |     0 | medium   |
| D66 | Cancelling a typed zoom edit never calls onZoomCancel                                                      | packages/ui/src/components/ZoomControl/ZoomControl.tsx:79 (ZoomControl)                      |     – |     0 | medium   |
| D67 | Escape can leave its event's stopPropagation permanently replaced                                          | packages/ui/src/components/Tooltip/escapePassesThrough.ts:49 (useEscapePassesThrough)        |     – |     0 | low      |
| D68 | Closed Select can step onto an option in disabledKeys                                                      | packages/ui/src/components/heldItem.ts:81 (pastHeld)                                         |     – |     0 | medium   |
| D69 | Held buttons discard the caller's accessible description                                                   | packages/ui/src/components/Tooltip/buttonTooltip.tsx:53 (stillReachable)                     |     – |     0 | medium   |
| D70 | Canceling a zoom drag can replace the zoom that existed before the edit                                    | packages/ui/src/components/ZoomControl/ZoomControl.tsx:71 (ZoomControl)                      |     – |     0 | medium   |
| D71 | A filtered stack can forget the member selected while only one member was visible.                         | packages/ui/src/components/ToolPalette/stacks.ts:28 (placeSlots)                             |     6 |     5 | medium   |
| D72 | Removed stacks leave permanent entries in rail memory.                                                     | packages/ui/src/components/ToolRail/stackMemory.ts:17 (useStackMemory)                       |     6 |     4 | low      |
| D73 | An open stack menu shows outdated choices after the stack changes.                                         | packages/ui/src/components/ToolRail/RailStack.tsx:39 (RailStack)                             |     6 |     3 | medium   |
| D74 | A tool carry can drop after the originating tool becomes unavailable.                                      | packages/ui/src/components/ToolPalette/useToolCarry.tsx:42 (useToolCarry)                    |     6 |     4 | medium   |
| D75 | A rail's arrow navigation stops on tools documented as skipped.                                            | packages/ui/src/components/ToolRail/ToolRail.tsx:45 (ToolRail)                               |     6 |     1 | low      |
| D76 | Valid CSS comments can hide an accent reference from cycle detection.                                      | packages/ui/src/components/accentFamily.ts:27 (readsAccent)                                  |     6 |     1 | low      |
| D77 | A disabled stack member can still receive drag handlers.                                                   | packages/ui/src/components/ToolRail/RailStack.tsx:84 (RailStack)                             |     6 |     4 | medium   |
| D78 | Returning the zoom slider to its starting endpoint can commit an out-of-range zoom.                        | packages/ui/src/components/ZoomControl/ZoomControl.tsx:43 (trackPart)                        |     7 |     3 | medium   |
| D79 | Escape's click suppressor outlives a palette removed during the press.                                     | packages/ui/src/components/ToolPalette/useToolCarry.tsx:72 (useToolCarry)                    |     7 |     3 | low      |
| D80 | Shortcut tooltips interpret ordinary button names as Markdown.                                             | packages/ui/src/components/Tooltip/buttonTooltip.tsx:37 (tooltipContent)                     |     7 |     1 | low      |
| D81 | Closed select navigation stops at an initially disabled last option.                                       | packages/ui/src/components/heldItem.ts:76 (pastHeld)                                         |     7 |     1 | medium   |
| D82 | Hiding every tool resets stack memory, so stacks forget their last used tool when tools return.            | packages/ui/src/components/ToolPalette/ToolPalette.tsx:155 (ToolPaletteRail)                 |     8 |     1 | medium   |
| D83 | The long-content tooltip story has no trigger and stays closed.                                            | packages/ui/src/components/Tooltip/Tooltip.stories.tsx:46 (LongContent)                      |     8 |     1 | low      |
| D84 | Tooltip Escape handling delays unrelated propagation stops.                                                | packages/ui/src/components/Tooltip/escapePassesThrough.ts:48 (holdEscape)                    |     8 |     1 | medium   |
| D85 | Carry payload factories run during render and can disagree with the eventual press                         | packages/ui/src/components/ToolPalette/ToolPalette.tsx:134 (ToolPaletteRail)                 |     9 |     2 | medium   |
| D86 | Changing the zoom range mid-drag can commit a zoom outside the new range.                                  | packages/ui/src/components/ZoomControl/ZoomControl.tsx:70 (ZoomControl)                      |    10 |     1 | medium   |
| D87 | A tooltip treats other elements that share its description id as its own trigger when handling Escape.     | packages/ui/src/components/Tooltip/escapePassesThrough.ts:12 (focusOnTrigger)                |    10 |     1 | low      |
