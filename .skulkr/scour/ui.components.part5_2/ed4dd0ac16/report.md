# ui.components.part5_2: saturation

Repeated blind reviews of the area `ui.components.part5_2` (21 files, 1215 lines) at the frozen commit
`ed4dd0ac16`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.48, or 40 occasions have run.
Stopped: D1 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.19. `skulkr scour report ui.components.part5_2` rewrites this file from the ledger.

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

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       22 |       25.3 |    3.3 |     8.8% |       – |
| all sources | Chao2     |         5 |       22 |        5.0 |    3.3 |     8.8% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                  | where                                                                                     | first | codex | severity |
|-----|-----------------------------------------------------------------------------------------|-------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | A tab removed during rename reopens its rename editor and takes focus when it returns.  | packages/ui/src/components/PageTabs/usePageTabs.tsx:46                                    |     1 |     5 | medium   |
| D2  | MenuButton discards callback ref cleanup.                                               | packages/ui/src/components/MenuButton/MenuButton.tsx:85 (MenuButton)                      |     2 |     4 | low      |
| D3  | Removing a mesh patch during a corner drag leaves a handle that can throw.              | packages/ui/src/components/MeshEditor/MeshHandles.tsx:64 (MeshHandles)                    |     2 |     4 | medium   |
| D4  | Ending one touch unfreezes mesh handle groups while another touch still drags.          | packages/ui/src/components/MeshEditor/MeshHandles.tsx:68 (MeshHandles)                    |     2 |     4 | medium   |
| D5  | MenuButton removes the trigger from the tab order when it is disabled for a reason.     | packages/ui/src/components/MenuButton/MenuButton.tsx:120 (MenuButton)                     |     2 |     1 | medium   |
| D6  | An open MenuButton still runs actions after it becomes disabled.                        | packages/ui/src/components/MenuButton/MenuButton.tsx:133 (MenuButton)                     |     2 |     4 | medium   |
| D7  | MeshEditor leaves the patch swatch at the committed color during a commit-only drag.    | packages/ui/src/components/MeshEditor/MeshEditor.tsx:72 (MeshEditor)                      |     2 |     2 | medium   |
| D8  | OpacityRange loses the exact starting alpha when a caller normalizes previews.          | packages/ui/src/components/OpacityRange/OpacityRange.tsx:32 (OpacityRange)                |     2 |     4 | medium   |
| D9  | A disabled opacity slider retains a visible thumb outline in beveled themes.            | packages/ui/src/components/OpacityRange/OpacityRange.module.css:27 (disabled thumb rules) |     2 |     4 | low      |
| D10 | PageTabs interprets distant presses on the same tab as a double press.                  | packages/ui/src/components/PageTabs/usePageTabs.tsx:60 (usePageTabs)                      |     2 |     2 | low      |
| D11 | PageTabs reports a move for a page deleted during its drag.                             | packages/ui/src/components/PageTabs/usePageTabs.tsx:80 (usePageTabs)                      |     2 |     4 | medium   |
| D12 | Enter in the page rename field can submit an enclosing form.                            | packages/ui/src/components/PageTabs/RenameField.tsx:37 (RenameField)                      |     2 |     2 | medium   |
| D13 | Confirming an unchanged page name can rename it.                                        | packages/ui/src/components/PageTabs/RenameField.tsx:19 (RenameField)                      |     2 |     4 | low      |
| D14 | Dragging to select text in a page name can scroll the curved tab strip.                 | packages/ui/src/components/PageTabs/PageTabsAlong.tsx:48 (PageTabsAlong)                  |     3 |     2 | medium   |
| D15 | The navigation-only story cannot switch pages.                                          | packages/ui/src/components/PageTabs/PageTabs.stories.tsx:51 (NavigateOnly)                |     3 |     2 | low      |
| D16 | Returning the opacity slider to its starting position leaves preview transactions open. | packages/ui/src/components/OpacityRange/OpacityRange.tsx:38 (OpacityRange)                |     4 |     1 | medium   |
| D17 | Curved PageTabs reorder jumps across the seam of a closed track.                        | packages/ui/src/components/PageTabs/PageTabsAlong.tsx:42 (PageTabsAlong)                  |     4 |     2 | medium   |
| D18 | Alt+arrow reorders in the wrong direction on a reversed curved track.                   | packages/ui/src/components/PageTabs/usePageTabs.tsx:158 (createKeyCapture)                |     4 |     1 | low      |
| D19 | A disabled opacity slider retains its accent fill.                                      | packages/ui/src/components/OpacityRange/OpacityRange.module.css:19 (disabled range rules) |     5 |     1 | low      |
| D20 | A held tab strip can resume a stale reorder when the hold is lifted.                    | packages/ui/src/components/PageTabs/usePageTabs.tsx:79 (usePageTabs)                      |     5 |     1 | low      |
| D21 | Holding Enter repeatedly activates the tab.                                             | packages/ui/src/components/PageTabs/usePageTabs.tsx:162 (createKeyCapture)                |     5 |     1 | low      |
| D22 | Canceling a corner opacity edit can change the starting paint's stored color.           | packages/ui/src/components/MeshEditor/MeshEditor.tsx:82 (MeshEditor)                      |     5 |     1 | low      |
