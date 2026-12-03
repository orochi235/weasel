# ui.components.Menu: saturation

Repeated blind reviews of the area `ui.components.Menu` (16 files, 1004 lines) at the frozen commit
`cd10d283d8`, with no fixes between them, from `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.19, or 40 occasions have run.
Stopped: D4 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.81. `skulkr scour report ui.components.Menu` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | claude |        3 |   3 |        3 |   3 |   0 |          – |      – |        – | $1.00 |    $0.33 |     2.1 |
|   2 | claude |        3 |   2 |        5 |   4 |   1 |        6.5 |    1.5 |    44.4% | $1.22 |    $0.44 |     2.8 |
|   3 | claude |        3 |   2 |        7 |   5 |   2 |       11.2 |    4.2 |    39.7% | $1.25 |    $0.50 |     4.0 |
|   4 | claude |        2 |   1 |        8 |   5 |   3 |       11.1 |    3.1 |    32.5% | $0.69 |    $0.52 |     2.2 |
|   5 | claude |        7 |   4 |       12 |   8 |   2 |       24.8 |   12.8 |    39.5% | $0.83 |    $0.42 |     2.6 |
|   6 | claude |        3 |   1 |       13 |   8 |   3 |       21.9 |    8.9 |    33.1% | $0.79 |    $0.44 |     2.6 |
|   7 | claude |        3 |   1 |       14 |   9 |   2 |       31.4 |   17.4 |    34.9% | $1.11 |    $0.49 |     3.6 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| claude      | Chao2     |         7 |       14 |       31.4 |   17.4 |    34.9% |       – |
| all sources | Chao2     |         7 |       14 |        7.0 |   17.4 |    34.9% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                             | where                                                                                                                                                       | first | claude | severity |
|-----|----------------------------------------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------------------------------------------------------------------------------------------------|------:|-------:|----------|
| D1  | A host redraw of the open menu rebuilds its controller, dropping highlight, open submenu and typeahead, and flushing field drafts mid-edit         | packages/ui/src/components/Menu/ContextMenuHost.tsx:73 (OpenPanels, controller layout effect)                                                               |     1 |      3 | medium   |
| D2  | A color row's open picker is tracked by row index, so after entries change it reattaches to a different row                                        | packages/ui/src/components/Menu/MenuPanel.tsx:32 (MenuPanel, `picking` state)                                                                               |     1 |      3 | low      |
| D3  | Menu parts are registered by entry key in one map shared across every panel, so two pickers with the same key unregister each other                | packages/ui/src/components/Menu/MenuColorValue.tsx:31 (MenuColorValue, Popover ref → `register(e.key, el)`)                                                 |     1 |      2 | low      |
| D4  | An open submenu is never re-placed when its parent panel scrolls or moves                                                                          | packages/ui/src/components/Menu/MenuPanel.tsx:140 (usePlacement)                                                                                            |     2 |      5 | low      |
| D5  | With takeFocus false, the focus-already-inside-menu check counts only a panel element, not a field or picker inside it                             | packages/ui/src/components/Menu/ContextMenuHost.tsx:115 (Panels, focusable)                                                                                 |     2 |      1 | low      |
| D6  | A color row's picker stays open after the highlight moves off its row and overlaps a submenu opened beside it                                      | packages/ui/src/components/Menu/MenuPanel.tsx:33 (MenuPanel, `picking` state); packages/ui/src/components/Menu/MenuColorValue.tsx:31 (Popover `isNonModal`) |     3 |      1 | medium   |
| D7  | Pointer events inside the portaled color picker bubble to the row's handlers, re-highlighting the row and closing other submenus                   | packages/ui/src/components/Menu/MenuRow.tsx:72 (MenuRow `onPointerMove`/`onClick`, `common`)                                                                |     3 |      1 | low      |
| D8  | A row's pointer release runs the row for any mouse button, though it is documented as primary-button only                                          | packages/ui/src/components/Menu/MenuRow.tsx:73 (MenuRow, onPointerUp)                                                                                       |     4 |      1 | low      |
| D9  | A submenu opened by hover takes focus away from a field being edited in the parent panel                                                           | packages/ui/src/components/Menu/ContextMenuHost.tsx:138 (Panels, `focus` prop) / MenuPanel.tsx:47                                                           |     5 |      2 | low      |
| D10 | Typeahead drops characters typed with AltGr                                                                                                        | packages/ui/src/components/Menu/MenuPanel.tsx:68 (onKeyDown)                                                                                                |     5 |      1 | low      |
| D11 | In Safari, a context menu opened from the keyboard is treated as a pointer menu                                                                    | packages/ui/src/components/Menu/useContextMenu.ts:24 (fromKeyboard)                                                                                         |     5 |      1 | low      |
| D12 | The panel's CSS max-height of 100vh does not match the innerHeight bounds that placement uses                                                      | packages/ui/src/components/Menu/Menu.module.css:9 (.panel)                                                                                                  |     5 |      1 | low      |
| D13 | A number row's uncommitted draft survives a commit that lands on the starting value, and is written back when the menu closes                      | packages/ui/src/components/Menu/MenuValue.tsx:31 (MenuNumberValue)                                                                                          |     6 |      1 | medium   |
| D14 | The panel's onContextMenu handler catches right-clicks in the color picker through the portal, so the picker can't show the browser's context menu | packages/ui/src/components/Menu/MenuPanel.tsx:85 (MenuPanel, onContextMenu)                                                                                 |     7 |      1 | low      |
