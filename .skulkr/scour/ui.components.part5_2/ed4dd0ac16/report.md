# ui.components.part5_2: saturation

Repeated blind reviews of the area `ui.components.part5_2` (18 files, 1215 lines) at the frozen commit
`ed4dd0ac16`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.26, or 40 occasions have run.
Stopped: D28 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.30. `skulkr scour report ui.components.part5_2` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.01 |    $0.01 |     0.1 |
|   2 | codex  |       13 |  12 |       13 |  12 |   1 |       29.5 |   16.5 |    73.5% | $0.35 |    $0.03 |     2.4 |
|   3 | codex  |       12 |   2 |       15 |   5 |   9 |       15.9 |    0.9 |     6.9% | $0.32 |    $0.05 |     2.0 |
|   4 | codex  |       14 |   3 |       18 |   6 |   3 |       22.5 |    4.5 |    11.3% | $0.33 |    $0.06 |     3.6 |
|   5 | codex  |       15 |   4 |       22 |   7 |   6 |       25.3 |    3.3 |     8.8% | $0.32 |    $0.06 |     2.3 |
|   6 | codex  |        4 |   4 |       26 |  11 |   6 |       34.4 |    8.4 |    15.0% | $0.40 |    $0.07 |     1.6 |
|   7 | codex  |        3 |   1 |       27 |  11 |   6 |       35.6 |    8.6 |    14.8% | $0.44 |    $0.08 |     1.8 |
|   8 | codex  |        5 |   4 |       31 |  14 |   7 |       43.3 |   12.3 |    18.0% | $0.39 |    $0.08 |     1.6 |
|   9 | codex  |        6 |   3 |       34 |  14 |  10 |       42.7 |    8.7 |    16.1% | $0.42 |    $0.09 |     1.8 |
|  10 | codex  |        4 |   1 |       35 |  13 |  11 |       41.9 |    6.9 |    14.0% | $0.40 |    $0.10 |     1.5 |
|  11 | codex  |        7 |   3 |       38 |  16 |   7 |       54.6 |   16.6 |    17.3% | $0.48 |    $0.10 |     2.4 |
|  12 | codex  |        6 |   1 |       39 |  15 |   9 |       50.5 |   11.5 |    14.9% | $0.50 |    $0.11 |     2.0 |
|  13 | codex  |        6 |   2 |       41 |  16 |   8 |       55.8 |   14.8 |    15.2% | $0.44 |    $0.12 |     1.9 |
|  14 | codex  |        5 |   1 |       42 |  17 |   6 |       64.4 |   22.4 |    15.8% | $0.42 |    $0.12 |     1.8 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         9 |       22 |       51.3 |   29.3 |    25.6% |       – |
| all sources | Chao2     |        14 |       42 |       14.0 |   22.4 |    15.8% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                            | where                                                                                                      | first | codex | severity |
|-----|---------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | A tab removed during rename reopens its rename editor and takes focus when it returns.            | packages/ui/src/components/PageTabs/usePageTabs.tsx:46                                                     |     1 |     5 | medium   |
| D2  | MenuButton discards callback ref cleanup.                                                         | packages/ui/src/components/MenuButton/MenuButton.tsx:85 (MenuButton)                                       |     2 |     4 | low      |
| D3  | Removing a mesh patch during a corner drag leaves a handle that can throw.                        | packages/ui/src/components/MeshEditor/MeshHandles.tsx:64 (MeshHandles)                                     |     2 |     4 | medium   |
| D4  | Ending one touch unfreezes mesh handle groups while another touch still drags.                    | packages/ui/src/components/MeshEditor/MeshHandles.tsx:68 (MeshHandles)                                     |     2 |     4 | medium   |
| D5  | MenuButton removes the trigger from the tab order when it is disabled for a reason.               | packages/ui/src/components/MenuButton/MenuButton.tsx:120 (MenuButton)                                      |     2 |     1 | medium   |
| D6  | An open MenuButton still runs actions after it becomes disabled.                                  | packages/ui/src/components/MenuButton/MenuButton.tsx:133 (MenuButton)                                      |     2 |     4 | medium   |
| D7  | MeshEditor leaves the patch swatch at the committed color during a commit-only drag.              | packages/ui/src/components/MeshEditor/MeshEditor.tsx:72 (MeshEditor)                                       |     2 |     2 | medium   |
| D8  | OpacityRange loses the exact starting alpha when a caller normalizes previews.                    | packages/ui/src/components/OpacityRange/OpacityRange.tsx:32 (OpacityRange)                                 |     2 |     4 | medium   |
| D9  | A disabled opacity slider retains a visible thumb outline in beveled themes.                      | packages/ui/src/components/OpacityRange/OpacityRange.module.css:27 (disabled thumb rules)                  |     2 |     4 | low      |
| D10 | PageTabs interprets distant presses on the same tab as a double press.                            | packages/ui/src/components/PageTabs/usePageTabs.tsx:60 (usePageTabs)                                       |     2 |     2 | low      |
| D11 | PageTabs reports a move for a page deleted during its drag.                                       | packages/ui/src/components/PageTabs/usePageTabs.tsx:80 (usePageTabs)                                       |     2 |     4 | medium   |
| D12 | Enter in the page rename field can submit an enclosing form.                                      | packages/ui/src/components/PageTabs/RenameField.tsx:37 (RenameField)                                       |     2 |     2 | medium   |
| D13 | Confirming an unchanged page name can rename it.                                                  | packages/ui/src/components/PageTabs/RenameField.tsx:19 (RenameField)                                       |     2 |     4 | low      |
| D14 | Dragging to select text in a page name can scroll the curved tab strip.                           | packages/ui/src/components/PageTabs/PageTabsAlong.tsx:48 (PageTabsAlong)                                   |     3 |     2 | medium   |
| D15 | The navigation-only story cannot switch pages.                                                    | packages/ui/src/components/PageTabs/PageTabs.stories.tsx:51 (NavigateOnly)                                 |     3 |     2 | low      |
| D16 | Returning the opacity slider to its starting position leaves preview transactions open.           | packages/ui/src/components/OpacityRange/OpacityRange.tsx:38 (OpacityRange)                                 |     4 |     1 | medium   |
| D17 | Curved PageTabs reorder jumps across the seam of a closed track.                                  | packages/ui/src/components/PageTabs/PageTabsAlong.tsx:42 (PageTabsAlong)                                   |     4 |     3 | medium   |
| D18 | Alt+arrow reorders in the wrong direction on a reversed curved track.                             | packages/ui/src/components/PageTabs/usePageTabs.tsx:158 (createKeyCapture)                                 |     4 |     4 | medium   |
| D19 | A disabled opacity slider retains its accent fill.                                                | packages/ui/src/components/OpacityRange/OpacityRange.module.css:19 (disabled range rules)                  |     5 |     1 | low      |
| D20 | A held tab strip can resume a stale reorder when the hold is lifted.                              | packages/ui/src/components/PageTabs/usePageTabs.tsx:79 (usePageTabs)                                       |     5 |     1 | low      |
| D21 | Holding Enter repeatedly activates the tab.                                                       | packages/ui/src/components/PageTabs/usePageTabs.tsx:162 (createKeyCapture)                                 |     5 |     1 | low      |
| D22 | Canceling a corner opacity edit can change the starting paint's stored color.                     | packages/ui/src/components/MeshEditor/MeshEditor.tsx:82 (MeshEditor)                                       |     5 |     1 | low      |
| D23 | Dragging to select text in a page name can scroll the curved tab strip.                           | packages/ui/src/components/PageTabs/PageTabsAlong.tsx:48 (PageTabsAlong)                                   |     – |     0 | medium   |
| D24 | The navigation-only story cannot switch pages.                                                    | packages/ui/src/components/PageTabs/PageTabs.stories.tsx:51 (NavigateOnly)                                 |     – |     0 | low      |
| D25 | Curved PageTabs reorder jumps across the seam of a closed track.                                  | packages/ui/src/components/PageTabs/PageTabsAlong.tsx:42 (PageTabsAlong)                                   |     – |     0 | medium   |
| D26 | A corner drag can write an edge control into the wrong point after a patch changes type mid-drag. | packages/ui/src/components/MeshEditor/MeshHandles.tsx:126 (handleEdit)                                     |     6 |     3 | medium   |
| D27 | The patch swatch overstates mesh opacity.                                                         | packages/ui/src/components/MeshEditor/MeshEditor.tsx:167 (previewOf)                                       |     6 |     3 | medium   |
| D28 | The horizontal scrollport clips the selected page marker at the strip border.                     | packages/ui/src/components/PageTabs/PageTabs.module.css:21 (.strip .list)                                  |     6 |     5 | low      |
| D29 | Switching the enclosing track between straight and curved drops tab focus.                        | packages/ui/src/components/PageTabs/PageTabs.tsx:49 (PageTabs)                                             |     6 |     3 | medium   |
| D30 | Changing blend space leaves every mesh swatch unchanged                                           | packages/ui/src/components/MeshEditor/MeshEditor.tsx:167 (previewOf)                                       |     7 |     3 | medium   |
| D31 | Dragging a merged mesh handle back to its start can still change the mesh.                        | packages/ui/src/components/MeshEditor/MeshHandles.tsx:126 (handleEdit)                                     |     8 |     3 | medium   |
| D32 | Removing the dragged mesh patch mid-drag can redirect the edit to a surviving patch.              | packages/ui/src/components/MeshEditor/MeshHandles.tsx:113 (handleEdit)                                     |     8 |     4 | medium   |
| D33 | An open MenuButton can invoke a row after the caller disables that row.                           | packages/ui/src/components/MenuButton/MenuButton.tsx:96 (MenuButton)                                       |     8 |     5 | medium   |
| D34 | A read-only opacity slider keeps the visual affordance of an editable one.                        | packages/ui/src/components/OpacityRange/OpacityRange.module.css:19 (.range:is(:disabled, [data-disabled])) |     8 |     1 | low      |
| D35 | Adding a mesh patch during a drag leaves new seam points outside the edit.                        | packages/ui/src/components/MeshEditor/MeshHandles.tsx:67 (MeshHandles)                                     |     9 |     1 | low      |
| D36 | A held menu trigger still evaluates its entries factory.                                          | packages/ui/src/components/MenuButton/MenuButton.tsx:131 (MenuButton)                                      |     9 |     1 | low      |
| D37 | A straight page tab's drop mark replaces its keyboard focus ring.                                 | packages/ui/src/components/PageTabs/PageTabs.module.css:51 (dropBefore and dropAfter)                      |     9 |     1 | low      |
| D38 | Straight page tabs compute drag destinations backward in RTL.                                     | packages/ui/src/components/PageTabs/PageTabs.tsx:53 (PageTabsLine)                                         |    10 |     1 | medium   |
| D39 | Completed drags keep the old mesh's handle groups alive.                                          | packages/ui/src/components/MeshEditor/MeshHandles.tsx:101 (MeshHandles)                                    |    11 |     1 | low      |
| D40 | Opening a mesh with a missing patch list crashes its color editor.                                | packages/ui/src/components/MeshEditor/MeshEditor.tsx:128 (MeshEditor)                                      |    11 |     2 | medium   |
| D41 | The opacity draft hides an authoritative update that falls in the same percent bucket.            | packages/ui/src/components/OpacityRange/OpacityRange.tsx:28 (percentPart)                                  |    11 |     1 | low      |
| D42 | Straight page tabs lose their drop marker in forced colors.                                       | packages/ui/src/components/PageTabs/PageTabs.module.css:51 (.dropBefore and .dropAfter)                    |    12 |     1 | low      |
| D43 | Wheel scrolling during a curved tab drag leaves the drop preview at the old destination.          | packages/ui/src/components/PageTabs/PageTabsAlong.tsx:53 (PageTabsAlong)                                   |    13 |     1 | medium   |
| D44 | Appending an unrelated mesh patch can leave a canceled corner preview in the paint.               | packages/ui/src/components/MeshEditor/MeshEditor.tsx:30 (cornerPart)                                       |    13 |     1 | medium   |
| D45 | Changing a mesh patch from Coons to tensor during a drag leaves the new interior control behind.  | packages/ui/src/components/MeshEditor/MeshHandles.tsx:113 (handleEdit)                                     |    14 |     1 | medium   |
