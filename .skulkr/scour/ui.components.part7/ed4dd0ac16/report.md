# ui.components.part7: saturation

Repeated blind reviews of the area `ui.components.part7` (46 files, 2019 lines) at the frozen commit
`ed4dd0ac16`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.26, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.08. `skulkr scour report ui.components.part7` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.01 |    $0.01 |     0.2 |
|   2 | codex  |       19 |  19 |       20 |  20 |   0 |      115.0 |   95.0 |    90.5% | $0.33 |    $0.02 |     2.6 |
|   3 | codex  |       17 |   4 |       24 |  11 |  13 |       27.1 |    3.1 |    13.6% | $0.34 |    $0.03 |     2.7 |
|   4 | codex  |       16 |   3 |       27 |  12 |   4 |       40.5 |   13.5 |    18.5% | $0.29 |    $0.04 |     2.4 |
|   5 | codex  |       19 |   5 |       32 |  14 |   5 |       47.7 |   15.7 |    16.5% | $0.25 |    $0.04 |     2.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| all sources | Chao2     |         5 |       32 |        5.0 |   15.7 |    16.5% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                    | where                                                                                     | first | codex | severity |
|-----|-------------------------------------------------------------------------------------------|-------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Keyboard resizing fires both callbacks when clamping leaves the size unchanged.           | packages/ui/src/components/ResizeHandle/ResizeHandle.tsx:150                              |     1 |     1 | low      |
| D2  | Muted quantities still expose their visible text to screen readers                        | packages/ui/src/components/QuantityText/QuantityText.tsx:80 (QuantityText)                |     2 |     2 | medium   |
| D3  | Hanging composite quantities overlap their suffixes                                       | packages/ui/src/components/QuantityText/QuantityText.module.css:18 (.quantity[data-hang]) |     2 |     4 | medium   |
| D4  | Empty labels still occupy the label slot on curved radio groups                           | packages/ui/src/components/RadioGroup/RadioGroupAlong.tsx:47 (RadioGroupAlong)            |     2 |     4 | medium   |
| D5  | A radio value can collide with its curved group's label slot                              | packages/ui/src/components/RadioGroup/RadioGroupAlong.tsx:23 (RadioGroupAlong)            |     2 |     1 | low      |
| D6  | Recent colors miss cross-tab updates made between subscriptions                           | packages/ui/src/components/RecentColors/recentColors.ts:109 (createRecentColorsStore)     |     2 |     4 | medium   |
| D7  | An infinite recent-color limit removes the bound                                          | packages/ui/src/components/RecentColors/recentColors.ts:82 (createRecentColorsStore)      |     2 |     3 | low      |
| D8  | Persisted recent colors can break hydration                                               | packages/ui/src/components/RecentColors/RecentColorsProvider.tsx:42 (useRecentColors)     |     2 |     2 | medium   |
| D9  | Home and End can miss the resize bounds                                                   | packages/ui/src/components/ResizeHandle/ResizeHandle.tsx:150 (ResizeHandle)               |     2 |     4 | medium   |
| D10 | Escape can emit a size outside the active resize bounds                                   | packages/ui/src/components/ResizeHandle/ResizeHandle.tsx:132 (ResizeHandle)               |     2 |     4 | medium   |
| D11 | Pressing and releasing a resize handle can resize without movement                        | packages/ui/src/components/ResizeHandle/ResizeHandle.tsx:123 (ResizeHandle)               |     2 |     2 | medium   |
| D12 | Reorder handle sends pointer clicks to the keyboard activation callback                   | packages/ui/src/components/ReorderHandle/ReorderHandle.tsx:80 (ReorderHandle)             |     2 |     3 | medium   |
| D13 | Reorder handle advertises shortcuts it does not implement                                 | packages/ui/src/components/ReorderHandle/ReorderHandle.tsx:73 (ReorderHandle)             |     2 |     4 | low      |
| D14 | Recent-color providers in one page can overwrite each other's saved history               | packages/ui/src/components/RecentColors/recentColors.ts:107 (createRecentColorsStore)     |     2 |     2 | medium   |
| D15 | The ruler drops callback-ref cleanup                                                      | packages/ui/src/components/Ruler/Ruler.tsx:104 (Ruler)                                    |     2 |     3 | medium   |
| D16 | Ruler thinning can hide a real label beside an empty label                                | packages/ui/src/components/Ruler/Ruler.tsx:119 (Ruler)                                    |     2 |     3 | medium   |
| D17 | Unlabeled ticks disappear in the ruler's line style                                       | packages/ui/src/components/Ruler/Ruler.module.css:63 (.line .tick)                        |     2 |     2 | medium   |
| D18 | Ruler label collisions go stale when fonts change without a ruler resize                  | packages/ui/src/components/Ruler/Ruler.tsx:109 (Ruler)                                    |     2 |     4 | medium   |
| D19 | Scale bar rule is wider than its calibrated length with default box sizing                | packages/ui/src/components/ScaleBar/ScaleBar.module.css:10 (.rule)                        |     2 |     4 | medium   |
| D20 | End-mark labels extend outward in the ruler's line style                                  | packages/ui/src/components/Ruler/Ruler.module.css:57 (.mark[data-side='end'] .label)      |     2 |     4 | medium   |
| D21 | Session storage events can roll back the local recent-colors list.                        | packages/ui/src/components/RecentColors/recentColors.ts:100 (onStorage)                   |     3 |     1 | low      |
| D22 | A radio disabled with a reason cannot receive focus to announce that reason.              | packages/ui/src/components/RadioGroup/RadioGroup.tsx:81 (Radio)                           |     3 |     1 | medium   |
| D23 | Reordering can steal focus from an input focused by the owner.                            | packages/ui/src/components/ReorderHandle/ReorderHandle.tsx:43 (ReorderHandle)             |     3 |     1 | medium   |
| D24 | Stacked quantity text drops the value's tone.                                             | packages/ui/src/components/QuantityText/QuantityText.tsx:92 (QuantityText)                |     3 |     1 | low      |
| D25 | Hanging the first attached unit also displaces later nonattaching units.                  | packages/ui/src/components/QuantityText/QuantityText.tsx:83 (QuantityText)                |     4 |     1 | medium   |
| D26 | The radio arc story restores an old selection when its choices return.                    | packages/ui/src/components/RadioGroup/lab/RadioArcView.tsx:42 (RadioArcView)              |     4 |     1 | low      |
| D27 | Collision detection skips wrapped ruler marks.                                            | packages/ui/src/components/Ruler/Ruler.tsx:73 (thinTickLabels)                            |     4 |     1 | medium   |
| D28 | A locally disabled radio can appear enabled in a read-only group.                         | packages/ui/src/components/RadioGroup/RadioGroup.tsx:80 (Radio)                           |     5 |     1 | medium   |
| D29 | A one-color swatch can show a rainbow.                                                    | packages/ui/src/components/RampSwatch/RampSwatch.tsx:13 (RampSwatch)                      |     5 |     1 | low      |
| D30 | Pressing a resize divider does not focus it.                                              | packages/ui/src/components/ResizeHandle/ResizeHandle.tsx:136 (onPointerDown)              |     5 |     1 | medium   |
| D31 | Keyboard input during a resize drag can leave the saved and displayed sizes different.    | packages/ui/src/components/ResizeHandle/ResizeHandle.tsx:124 (onPointerDown)              |     5 |     1 | medium   |
| D32 | Stacked fraction displays are dropped inside quantity vectors.                            | packages/ui/src/components/QuantityText/QuantityText.tsx:81 (QuantityText)                |     5 |     1 | medium   |
| D33 | Sequence grids can extend beyond their container with no local scroll                     | packages/ui/src/components/Sequence/Sequence.module.css:43 (.grid)                        |     – |     0 | medium   |
| D34 | PrefsSource leaf contexts omit the unset flag when a value is missing.                    | packages/ui/src/components/PrefsSource/leafContext.ts:13 (sourceLeafContext)              |     – |     0 | low      |
| D35 | PrefsBar can display a different value from the one used by conditions.                   | packages/ui/src/components/PrefsBar/PrefsBar.tsx:173 (leafCell)                           |     – |     0 | medium   |
| D36 | Editing a mixed object field in PrefsBar can overwrite its sibling fields.                | packages/ui/src/components/PrefsBar/PrefsBar.tsx:174 (leafCell)                           |     – |     0 | medium   |
| D37 | PrefsBar fuses paired aliases even when the alias has a custom renderer.                  | packages/ui/src/components/PrefsBar/barCells.tsx:42 (barCells)                            |     – |     0 | medium   |
| D38 | PrefsBar menu edits bypass a disabled group.                                              | packages/ui/src/components/PrefsBar/barNodes.tsx:122 (barNodeChildren)                    |     – |     0 | medium   |
| D39 | A mixed flag in a PrefsBar menu appears as checked or unchecked.                          | packages/ui/src/components/PrefsBar/PrefsBar.tsx:72 (PrefsBar)                            |     – |     0 | medium   |
| D40 | PrefsBar's source allows resets that the bar conditions disable.                          | packages/ui/src/components/PrefsBar/PrefsBar.tsx:158 (barSource)                          |     – |     0 | medium   |
| D41 | A null preference displays its default while conditions still evaluate the value as null. | packages/ui/src/components/PrefsBar/PrefsBar.tsx:134 (barReader)                          |     – |     0 | medium   |
| D42 | Nested action buttons ignore the field's activeIf condition.                              | packages/ui/src/components/PrefsBar/PrefsBar.tsx:190 (leafCell)                           |     – |     0 | low      |
| D43 | Unlabeled ticks disappear in the ruler's line style                                       | packages/ui/src/components/Ruler/Ruler.module.css:63 (.line .tick)                        |     – |     0 | medium   |
| D44 | End-mark labels extend outward in the ruler's line style                                  | packages/ui/src/components/Ruler/Ruler.module.css:57 (.mark[data-side='end'] .label)      |     – |     0 | medium   |
| D45 | The ruler drops callback-ref cleanup                                                      | packages/ui/src/components/Ruler/Ruler.tsx:104 (Ruler)                                    |     – |     0 | medium   |
| D46 | Ruler thinning can hide a real label beside an empty label                                | packages/ui/src/components/Ruler/Ruler.tsx:119 (Ruler)                                    |     – |     0 | medium   |
| D47 | Ruler label collisions go stale when fonts change without a ruler resize                  | packages/ui/src/components/Ruler/Ruler.tsx:109 (Ruler)                                    |     – |     0 | medium   |
| D48 | Collision detection skips wrapped ruler marks.                                            | packages/ui/src/components/Ruler/Ruler.tsx:73 (thinTickLabels)                            |     – |     0 | medium   |
