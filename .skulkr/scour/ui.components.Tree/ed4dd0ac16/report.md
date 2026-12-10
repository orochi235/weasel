# ui.components.Tree: saturation

Repeated blind reviews of the area `ui.components.Tree` (26 files, 2103 lines) at the frozen commit
`ed4dd0ac16`, with no fixes between them, from `codex`, `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Stopped: D3 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.38. `skulkr scour report ui.components.Tree` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.23 |    $0.23 |     0.2 |
|   2 | claude |        6 |   6 |        7 |   7 |   0 |       17.5 |   10.5 |    75.0% | $1.65 |    $0.27 |     3.4 |
|   3 | claude |        6 |   3 |       10 |   7 |   3 |       15.4 |    5.4 |    37.7% | $0.92 |    $0.28 |     3.7 |
|   4 | claude |        3 |   1 |       11 |   7 |   3 |       17.1 |    6.1 |    34.0% | $1.34 |    $0.38 |     2.6 |
|   5 | claude |        2 |   1 |       12 |   7 |   4 |       16.9 |    4.9 |    30.2% | $1.03 |    $0.43 |     3.2 |
|   6 | claude |        3 |   0 |       12 |   6 |   4 |       15.8 |    3.8 |    22.6% | $0.82 |    $0.50 |     2.8 |
|   7 | claude |        5 |   0 |       12 |   5 |   3 |       15.6 |    3.6 |    16.0% | $0.80 |    $0.57 |     2.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         1 |        1 |          – |      – |        – |       – |
| claude         | Chao2     |         6 |       11 |       13.2 |    2.2 |    12.3% |       – |
| all sources    | Chao2     |         7 |       12 |        7.0 |   11.0 |    47.8% |       – |
| codex × claude | Chapman   |         – |       12 |       23.0 |   11.0 |        – |       0 |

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
| D7  | The forwarded ref is null while the tree shows its empty state                                                                                      | packages/ui/src/components/Tree/Tree.tsx:101 and :116                                                                                        |     2 |     0 |      4 | low      |
| D8  | RowTip restarts its rest timer on every render that passes a JSX `why`, because the effect depends on the `why` object's identity                   | packages/ui/src/components/Tree/RowTip.tsx:15 (useEffect deps [rowId, why])                                                                  |     3 |     0 |      2 | low      |
| D9  | Under foldBy="leading", a branch's label stops lining up with its leaves' labels when --wzl-tree-leading-size differs from the fold size            | packages/ui/src/components/Tree/Tree.module.css:147 (.leading[data-tree-twisty]) and :19 (.tree[data-fold='leading'])                        |     3 |     0 |      1 | low      |
| D10 | A press in a leaf's twisty gutter can't start a drag                                                                                                | packages/ui/src/components/Tree/useTreeDrag.ts:155 (onPointerDown); packages/ui/src/components/Tree/TreeRowLead.tsx:29                       |     3 |     0 |      1 | low      |
| D11 | When the tree becomes held mid-drag, onMove is dropped but onCopy, onLink and onDropOutside still fire                                              | packages/ui/src/components/Tree/Tree.tsx:91 (Tree → useTreeDrag options)                                                                     |     4 |     0 |      3 | low      |
| D12 | A row's blur closes the tooltip that another row opened under the pointer                                                                           | packages/ui/src/components/Tree/treeRowPointer.ts:42 (bindRowPointer → onBlur)                                                               |     5 |     0 |      1 | low      |
