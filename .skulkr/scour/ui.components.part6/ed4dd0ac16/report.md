# ui.components.part6: saturation

Repeated blind reviews of the area `ui.components.part6` (46 files, 3334 lines) at the frozen commit
`ed4dd0ac16`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.29, or 40 occasions have run.
Stopped: D59 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.18. `skulkr scour report ui.components.part6` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.01 |    $0.01 |     0.2 |
|   2 | codex  |       21 |  20 |       21 |  20 |   1 |       68.5 |   47.5 |    82.6% | $0.36 |    $0.02 |     2.7 |
|   3 | codex  |       21 |   9 |       30 |  18 |  12 |       39.0 |    9.0 |    25.7% | $0.46 |    $0.03 |     3.1 |
|   4 | codex  |       15 |   1 |       31 |  12 |  12 |       35.5 |    4.5 |    12.6% | $0.31 |    $0.04 |     2.1 |
|   5 | codex  |       21 |   5 |       36 |  15 |   7 |       48.9 |   12.9 |    15.6% | $0.47 |    $0.04 |     3.1 |
|   6 | codex  |       10 |  10 |       46 |  25 |   7 |       83.2 |   37.2 |    25.5% | $0.46 |    $0.05 |     1.7 |
|   7 | codex  |        7 |   3 |       49 |  24 |  11 |       71.4 |   22.4 |    21.9% | $0.43 |    $0.05 |     1.4 |
|   8 | codex  |       10 |   4 |       53 |  26 |   9 |       85.9 |   32.9 |    22.5% | $0.45 |    $0.06 |     1.7 |
|   9 | codex  |        6 |   1 |       54 |  26 |   9 |       87.4 |   33.4 |    21.6% | $0.42 |    $0.06 |     1.7 |
|  10 | codex  |       12 |   4 |       58 |  26 |  13 |       81.4 |   23.4 |    19.0% | $0.59 |    $0.07 |     2.5 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       22 |       30.1 |    8.1 |    19.2% |       – |
| all sources | Chao2     |        10 |       58 |       10.0 |   23.4 |    19.0% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                               | where                                                                                    | first | codex | severity |
|-----|------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | A constant data range produces nonfinite plot coordinates, which can make points or ticks disappear. | packages/ui/src/components/Plot2D/geometry.ts:38 (mapping exposed by Plot2D.tsx:173)     |     1 |     3 | medium   |
| D2  | Translucent paint swatches lose the transparency checker.                                            | packages/ui/src/components/PaintField/PaintField.tsx:95 (PaintField)                     |     2 |     4 | medium   |
| D3  | Restricting a paint family can still restore an excluded kind.                                       | packages/ui/src/components/PaintInput/PaintInput.tsx:183 (PaintInput)                    |     2 |     1 | medium   |
| D4  | Switching into a gradient family drops the source stops.                                             | packages/ui/src/components/PaintInput/PaintInput.tsx:188 (PaintInput)                    |     2 |     2 | medium   |
| D5  | Picking another pattern drops the origin and coordinate units.                                       | packages/ui/src/components/PatternPicker/PatternPicker.tsx:114 (carried)                 |     2 |     4 | medium   |
| D6  | The image swatch crops wide and tall images.                                                         | packages/ui/src/components/PatternPicker/PatternPicker.module.css:43 (.imageSwatch)      |     2 |     1 | low      |
| D7  | Resizing an image pattern can turn it into a square.                                                 | packages/ui/src/components/PatternPicker/PatternPicker.tsx:256 (imageSize)               |     2 |     3 | medium   |
| D8  | Plot pointer coordinates are wrong under CSS rotation or nonuniform scaling.                         | packages/ui/src/components/Plot2D/Plot2D.tsx:160 (Plot2D)                                |     2 |     4 | medium   |
| D9  | Infinite grid divisions lock the render.                                                             | packages/ui/src/components/Plot2D/PlotFrame.tsx:12 (PlotGrid)                            |     2 |     4 | medium   |
| D10 | Descending explicit ticks pass a negative distance to formatters.                                    | packages/ui/src/components/Plot2D/PlotTicks.tsx:36 (resolveTicks)                        |     2 |     2 | low      |
| D11 | Inside y tick labels stay aligned to their old widths after a theme change.                          | packages/ui/src/components/Plot2D/PlotTicks.tsx:71 (useLabelWidth)                       |     2 |     3 | low      |
| D12 | A discarded Popover render can leave an overlay frame in the DOM.                                    | packages/ui/src/components/Popover/Popover.tsx:38 (Popover)                              |     2 |     2 | low      |
| D13 | A custom Powerline segment with an inline edge profile can cause an update loop.                     | packages/ui/src/components/Powerline/slot.ts:43 (usePowerlineSegment)                    |     2 |     4 | medium   |
| D14 | Powerline retains its largest-ever cap array after segments leave.                                   | packages/ui/src/components/Powerline/Powerline.tsx:52 (Powerline)                        |     2 |     1 | low      |
| D15 | PrefsBar can display a different value from the one used by conditions.                              | packages/ui/src/components/PrefsBar/PrefsBar.tsx:173 (leafCell)                          |     2 |     4 | medium   |
| D16 | Editing a mixed object field in PrefsBar can overwrite its sibling fields.                           | packages/ui/src/components/PrefsBar/PrefsBar.tsx:174 (leafCell)                          |     2 |     2 | medium   |
| D17 | PrefsBar fuses paired aliases even when the alias has a custom renderer.                             | packages/ui/src/components/PrefsBar/barCells.tsx:42 (barCells)                           |     2 |     3 | medium   |
| D18 | PrefsBar menu edits bypass a disabled group.                                                         | packages/ui/src/components/PrefsBar/barNodes.tsx:122 (barNodeChildren)                   |     2 |     4 | medium   |
| D19 | Clicking an already-selected tile resets its custom design.                                          | packages/ui/src/components/PatternPicker/PatternPicker.tsx:150 (pick)                    |     2 |     3 | medium   |
| D20 | A disabled PaintField can be announced as enabled.                                                   | packages/ui/src/components/PaintField/PaintField.tsx:88 (PaintField)                     |     2 |     1 | medium   |
| D21 | The all-caps Powerline story omits concave chevron.                                                  | packages/ui/src/components/Powerline/Powerline.stories.tsx:42 (EveryCapInOneRow)         |     2 |     1 | low      |
| D22 | A NaN subject puts PaintInput in a render loop.                                                      | packages/ui/src/components/PaintInput/PaintInput.tsx:148 (PaintInput)                    |     3 |     1 | low      |
| D23 | The Pattern segment can write a paint kind excluded by the kinds filter.                             | packages/ui/src/components/PaintInput/PaintInput.tsx:305 (PaintBody)                     |     3 |     2 | medium   |
| D24 | An image upload can overwrite another subject's paint if it completes after the subject changes.     | packages/ui/src/components/PatternPicker/PatternPicker.tsx:161 (upload)                  |     3 |     3 | medium   |
| D25 | Plot2D forwards inert as a boolean, which React 18 drops.                                            | packages/ui/src/components/Plot2D/Plot2D.tsx:130 (Plot2D)                                |     3 |     1 | medium   |
| D26 | A plot's y-label column can stay unmeasured after the plot becomes visible.                          | packages/ui/src/components/Plot2D/PlotTicks.tsx:56 (useLabelWidth)                       |     3 |     1 | low      |
| D27 | Popover uses different coordinate spaces for the caller-supplied boundary and the positioned frame.  | packages/ui/src/components/Popover/Popover.tsx:56 (Popover)                              |     3 |     1 | medium   |
| D28 | A mixed flag in a PrefsBar menu appears as checked or unchecked.                                     | packages/ui/src/components/PrefsBar/PrefsBar.tsx:72 (PrefsBar)                           |     3 |     2 | medium   |
| D29 | PrefsBar's source allows resets that the bar conditions disable.                                     | packages/ui/src/components/PrefsBar/PrefsBar.tsx:158 (barSource)                         |     3 |     2 | medium   |
| D30 | Changing only a solid paint's RGB can round its existing opacity to zero.                            | packages/ui/src/components/PaintInput/PaintInput.tsx:320 (PaintBody)                     |     3 |     3 | medium   |
| D31 | PrefsSource leaf contexts omit the unset flag when a value is missing.                               | packages/ui/src/components/PrefsSource/leafContext.ts:13 (sourceLeafContext)             |     4 |     1 | low      |
| D32 | Replacing an active portal frame leaves the popover targeting a detached node.                       | packages/ui/src/components/Popover/Popover.tsx:38 (Popover)                              |     5 |     1 | low      |
| D33 | A null preference displays its default while conditions still evaluate the value as null.            | packages/ui/src/components/PrefsBar/PrefsBar.tsx:134 (barReader)                         |     5 |     1 | medium   |
| D34 | Nested action buttons ignore the field's activeIf condition.                                         | packages/ui/src/components/PrefsBar/PrefsBar.tsx:190 (leafCell)                          |     5 |     1 | low      |
| D35 | Recent colors omit the opacity of the applied solid paint.                                           | packages/ui/src/components/PaintInput/PaintInput.tsx:242 (appliedColor)                  |     5 |     1 | low      |
| D36 | Built-in tile paints have no preview in the closed paint field.                                      | packages/ui/src/components/PaintField/PaintField.tsx:77 (PaintField)                     |     5 |     1 | low      |
| D37 | A tab removed during rename reopens its rename editor and takes focus when it returns.               | packages/ui/src/components/PageTabs/usePageTabs.tsx:46                                   |     – |     0 | medium   |
| D38 | PageTabs interprets distant presses on the same tab as a double press.                               | packages/ui/src/components/PageTabs/usePageTabs.tsx:60 (usePageTabs)                     |     – |     0 | low      |
| D39 | PageTabs reports a move for a page deleted during its drag.                                          | packages/ui/src/components/PageTabs/usePageTabs.tsx:80 (usePageTabs)                     |     – |     0 | medium   |
| D40 | Alt+arrow reorders in the wrong direction on a reversed curved track.                                | packages/ui/src/components/PageTabs/usePageTabs.tsx:158 (createKeyCapture)               |     – |     0 | low      |
| D41 | A held tab strip can resume a stale reorder when the hold is lifted.                                 | packages/ui/src/components/PageTabs/usePageTabs.tsx:79 (usePageTabs)                     |     – |     0 | low      |
| D42 | Holding Enter repeatedly activates the tab.                                                          | packages/ui/src/components/PageTabs/usePageTabs.tsx:162 (createKeyCapture)               |     – |     0 | low      |
| D43 | Enter in the page rename field can submit an enclosing form.                                         | packages/ui/src/components/PageTabs/RenameField.tsx:37 (RenameField)                     |     – |     0 | medium   |
| D44 | Confirming an unchanged page name can rename it.                                                     | packages/ui/src/components/PageTabs/RenameField.tsx:19 (RenameField)                     |     – |     0 | low      |
| D45 | Dragging to select text in a page name can scroll the curved tab strip.                              | packages/ui/src/components/PageTabs/PageTabsAlong.tsx:48 (PageTabsAlong)                 |     – |     0 | medium   |
| D46 | The navigation-only story cannot switch pages.                                                       | packages/ui/src/components/PageTabs/PageTabs.stories.tsx:51 (NavigateOnly)               |     – |     0 | low      |
| D47 | Curved PageTabs reorder jumps across the seam of a closed track.                                     | packages/ui/src/components/PageTabs/PageTabsAlong.tsx:42 (PageTabsAlong)                 |     – |     0 | medium   |
| D48 | PrefsBar can display a different value from the one used by conditions.                              | packages/ui/src/components/PrefsBar/PrefsBar.tsx:173 (leafCell)                          |     – |     0 | medium   |
| D49 | Editing a mixed object field in PrefsBar can overwrite its sibling fields.                           | packages/ui/src/components/PrefsBar/PrefsBar.tsx:174 (leafCell)                          |     – |     0 | medium   |
| D50 | PrefsBar fuses paired aliases even when the alias has a custom renderer.                             | packages/ui/src/components/PrefsBar/barCells.tsx:42 (barCells)                           |     – |     0 | medium   |
| D51 | PrefsBar menu edits bypass a disabled group.                                                         | packages/ui/src/components/PrefsBar/barNodes.tsx:122 (barNodeChildren)                   |     – |     0 | medium   |
| D52 | A mixed flag in a PrefsBar menu appears as checked or unchecked.                                     | packages/ui/src/components/PrefsBar/PrefsBar.tsx:72 (PrefsBar)                           |     – |     0 | medium   |
| D53 | PrefsBar's source allows resets that the bar conditions disable.                                     | packages/ui/src/components/PrefsBar/PrefsBar.tsx:158 (barSource)                         |     – |     0 | medium   |
| D54 | A null preference displays its default while conditions still evaluate the value as null.            | packages/ui/src/components/PrefsBar/PrefsBar.tsx:134 (barReader)                         |     – |     0 | medium   |
| D55 | Nested action buttons ignore the field's activeIf condition.                                         | packages/ui/src/components/PrefsBar/PrefsBar.tsx:190 (leafCell)                          |     – |     0 | low      |
| D56 | Dragging to select text in a page name can scroll the curved tab strip.                              | packages/ui/src/components/PageTabs/PageTabsAlong.tsx:48 (PageTabsAlong)                 |     – |     0 | medium   |
| D57 | Curved PageTabs reorder jumps across the seam of a closed track.                                     | packages/ui/src/components/PageTabs/PageTabsAlong.tsx:42 (PageTabsAlong)                 |     – |     0 | medium   |
| D58 | Wheel scrolling during a curved tab drag leaves the drop preview at the old destination.             | packages/ui/src/components/PageTabs/PageTabsAlong.tsx:53 (PageTabsAlong)                 |     – |     0 | medium   |
| D59 | A pending image upload survives a change between numeric and string subject IDs                      | packages/ui/src/components/PaintInput/PaintInput.tsx:326 (PaintBody)                     |     6 |     5 | medium   |
| D60 | Entering a hex color can silently change its alpha                                                   | packages/ui/src/components/PaintInput/PaintInput.tsx:45 (solidFromField)                 |     6 |     2 | low      |
| D61 | The paint field cannot associate an open editor with the current selection                           | packages/ui/src/components/PaintField/PaintEditorPopover.tsx:8 (PaintEditorPopoverProps) |     6 |     1 | medium   |
| D62 | A pending image upload can commit after the image kind is removed                                    | packages/ui/src/components/PatternPicker/PatternPicker.tsx:172 (PatternPicker)           |     6 |     5 | medium   |
| D63 | Resizing an animated image freezes it                                                                | packages/ui/src/components/PatternPicker/readImageFile.ts:77 (readImageFile)             |     6 |     2 | low      |
| D64 | An inert plot still exposes its focusable SVG marks                                                  | packages/ui/src/components/Plot2D/Plot2D.tsx:175 (Plot2D)                                |     6 |     2 | medium   |
| D65 | The next Powerline segment keeps its old edge when a custom profile changes                          | packages/ui/src/components/Powerline/slot.ts:52 (usePowerlineSegment)                    |     6 |     5 | medium   |
| D66 | A dotted object override can display a different value from what its condition reads                 | packages/ui/src/components/PrefsBar/barValues.ts:9 (valueAt)                             |     6 |     4 | medium   |
| D67 | Resetting an alias can bypass the bar's disabled state                                               | packages/ui/src/components/PrefsBar/PrefsBar.tsx:71 (PrefsBar)                           |     6 |     1 | medium   |
| D68 | Opening a rename field can recapture a page after renaming was disabled and reenabled                | packages/ui/src/components/PageTabs/usePageTabs.tsx:81 (usePageTabs)                     |     6 |     1 | low      |
| D69 | A custom image extent can light a size preset that was not selected.                                 | packages/ui/src/components/PatternPicker/PatternPicker.tsx:239 (PatternPicker)           |     7 |     1 | low      |
| D70 | Plot2D's theme defaults on its root shadow inherited plot-specific colors.                           | packages/ui/src/components/Plot2D/Plot2D.module.css:5 (root)                             |     7 |     1 | low      |
| D71 | Dotted updates under a list turn the list into a plain object for condition reads.                   | packages/ui/src/components/PrefsBar/barValues.ts:32 (nestedValues)                       |     7 |     3 | medium   |
| D72 | A restricted gradient family can light a segment that cannot select any permitted member.            | packages/ui/src/components/PaintInput/PaintInput.tsx:168 (PaintInput)                    |     8 |     1 | medium   |
| D73 | Clicks made while editing is held can start a rename after the hold lifts.                           | packages/ui/src/components/PageTabs/usePageTabs.tsx:75 (usePageTabs)                     |     8 |     2 | low      |
| D74 | The solid editor truncates supported CSS colors.                                                     | packages/ui/src/components/PaintInput/PaintInput.tsx:30 (solidHex8)                      |     8 |     2 | medium   |
| D75 | A selected tile previews the seed instead of its current design.                                     | packages/ui/src/components/PatternPicker/PatternPicker.tsx:188 (PatternPicker)           |     8 |     1 | low      |
| D76 | Inside and outside y tick labels align in the wrong direction in RTL                                 | packages/ui/src/components/Plot2D/PlotTicks.tsx:115 (labelPlace)                         |     9 |     2 | medium   |
| D77 | Image paint previews stay opaque when the image paint's opacity is lowered.                          | packages/ui/src/components/PaintInput/paintSwatch.ts:26 (paintSwatchStyle)               |    10 |     1 | medium   |
| D78 | A PageTabs press that is temporarily held can still turn into a reorder.                             | packages/ui/src/components/PageTabs/usePageTabs.tsx:103 (usePageTabs)                    |    10 |     1 | medium   |
| D79 | A Powerline segment uses the wrong neighbor's cap in right-to-left layout.                           | packages/ui/src/components/Powerline/slot.ts:62 (usePowerlineSegment)                    |    10 |     1 | medium   |
| D80 | A pending image upload survives a hold that interrupts the edit and can still commit.                | packages/ui/src/components/PatternPicker/PatternPicker.tsx:172 (PatternPicker)           |    10 |     1 | medium   |
