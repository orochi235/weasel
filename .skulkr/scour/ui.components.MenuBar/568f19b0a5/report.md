# ui.components.MenuBar: saturation

Repeated blind reviews of the area `ui.components.MenuBar` (10 files, 625 lines) at the frozen commit
`568f19b0a5`, with no fixes between them, from `codex`, `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.46. `skulkr scour report ui.components.MenuBar` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.22 |    $0.22 |     0.4 |
|   2 | claude |        1 |   1 |        2 |   2 |   0 |        2.5 |    0.5 |    33.3% | $0.94 |    $0.58 |     1.8 |
|   3 | claude |        5 |   5 |        7 |   7 |   0 |       21.0 |   14.0 |    85.7% | $0.92 |    $0.30 |     2.6 |
|   4 | claude |        5 |   3 |       10 |   8 |   2 |       22.0 |   12.0 |    57.1% | $0.77 |    $0.28 |     2.2 |
|   5 | claude |        3 |   2 |       12 |  10 |   1 |       30.0 |   18.0 |    63.5% | $0.77 |    $0.30 |     2.4 |
|   6 | claude |        3 |   2 |       14 |  11 |   2 |       39.2 |   25.2 |    57.0% | $0.92 |    $0.32 |     2.9 |
|   7 | claude |        1 |   0 |       14 |  10 |   3 |       28.3 |   14.3 |    47.8% | $0.63 |    $0.37 |     1.8 |
|   8 | claude |        1 |   0 |       14 |   9 |   4 |       22.9 |    8.9 |    39.9% | $0.81 |    $0.43 |     2.1 |
|   9 | claude |        2 |   0 |       14 |   9 |   3 |       26.0 |   12.0 |    37.8% | $0.83 |    $0.49 |     2.1 |
|  10 | claude |        1 |   0 |       14 |   9 |   3 |       26.1 |   12.1 |    36.4% | $0.72 |    $0.54 |     1.7 |
|  11 | claude |        4 |   3 |       17 |  11 |   4 |       30.8 |   13.8 |    38.0% | $0.65 |    $0.48 |     2.0 |
|  12 | claude |        1 |   0 |       17 |  11 |   3 |       35.5 |   18.5 |    37.4% | $0.51 |    $0.51 |     1.5 |
|  13 | claude |        4 |   2 |       19 |  11 |   5 |       30.2 |   11.2 |    32.0% | $0.72 |    $0.50 |     2.2 |
|  14 | claude |        2 |   0 |       19 |  11 |   4 |       33.0 |   14.0 |    30.6% | $0.90 |    $0.54 |     2.5 |
|  15 | claude |        1 |   1 |       20 |  12 |   4 |       36.8 |   16.8 |    32.7% | $0.98 |    $0.56 |     2.0 |
|  16 | claude |        2 |   1 |       21 |  12 |   5 |       34.5 |   13.5 |    30.7% | $0.66 |    $0.57 |     1.9 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| claude         | Chao2     |         2 |        2 |        2.0 |    0.0 |    11.1% |       – |
| all sources    | Chao2     |        16 |       21 |       16.0 |   20.0 |    48.8% |       – |
| codex × claude | Chapman   |         – |       21 |       41.0 |   20.0 |        – |       0 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                                          | where                                                                                                                                                               | first | codex | claude | severity |
|-----|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------------------------------------------------------------------------------------------------|------:|------:|-------:|----------|
| D1  | In a same-origin popout, focus capture uses the parent realm's Element/HTMLElement and activeElement, so the focus-return target is rejected and focus isn't restored when leaving the menu bar | packages/ui/src/components/MenuBar/useMenuBarFocus.ts:57                                                                                                            |     1 |     1 |      0 | low      |
| D2  | Two mounted MenuBars both answer F10, each focusing its own bar                                                                                                                                 | packages/ui/src/components/MenuBar/useMenuBarKeys.tsx:84 (useMenuBarKeys, `menu.bar` action)                                                                        |     2 |     0 |      1 | low      |
| D3  | Arrow keys on the titles stop on disabled titles, while Left/Right from an open menu skips them                                                                                                 | packages/ui/src/components/MenuBar/MenuBar.tsx:110 (onTitleKey)                                                                                                     |     3 |     0 |      2 | low      |
| D4  | With only one enabled title, Left/Right off its menu closes and reopens that same menu                                                                                                          | packages/ui/src/components/MenuBar/MenuBar.tsx:98 (neighbor), :160 (onEdge)                                                                                         |     3 |     0 |      5 | low      |
| D5  | F10 never focuses the bar while focus is in a text field, including the bar's own leaf controls                                                                                                 | packages/ui/src/components/MenuBar/useMenuBarKeys.tsx:89 (menu.bar binding)                                                                                         |     3 |     0 |      1 | low      |
| D6  | F10 is consumed even when the bar has no title to focus                                                                                                                                         | packages/ui/src/components/MenuBar/useMenuBarKeys.tsx:89 (menu.bar invoker); MenuBar.tsx:170 (barHandle.focus)                                                      |     3 |     0 |      1 | low      |
| D7  | A title key containing whitespace breaks the menu's aria-labelledby                                                                                                                             | packages/ui/src/components/MenuBar/MenuBar.tsx:65 (titleId), :158                                                                                                   |     3 |     0 |      2 | low      |
| D8  | MenuBar ignores the Disabled / read-only context that BarMenu honors, so its titles still open and write                                                                                        | packages/ui/src/components/MenuBar/MenuBar.tsx:60 (MenuBar / show)                                                                                                  |     4 |     0 |      4 | medium   |
| D9  | Non-menu runs are judged twice, the second time against a different root when `over` is passed                                                                                                  | packages/ui/src/components/MenuBar/MenuBar.tsx:146 (MenuBar, PrefsBar for `other` runs)                                                                             |     4 |     0 |      2 | low      |
| D10 | A title hidden while focused drops focus to the body with no handback                                                                                                                           | packages/ui/src/components/MenuBar/useMenuBarFocus.ts:79 (useFocusBackOnClose)                                                                                      |     4 |     0 |      1 | low      |
| D11 | Access-chord bindings match by physical key code as well as by letter, so on a non-QWERTY layout one chord opens the wrong title or two titles at once                                          | packages/ui/src/components/MenuBar/useMenuBarKeys.tsx:22 (codeOf), :37 (openBindings)                                                                               |     5 |     0 |      3 | medium   |
| D12 | MenuBarHandle.focus focuses the title the pointer last opened, not the title that last had focus as documented                                                                                  | packages/ui/src/components/MenuBar/menuBarHandle.ts:14; MenuBar.tsx:72 (show → setActive), :174 (barHandle.focus)                                                   |     5 |     0 |      1 | low      |
| D13 | A pen tap on another title while a menu is open closes every menu instead of switching to that title's menu                                                                                     | packages/ui/src/components/MenuBar/MenuBarTitle.tsx:36 (onPointerEnter)                                                                                             |     6 |     0 |      2 | low      |
| D14 | Hovering across a title whose menu has no entries ends menu tracking                                                                                                                            | packages/ui/src/components/MenuBar/MenuBar.tsx:68 (show)                                                                                                            |     6 |     0 |      1 | low      |
| D15 | F10 while a menu is open moves focus to a title but leaves the menu open                                                                                                                        | packages/ui/src/components/MenuBar/useMenuBarKeys.tsx:89 (useMenuBarKeys, `menu.bar` invoker); packages/ui/src/components/MenuBar/MenuBar.tsx:166 (barHandle.focus) |    11 |     0 |      3 | low      |
| D16 | Hovering a disabled title while another menu is open leaves the old menu open                                                                                                                   | packages/ui/src/components/MenuBar/MenuBar.tsx:139 (onEnter), :66 (show)                                                                                            |    11 |     0 |      1 | low      |
| D17 | A non-menu run remounts whenever its first leaf is hidden or shown, or a menu between two runs is hidden                                                                                        | packages/ui/src/components/MenuBar/menuBarTitles.ts:33 (menuBarTitles); packages/ui/src/components/MenuBar/MenuBar.tsx:146                                          |    11 |     0 |      1 | low      |
| D18 | A title regaining focus with no relatedTarget (e.g. window refocus) forgets where focus came from, losing the focus-return target                                                               | packages/ui/src/components/MenuBar/useMenuBarFocus.ts:57 (focusMoves.onFocus)                                                                                       |    13 |     0 |      1 | medium   |
| D19 | Any [role="menu"] anywhere on the page counts as inside the bar when deciding whether to remember focus                                                                                         | packages/ui/src/components/MenuBar/useMenuBarFocus.ts:43 (focusMoves.outside)                                                                                       |    13 |     0 |      1 | low      |
| D20 | Switching from one open menu to another while focus is inside the first menu sends focus back to the element focused before the bar and drops the remembered return target                      | packages/ui/src/components/MenuBar/useMenuBarFocus.ts:97 (useFocusBackOnLoss); packages/ui/src/components/MenuBar/MenuBar.tsx:86 (show)                             |    15 |     0 |      2 | medium   |
| D21 | When the bar is tracking the pointer and comes to rest on a title with no menu, it is never dismissed, so later hovers open menus without a press                                               | packages/ui/src/components/MenuBar/MenuBar.tsx:78 (show)                                                                                                            |    16 |     0 |      1 | medium   |
