# hud.widgets.list: saturation

Repeated blind reviews of the area `hud.widgets.list` (11 files, 920 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D4 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.17. `skulkr scour report hud.widgets.list` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.14 |    $0.14 |     0.1 |
|   2 | codex  |       12 |  12 |       13 |  13 |   0 |       52.0 |   39.0 |    85.7% | $0.41 |    $0.04 |     1.7 |
|   3 | codex  |       10 |   3 |       16 |   8 |   8 |       18.7 |    2.7 |    16.7% | $0.37 |    $0.06 |     1.7 |
|   4 | codex  |       14 |   4 |       20 |  10 |   2 |       38.8 |   18.8 |    23.2% | $0.38 |    $0.06 |     1.9 |
|   5 | codex  |       12 |   2 |       22 |   9 |   4 |       30.1 |    8.1 |    14.7% | $0.35 |    $0.07 |     2.1 |
|   6 | codex  |       14 |   1 |       23 |   5 |   7 |       24.5 |    1.5 |     4.9% | $0.38 |    $0.09 |     2.0 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         7 |       24 |       26.2 |    2.2 |     6.5% |       – |
| all sources | Chao2     |         7 |       24 |        6.0 |    2.2 |     6.5% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                                                 | where                                                                  | first | codex | severity |
|-----|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------|------:|------:|----------|
| D1  | setRows clamps scroll without revealing the preserved active row, so a reorder can leave the focused row offscreen yet activatable                                                                     | packages/hud/src/widgets/list/list.ts:135 (setRows)                    |     – |     0 | medium   |
| D2  | The list's type-ahead buffer survives focus changes, so the first character typed on a new visit can be appended to the previous query and highlight the wrong row or leave the highlight where it was | packages/hud/src/widgets/list/listNav.ts (key, focus)                  |     1 |     2 | low      |
| D3  | Button measures collapsed whitespace but draws the original label                                                                                                                                      | packages/hud/src/widgets/button.ts:103 (hudButton.draw)                |     2 |     4 | medium   |
| D4  | List rows draw whitespace that their shared measure collapses                                                                                                                                          | packages/hud/src/widgets/list/drawList.ts:98 (hudItemList.draw)        |     2 |     5 | medium   |
| D5  | Empty list messages can paint beyond a fixed-height list                                                                                                                                               | packages/hud/src/widgets/list/drawList.ts:75 (hudItemList.draw)        |     2 |     5 | medium   |
| D6  | Button labels ignore the measured theme weight                                                                                                                                                         | packages/hud/src/widgets/button.ts:99 (hudButton.draw)                 |     2 |     3 | medium   |
| D7  | A long cut label can paint outside its list                                                                                                                                                            | packages/hud/src/widgets/list/drawCuts.ts:68 (drawCutParts)            |     2 |     5 | medium   |
| D8  | Deleting an earlier cut can move focus to a different cut                                                                                                                                              | packages/hud/src/widgets/list/listCuts.ts:185 (createListCuts.set)     |     2 |     5 | medium   |
| D9  | Confirming a keyboard cut move can leave the focused bar offscreen                                                                                                                                     | packages/hud/src/widgets/list/list.ts:175 (createList.setCuts)         |     2 |     2 | medium   |
| D10 | Resizing a list can hide its active row                                                                                                                                                                | packages/hud/src/widgets/list/list.ts:176 (createList.setBounds)       |     2 |     3 | medium   |
| D11 | A layout change above an active row can scroll it out of sight                                                                                                                                         | packages/hud/src/widgets/list/list.ts:151 (setRowsInner)               |     2 |     5 | medium   |
| D12 | Wheel scrolling leaves the previous cut highlighted                                                                                                                                                    | packages/hud/src/widgets/list/list.ts:197 (createList.onPointer)       |     2 |     5 | medium   |
| D13 | Keyboard focus is invisible on an empty selectable list                                                                                                                                                | packages/hud/src/widgets/list/list.ts:170 (createList)                 |     2 |     2 | medium   |
| D14 | Repeated navigation of an oversized row alternates the scroll position                                                                                                                                 | packages/hud/src/widgets/list/listView.ts:45 (scrollToShow)            |     2 |     2 | medium   |
| D15 | The empty message drops its italic styling                                                                                                                                                             | packages/hud/src/widgets/list/drawList.ts:78 (hudItemList.draw)        |     3 |     3 | low      |
| D16 | Clicking a cut can move it without any pointer movement                                                                                                                                                | packages/hud/src/widgets/list/listCuts.ts:202 (createListCuts.pointer) |     3 |     1 | low      |
| D17 | A list split only by group headings still announces itself as a listbox                                                                                                                                | packages/hud/src/widgets/list/list.ts:68 (listTree)                    |     3 |     3 | low      |
| D18 | Standalone HUD list drawing can omit a declared swatch                                                                                                                                                 | packages/hud/src/widgets/list/drawList.ts:91 (hudItemList.draw)        |     4 |     2 | medium   |
| D19 | A cut dragged out of the visible viewport cannot reach gaps that require scrolling                                                                                                                     | packages/hud/src/widgets/list/listCuts.ts:168 (follow)                 |     4 |     1 | low      |
| D20 | Focusing a list with a pointer can move the row being clicked                                                                                                                                          | packages/hud/src/widgets/list/list.ts:212 (onFocusChange)              |     4 |     2 | medium   |
| D21 | The exported HUD button measures icons and loading but draws neither                                                                                                                                   | packages/hud/src/widgets/button.ts:101 (hudButton.draw)                |     4 |     1 | medium   |
| D22 | Blurring a cut drag can leave the list at its preview height                                                                                                                                           | packages/hud/src/widgets/list/list.ts:212 (createList)                 |     5 |     2 | medium   |
| D23 | Moving a cut with the keyboard during a drag can lose an edit                                                                                                                                          | packages/hud/src/widgets/list/listCuts.ts:224 (createListCuts)         |     5 |     1 | low      |
| D24 | HUD list row text is drawn without the font attributes (such as weight) it was measured with                                                                                                           | packages/hud/src/widgets/list/drawList.ts:68 (hudItemList.draw)        |     6 |     1 | low      |
