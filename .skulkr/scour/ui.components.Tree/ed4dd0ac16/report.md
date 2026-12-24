# ui.components.Tree: saturation

Repeated blind reviews of the area `ui.components.Tree` (26 files, 2103 lines) at the frozen commit
`ed4dd0ac16`, with no fixes between them, from `codex`, `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.20. `skulkr scour report ui.components.Tree` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.23 |    $0.23 |     0.2 |
|   2 | claude |        6 |   6 |        6 |   6 |   0 |       13.5 |    7.5 |    71.4% | $1.65 |    $0.31 |     3.4 |
|   3 | claude |        6 |   3 |        9 |   7 |   2 |       17.2 |    8.2 |    49.5% | $0.92 |    $0.31 |     3.7 |
|   4 | claude |        3 |   1 |       10 |   7 |   2 |       19.2 |    9.2 |    42.0% | $1.34 |    $0.41 |     2.6 |
|   5 | claude |        2 |   1 |       11 |   7 |   3 |       17.5 |    6.5 |    36.0% | $1.03 |    $0.47 |     3.2 |
|   6 | claude |        3 |   0 |       11 |   6 |   4 |       14.8 |    3.8 |    26.3% | $0.82 |    $0.55 |     2.8 |
|   7 | claude |        5 |   0 |       11 |   5 |   3 |       14.6 |    3.6 |    18.9% | $0.80 |    $0.62 |     2.2 |
|   8 | codex  |       14 |  14 |       25 |  19 |   3 |       77.6 |   52.6 |    50.5% | $0.39 |    $0.29 |     1.7 |
|   9 | codex  |       12 |   4 |       29 |  16 |  10 |       40.4 |   11.4 |    29.4% | $0.36 |    $0.26 |     1.7 |
|  10 | codex  |       11 |   3 |       32 |  16 |   8 |       46.4 |   14.4 |    24.8% | $0.32 |    $0.25 |     1.5 |
|  11 | codex  |        8 |   1 |       33 |  13 |  11 |       40.0 |    7.0 |    16.6% | $0.33 |    $0.25 |     1.2 |
|  12 | codex  |       10 |   1 |       34 |  14 |   7 |       46.8 |   12.8 |    16.7% | $0.36 |    $0.25 |     1.5 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         5 |       23 |       31.1 |    8.1 |    13.4% |       – |
| all sources    | Chao2     |        12 |       34 |       12.0 |  240.0 |    87.6% |       – |
| codex × claude | Chapman   |         – |       34 |      274.0 |  240.0 |        – |       0 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                              | where                                                                                                                                        | first | codex | claude | severity |
|-----|-----------------------------------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------------------------------------------------------------------------|------:|------:|-------:|----------|
| D1  | Disabled but focusable tree rows still call the consumer's key hook, so bound commands (e.g. rename) run on them                                    | packages/ui/src/components/Tree/treeRowKeys.ts:27 (row key handler, hook forwarded at Tree.tsx:124)                                          |     1 |     1 |      0 | low      |
| D2  | In a tree with onMove, a Cmd/Ctrl/Alt click on an href row never reaches the link, so the browser opens nothing                                     | packages/ui/src/components/Tree/useTreeDrag.ts:204 (onPointerDown, onClick)                                                                  |     2 |     0 |      2 | medium   |
| D3  | In a tree with onMove, a plain click on an href row leaves focus on the <a>, so the row's keys stop working                                         | packages/ui/src/components/Tree/useTreeDrag.ts:204 (onPointerDown, onClick); packages/ui/src/components/Tree/TreeRowLead.tsx:58 (TreeRowBox) |     2 |     0 |      5 | medium   |
| D4  | A drag that starts in the tree and is released far outside it still moves the rows, though a drop from outside is refused when it lands off the box | packages/ui/src/components/Tree/useTreeDrag.ts:167 (update) and :195 (onEnd)                                                                 |     2 |     0 |      3 | medium   |
| D5  | With foldBy="leading", a branch that has no leading gets no fold control at all                                                                     | packages/ui/src/components/Tree/TreeRowLead.tsx:31 (TreeRowLead)                                                                             |     2 |     0 |      2 | low      |
| D6  | With hang and foldBy="leading", a leaf's hung glyph does not line up with the column of branch glyphs                                               | packages/ui/src/components/Tree/Tree.module.css:37 (.tree[data-hang] … .leading)                                                             |     2 |     0 |      1 | low      |
| D7  | The forwarded ref is null while the tree shows its empty state                                                                                      | packages/ui/src/components/Tree/Tree.tsx:101 and :116                                                                                        |     2 |     1 |      4 | low      |
| D8  | RowTip restarts its rest timer on every render that passes a JSX `why`, because the effect depends on the `why` object's identity                   | packages/ui/src/components/Tree/RowTip.tsx:15 (useEffect deps [rowId, why])                                                                  |     3 |     0 |      2 | low      |
| D9  | Under foldBy="leading", a branch's label stops lining up with its leaves' labels when --wzl-tree-leading-size differs from the fold size            | packages/ui/src/components/Tree/Tree.module.css:147 (.leading[data-tree-twisty]) and :19 (.tree[data-fold='leading'])                        |     3 |     0 |      1 | low      |
| D10 | A press in a leaf's twisty gutter can't start a drag                                                                                                | packages/ui/src/components/Tree/useTreeDrag.ts:155 (onPointerDown); packages/ui/src/components/Tree/TreeRowLead.tsx:29                       |     3 |     0 |      1 | low      |
| D11 | When the tree becomes held mid-drag, onMove is dropped but onCopy, onLink and onDropOutside still fire                                              | packages/ui/src/components/Tree/Tree.tsx:91 (Tree → useTreeDrag options)                                                                     |     4 |     0 |      3 | low      |
| D12 | A row's blur closes the tooltip that another row opened under the pointer                                                                           | packages/ui/src/components/Tree/treeRowPointer.ts:42 (bindRowPointer → onBlur)                                                               |     5 |     0 |      1 | low      |
| D13 | A row with both href and controls wraps its controls in a link                                                                                      | packages/ui/src/components/Tree/TreeRow.tsx:88 (TreeRow)                                                                                     |     8 |     5 |      0 | medium   |
| D14 | Row controls that mount independently of the tree can reenter the tab order                                                                         | packages/ui/src/components/Tree/treeGridKeys.ts:7 (useUntabbedControls)                                                                      |     8 |     4 |      0 | medium   |
| D15 | External drop marks keep the old target when the tree changes under a stationary pointer                                                            | packages/ui/src/components/Tree/useOutsideDrop.ts:33 (useOutsideDrop)                                                                        |     8 |     5 |      0 | medium   |
| D16 | An outside drop can be committed after the pointer releases back inside the tree                                                                    | packages/ui/src/components/Tree/useTreeDrag.ts:165 (drop)                                                                                    |     8 |     5 |      0 | medium   |
| D17 | Turning off reordering during a drag still allows an outside mutation                                                                               | packages/ui/src/components/Tree/useTreeDrag.ts:192 (rowDrag live)                                                                            |     8 |     3 |      0 | medium   |
| D18 | Muting selection leaves previously selected rows in the drag payload                                                                                | packages/ui/src/components/Tree/useTreeDrag.ts:174 (move)                                                                                    |     8 |     3 |      0 | medium   |
| D19 | Keyboard indent can hide the moved row when controlled expansion is refused                                                                         | packages/ui/src/components/Tree/treeKeyboardMove.ts:41 (handleMoveKey)                                                                       |     8 |     3 |      0 | medium   |
| D20 | A tree tooltip does not return after a click while the pointer stays on its row                                                                     | packages/ui/src/components/Tree/treeRowPointer.ts:49 (bindRowPointer)                                                                        |     8 |     1 |      0 | low      |
| D21 | A selected current row can lose readable text in forced colors                                                                                      | packages/ui/src/components/Tree/Tree.module.css:120 (current and muted row styles)                                                           |     8 |     4 |      0 | medium   |
| D22 | The copy and outside-drop stories allocate identifiers inside state updaters                                                                        | packages/ui/src/components/Tree/Tree.stories.tsx:202 (Copyable and DropFromOutside)                                                          |     8 |     2 |      0 | low      |
| D23 | Disabled linked rows still expose browser navigation                                                                                                | packages/ui/src/components/Tree/TreeRowLead.tsx:64 (TreeRowBox)                                                                              |     8 |     3 |      0 | medium   |
| D24 | A disabled tree still runs native row controls                                                                                                      | packages/ui/src/components/Tree/Tree.tsx:176 (Tree)                                                                                          |     8 |     1 |      0 | medium   |
| D25 | A row that becomes immovable during a drag is still moved                                                                                           | packages/ui/src/components/Tree/useTreeDrag.ts:173 (move)                                                                                    |     8 |     2 |      0 | medium   |
| D26 | Hover expansion can open a folder after the drop into it becomes forbidden                                                                          | packages/ui/src/components/Tree/useTreeDrag.ts:85 (useHoverExpand)                                                                           |     8 |     1 |      0 | low      |
| D27 | Dragging a selected parent can carry an immovable child away with it                                                                                | packages/ui/src/components/Tree/treeMoves.ts:59 (draggedIdsFor)                                                                              |     9 |     1 |      0 | medium   |
| D28 | A missed pointer release leaves the drag live, so rows can move to wherever the pointer reenters                                                    | packages/ui/src/components/Tree/useTreeDrag.ts:181 (rowDrag end)                                                                             |     9 |     1 |      0 | medium   |
| D29 | An active drag can commit row ids that no longer exist in the tree                                                                                  | packages/ui/src/components/Tree/useTreeDrag.ts:194 (rowDrag live)                                                                            |     9 |     3 |      0 | medium   |
| D30 | A disabled tree row leaves its own embedded controls operable                                                                                       | packages/ui/src/components/Tree/TreeRow.tsx:102 (TreeRow)                                                                                    |     9 |     1 |      0 | medium   |
| D31 | A control that claims an arrow key still moves focus out of its row                                                                                 | packages/ui/src/components/Tree/treeGridKeys.ts:18 (controlCellKey)                                                                          |    10 |     2 |      0 | medium   |
| D32 | A row tooltip stops working when its anchor is replaced under the same id                                                                           | packages/ui/src/components/Tree/RowTip.tsx:17 (RowTip)                                                                                       |    10 |     2 |      0 | low      |
| D33 | Touch scrolling can cancel row reorder before it starts                                                                                             | packages/ui/src/components/Tree/Tree.module.css:63 (row rule)                                                                                |    10 |     1 |      0 | medium   |
| D34 | Keyboard move drops a selected ancestor from the carried selection                                                                                  | packages/ui/src/components/Tree/treeKeyboardMove.ts:35 (handleMoveKey)                                                                       |    11 |     1 |      0 | low      |
| D35 | A throwing drop callback leaves the tree stuck in drag state                                                                                        | packages/ui/src/components/Tree/useTreeDrag.ts:179 (rowDrag end)                                                                             |    12 |     1 |      0 | medium   |
