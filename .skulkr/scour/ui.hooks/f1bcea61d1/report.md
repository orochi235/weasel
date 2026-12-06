# ui.part2: saturation

Repeated blind reviews of the area `ui.part2` (27 files, 1928 lines) at the frozen commit
`f1bcea61d1`, with no fixes between them, from `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.19, or 40 occasions have run.
Stopped: D2 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.76. `skulkr scour report ui.part2` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | claude |        4 |   4 |        4 |   4 |   0 |          – |      – |        – | $1.09 |    $0.27 |     2.5 |
|   2 | claude |        1 |   1 |        5 |   5 |   0 |       10.0 |    5.0 |    66.7% | $0.79 |    $0.37 |     1.9 |
|   3 | claude |        3 |   1 |        6 |   4 |   2 |        8.7 |    2.7 |    33.3% | $0.85 |    $0.45 |     2.6 |
|   4 | claude |        4 |   1 |        7 |   3 |   3 |        8.1 |    1.1 |    15.0% | $0.55 |    $0.47 |     1.8 |
|   5 | claude |        2 |   1 |        8 |   4 |   3 |       10.1 |    2.1 |    20.8% | $1.08 |    $0.54 |     3.5 |
|   6 | claude |        4 |   2 |       10 |   6 |   1 |       16.3 |    6.3 |    31.3% | $0.64 |    $0.50 |     1.9 |
|   7 | claude |        4 |   2 |       12 |   7 |   2 |       22.5 |   10.5 |    29.1% | $0.70 |    $0.47 |     2.4 |
|   8 | claude |        4 |   1 |       13 |   8 |   1 |       25.3 |   12.3 |    29.7% | $0.58 |    $0.48 |     1.7 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| claude      | Chao2     |         8 |       13 |       25.3 |   12.3 |    29.7% |       – |
| all sources | Chao2     |         8 |       13 |        8.0 |   12.3 |    29.7% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                  | where                                                                                                    | first | claude | severity |
|-----|-----------------------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------------------------------------|------:|-------:|----------|
| D1  | walkControls takes Left/Right away from a text field, slider or select inside a row's control cell                                      | packages/ui/src/rowControls.ts:27 (walkControls)                                                         |     1 |      2 | medium   |
| D2  | useDebouncedText keeps showing text the owner refused, because the reset effect only runs when `value` changes                          | packages/ui/src/useDebouncedText.ts:31 (settle) / :35 (value effect)                                     |     1 |      5 | medium   |
| D3  | wrapLine re-measures every row for every row on each pointer move: quadratic layout reads during a drag                                 | packages/ui/src/wrapLine.ts:38 (wrapLine row)                                                            |     1 |      4 | low      |
| D4  | useScrollSpy's ResizeObserver misses sections that mount after the effect ran                                                           | packages/ui/src/useScrollSpy.ts:124 (useScrollSpy effect)                                                |     1 |      4 | low      |
| D5  | Typeahead moves focus without calling onReach or setting the anchor, so a selection-follows-focus Tree does not select the row typed to | packages/ui/src/useRowNavigation.ts:160 (rowKeyHandler → typeAhead)                                      |     2 |      3 | medium   |
| D6  | focusLater's expiry runs on a bare requestAnimationFrame, which never fires in a hidden tab, so a later unrelated render steals focus   | packages/ui/src/useRowNavigation.ts:115 (useRowNavigation → focusLater)                                  |     3 |      1 | low      |
| D7  | mountThemed's unmount runs RTL's global cleanup, which tears down every mounted fixture rather than just its own                        | packages/ui/src/themes/testing/mountThemed.tsx:56 (unmount)                                              |     4 |      1 | low      |
| D8  | useRemovedRowFocus drops focus when a reorder moves the focused row instead of remounting it                                            | packages/ui/src/useRemovedRowFocus.ts:64 (useRemovedRowFocus, layout effect)                             |     5 |      1 | medium   |
| D9  | useRemovedRowFocus can steal focus on a later, unrelated render                                                                         | packages/ui/src/useRemovedRowFocus.ts:52 (rowRef) / :59 (layout effect)                                  |     6 |      1 | low      |
| D10 | A reorder drag computes its drop target from the segment and index captured at press, not the row's current position                    | packages/ui/src/useReorderDragList.ts:246 (onPointerDownRow → onEnd / liveTarget via computeTargetIndex) |     6 |      1 | low      |
| D11 | The range anchor keeps pointing at a row after that row is deleted                                                                      | packages/ui/src/useRowNavigation.ts:150 (onFocus)                                                        |     7 |      1 | medium   |
| D12 | When scrollTo targets a section near the end, a different section is marked active once the scroll settles                              | packages/ui/src/useScrollSpy.ts:157 (scrollTo's release → measure) with pickActiveSection:38             |     7 |      1 | low      |
| D13 | The roving tab stop is not moved off an item hidden by a class or style change, leaving it on an unreachable item                       | packages/ui/src/useRovingTabIndex.ts:122 (listen)                                                        |     8 |      1 | low      |
