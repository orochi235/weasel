# path-tools.part3: saturation

Repeated blind reviews of the area `path-tools.part3` (37 files, 3597 lines) at the frozen commit
`ca78c1c42a`, with no fixes between them, from `codex`, `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.36. `skulkr scour report path-tools.part3` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        3 |   3 |        3 |   3 |   0 |          – |      – |        – | $0.18 |    $0.06 |     0.2 |
|   2 | claude |        4 |   3 |        6 |   5 |   1 |        8.5 |    2.5 |    51.0% | $1.93 |    $0.35 |     3.7 |
|   3 | claude |        3 |   2 |        8 |   6 |   2 |       14.0 |    6.0 |    45.0% | $0.99 |    $0.39 |     3.1 |
|   4 | claude |        5 |   3 |       11 |   8 |   2 |       23.0 |   12.0 |    45.7% | $1.08 |    $0.38 |     3.5 |
|   5 | claude |        3 |   2 |       13 |  10 |   2 |       33.0 |   20.0 |    50.5% | $1.06 |    $0.40 |     3.4 |
|   6 | claude |        6 |   3 |       16 |  11 |   4 |       28.6 |   12.6 |    40.0% | $1.02 |    $0.39 |     3.4 |
|   7 | claude |        3 |   0 |       16 |   9 |   5 |       22.9 |    6.9 |    28.1% | $1.22 |    $0.47 |     4.2 |
|   8 | claude |        7 |   3 |       19 |  10 |   5 |       27.8 |    8.8 |    25.0% | $0.92 |    $0.44 |     3.2 |
|   9 | claude |        4 |   0 |       19 |  10 |   3 |       33.8 |   14.8 |    23.9% | $0.91 |    $0.49 |     3.1 |
|  10 | claude |        4 |   0 |       19 |   9 |   3 |       31.1 |   12.1 |    19.5% | $1.06 |    $0.55 |     3.4 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| all sources    | Chao2     |        10 |       19 |       10.0 |   16.0 |    45.7% |       – |
| codex × claude | Chapman   |         – |       19 |       35.0 |   16.0 |        – |       1 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                           | where                                                                        | first | codex | claude | severity |
|-----|------------------------------------------------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------|------:|------:|-------:|----------|
| D1  | Shape Builder plan cache ignores adapter identity, so a matching key in a new scene commits through the previous scene's adapter                                 | packages/path-tools/src/shapeBuilder/shapeBuilderActions.ts:25               |     1 |     1 |      0 | medium   |
| D2  | A throwing apply callback in outline session commit leaves converted text nodes and the history journal open                                                     | packages/path-tools/src/shared/outlineSession.ts:89 (commit)                 |     1 |     1 |      1 | medium   |
| D3  | sameUnder ignores command kinds, so a live warp re-opens after a path's command topology changes and can restore removed segments                                | packages/path-tools/src/warp/pathWarp.ts:124 (sameUnder)                     |     1 |     1 |      0 | medium   |
| D4  | Pin warps never use pin.drag's tuned tolerance because every pin warp starts in pin.addPin, which reads its own untuned params                                   | packages/path-tools/src/warp/useWarpTool.ts:59 (bindingsFor)                 |     2 |     0 |      4 | low      |
| D5  | A text node whose font face load rejects is retried on every move, and each retry starts another load                                                            | packages/path-tools/src/shared/outlineSession.ts:59 (convertOne)             |     2 |     0 |      6 | medium   |
| D6  | Knife: a Shift-drag with no points placed does nothing                                                                                                           | packages/path-tools/src/slice/useSliceTool.ts:36 (SLICE_BINDINGS)            |     2 |     0 |      1 | low      |
| D7  | A warp or pin begun on text does nothing when operands is not the selection, because converted text is never handed back to operands                             | packages/path-tools/src/shared/outlineSession.ts:59 (convertOne)             |     3 |     0 |      2 | medium   |
| D8  | Warp controls are laid out from the selection while the warp actions act on operands, so the handles can sit over different nodes than the ones the warp changes | packages/path-tools/src/warp/warpHandles.ts:77 (groupsOf)                    |     3 |     0 |      4 | low      |
| D9  | Snip's hover preview builds every other stroke's outline for every candidate before testing reach, making each pointer move quadratic in the scene               | packages/path-tools/src/snip/snip.ts:28 (planSnip)                           |     4 |     0 |      3 | medium   |
| D10 | Shape Builder's hover highlight goes stale while Shift is held, so a Shift-drag marquees under a still-highlighted face                                          | packages/path-tools/src/shapeBuilder/useShapeBuilderTool.ts:49 (bindings)    |     4 |     0 |      2 | low      |
| D11 | Shape Builder's drag commits with the Alt state from its last move rather than from its release                                                                  | packages/path-tools/src/shapeBuilder/shapeBuilderActions.ts:136 (drag onEnd) |     4 |     0 |      1 | low      |
| D12 | When `radiusPx` is given, a stroke-click tool's extra bindings lose their own params                                                                             | packages/path-tools/src/shared/strokeClickTool.ts:63 (useStrokeClickTool)    |     5 |     0 |      4 | low      |
| D13 | Tug's Shape field description says Shift swaps Straight and Arc, but under Eased, Shift gives Straight                                                           | packages/path-tools/src/tug/tugPath.ts:30 (TUG_PATH_PARAMS description)      |     5 |     0 |      1 | low      |
| D14 | A function-valued radiusPx rebuilds the stroke-click tool on every render                                                                                        | packages/path-tools/src/shared/strokeClickTool.ts:66 (useStrokeClickTool)    |     6 |     0 |      3 | medium   |
| D15 | The warp tools report hook names that do not exist                                                                                                               | packages/path-tools/src/warp/useWarpTool.ts:136 (useWarpTool)                |     6 |     0 |      4 | low      |
| D16 | Snip's preview of the piece goes stale while a modifier is held                                                                                                  | packages/path-tools/src/snip/useSnipTool.ts:51 (useSnipTool)                 |     6 |     0 |      1 | low      |
| D17 | A rejected face load is never caught, so it surfaces as an unhandled promise rejection                                                                           | packages/path-tools/src/shared/outlineSession.ts:65 (convertOne)             |     8 |     0 |      1 | medium   |
| D18 | Add Pin on text whose font face is still loading does nothing to the text and gives no sign of why                                                               | packages/path-tools/src/warp/warpActions.ts:241 (createAddPinAction run)     |     8 |     0 |      1 | low      |
| D19 | Shape Builder's drag never processes the release point, so it drops the faces crossed between the last move and the release                                      | packages/path-tools/src/shapeBuilder/shapeBuilderActions.ts:141 (drag onEnd) |     8 |     0 |      1 | low      |
| D20 | Shape Builder commit accepts fractional face indices and throws in merge mode on the undefined cut lookup                                                        | packages/path-tools/src/shapeBuilder/shapeBuilder.ts:66                      |     – |     0 |      0 | low      |
