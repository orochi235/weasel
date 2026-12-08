# ui.components.tools: saturation

Repeated blind reviews of the area `ui.components.tools` (21 files, 1240 lines) at the frozen commit
`ed4dd0ac16`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.48, or 40 occasions have run.
Stopped: the next occasion's chance of a new finding is under 20% (15.3%). The next defect should cost about $0.11. `skulkr scour report ui.components.tools` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.01 |    $0.01 |     0.1 |
|   2 | codex  |        9 |   9 |       10 |  10 |   0 |       32.5 |   22.5 |    81.8% | $0.21 |    $0.02 |     1.6 |
|   3 | codex  |       14 |   5 |       15 |   6 |   9 |       16.3 |    1.3 |    10.0% | $0.33 |    $0.04 |     2.3 |
|   4 | codex  |       11 |   2 |       17 |   7 |   2 |       26.2 |    9.2 |    16.8% | $0.24 |    $0.05 |     1.8 |
|   5 | codex  |       13 |   4 |       21 |   9 |   4 |       29.1 |    8.1 |    15.3% | $0.32 |    $0.05 |     2.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       21 |       29.1 |    8.1 |    15.3% |       – |
| all sources | Chao2     |         5 |       21 |        5.0 |    8.1 |    15.3% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                        | where                                                                                        | first | codex | severity |
|-----|-----------------------------------------------------------------------------------------------|----------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | A tool carry can survive palette unmount and deliver a stale tool payload.                    | packages/ui/src/components/ToolPalette/useToolCarry.tsx:34                                   |     1 |     2 | medium   |
| D2  | A click on a carry-enabled tool can also drop its payload.                                    | packages/ui/src/components/ToolPalette/useToolCarry.tsx:34 (useToolCarry)                    |     2 |     4 | medium   |
| D3  | Carry release clicks are suppressed in the wrong window for embedded palettes.                | packages/ui/src/components/ToolPalette/useToolCarry.tsx:45 (useToolCarry)                    |     2 |     4 | medium   |
| D4  | Development stack warnings retain arbitrary missing ids for the lifetime of the page.         | packages/ui/src/components/ToolPalette/stacks.ts:48 (warnStacks)                             |     2 |     4 | low      |
| D5  | Canceling a tool carry with Escape can still select the tool.                                 | packages/ui/src/components/ToolPalette/useToolCarry.tsx:47 (useToolCarry)                    |     2 |     4 | medium   |
| D6  | An open stack menu can still run a tool that became disabled.                                 | packages/ui/src/components/ToolRail/RailStack.tsx:50 (RailStack)                             |     2 |     4 | medium   |
| D7  | Grid arrow navigation compresses away cells occupied by slots.                                | packages/ui/src/components/ToolRail/ToolRail.tsx:43 (ToolRail)                               |     2 |     4 | medium   |
| D8  | A temporarily filtered stack forgets its last used tool.                                      | packages/ui/src/components/ToolPalette/stacks.ts:28 (placeSlots)                             |     2 |     4 | medium   |
| D9  | The command story marks Grid as a second current tool.                                        | packages/ui/src/components/ToolRail/ToolRail.stories.tsx:36 (Demo)                           |     2 |     1 | low      |
| D10 | Long unbroken tooltip text spills out of its bubble.                                          | packages/ui/src/components/Tooltip/Tooltip.module.css:12 (.tooltip)                          |     2 |     3 | low      |
| D11 | Missing tool-option values display schema defaults instead of the documented unset state.     | packages/ui/src/components/ToolOptionsBar/ToolOptionsBar.tsx:25 (ToolOptionsBarProps)        |     3 |     2 | low      |
| D12 | Removing the first ungrouped rail item remounts its surviving neighbors.                      | packages/ui/src/components/ToolRail/items.ts:73 (railRuns)                                   |     3 |     1 | medium   |
| D13 | The keyboard-navigation story misidentifies the button in the tab order.                      | packages/ui/src/components/ToolPalette/ToolPalette.stories.tsx:75 (KeyboardNav)              |     3 |     1 | low      |
| D14 | Focusable skips validation when its child changes.                                            | packages/ui/src/components/Tooltip/Focusable.tsx:66 (Focusable)                              |     3 |     1 | low      |
| D15 | Native dragging can cancel an enabled in-app carry.                                           | packages/ui/src/components/ToolPalette/ToolPalette.tsx:143 (ToolPaletteRail)                 |     3 |     1 | medium   |
| D16 | An empty conditional fragment keeps the tool options strip visible.                           | packages/ui/src/components/ToolOptionsBar/ToolOptionsBar.tsx:50 (ToolOptionsBar)             |     4 |     2 | low      |
| D17 | Two simultaneous tool carries display one another's ghosts.                                   | packages/ui/src/components/ToolPalette/useToolCarry.tsx:39 (useToolCarry)                    |     4 |     2 | low      |
| D18 | A stack loses its last-used tool when a visibility change moves the stack into another group. | packages/ui/src/components/ToolPalette/ToolPalette.tsx:147 (ToolPaletteRail)                 |     5 |     1 | medium   |
| D19 | A secondary pointer press on the stack trigger closes the open menu.                          | packages/ui/src/components/ToolRail/RailStack.tsx:72 (RailStack)                             |     5 |     1 | low      |
| D20 | Switching to a tool without options remounts persistent bar controls.                         | packages/ui/src/components/ToolOptionsBar/ToolOptionsBar.tsx:52 (ToolOptionsBar)             |     5 |     1 | medium   |
| D21 | Using a native meter as a tooltip trigger raises an interactive-role warning.                 | packages/ui/src/components/Tooltip/Focusable.tsx:46 (triggerProblem)                         |     5 |     1 | low      |
| D22 | Explicitly clearing the tools source falls back to unrelated scoped tools.                    | packages/ui/src/components/ToolOptionsBar/ActiveToolOptionsBar.tsx:25 (ActiveToolOptionsBar) |     – |     0 | medium   |
| D23 | Switching to a tool without options resets state in persistent toolbar children.              | packages/ui/src/components/ToolOptionsBar/ActiveToolOptionsBar.tsx:29 (ActiveToolOptionsBar) |     – |     0 | medium   |
| D24 | Nested tool option controls write values that the options bar never reads back.               | packages/ui/src/components/ToolOptionsBar/ActiveToolOptionsBar.tsx:36 (ActiveToolOptionsBar) |     – |     0 | medium   |
