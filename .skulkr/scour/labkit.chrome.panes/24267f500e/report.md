# labkit.chrome.panes: saturation

Repeated blind reviews of the area `labkit.chrome.panes` (8 files, 871 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D4 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.23. `skulkr scour report labkit.chrome.panes` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.14 |    $0.14 |     0.1 |
|   2 | codex  |        5 |   5 |        6 |   6 |   0 |       13.5 |    7.5 |    71.4% | $0.39 |    $0.09 |     1.8 |
|   3 | codex  |        7 |   4 |       10 |   7 |   3 |       15.4 |    5.4 |    37.7% | $0.37 |    $0.09 |     2.1 |
|   4 | codex  |        6 |   1 |       11 |   6 |   2 |       17.8 |    6.8 |    25.8% | $0.38 |    $0.12 |     1.9 |
|   5 | codex  |        4 |   2 |       13 |   7 |   3 |       19.5 |    6.5 |    25.1% | $0.29 |    $0.12 |     1.2 |
|   6 | codex  |        5 |   1 |       14 |   7 |   3 |       20.8 |    6.8 |    21.3% | $0.36 |    $0.14 |     1.6 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         7 |       15 |       24.1 |    9.1 |    24.5% |       – |
| all sources | Chao2     |         7 |       15 |        6.0 |    9.1 |    24.5% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                                     | where                                                                                                                  | first | codex | severity |
|-----|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Custom-rendered contributions skip the region check in SidebarRegion and SidebarPanes, so foreign-region contributions render in the sidebar                                               | packages/labkit/src/chrome/regions/SidebarRegion.tsx:127 (SidebarRegion)                                               |     – |     0 | low      |
| D2  | A folded sidebar pane uses its bar's transformed client-rect height (screen pixels) as its layout height and minimum, so under a scaled ancestor it clips its header or leaves extra space | packages/labkit/src/chrome/regions/SidebarPanes.tsx (useBarHeight, Pane)                                               |     1 |     1 | low      |
| D3  | Sidebar seams discard height changes when the optional callback is omitted                                                                                                                 | packages/labkit/src/chrome/regions/SidebarPanes.tsx:112 (Pane)                                                         |     2 |     3 | medium   |
| D4  | One seam movement can overwrite another height from the same movement                                                                                                                      | packages/labkit/src/chrome/regions/SidebarPanes.tsx:208 (SidebarPanes)                                                 |     2 |     5 | medium   |
| D5  | Filling sidebar panes clip bodies that rely on the section to scroll                                                                                                                       | packages/labkit/src/chrome/regions/SidebarRegion.less:310 (.lk-sidebar-section[data-fill] > .lk-sidebar-section__body) |     2 |     4 | medium   |
| D6  | The seam after an explicit filler can discard its entire movement                                                                                                                          | packages/labkit/src/chrome/regions/SidebarPanes.tsx:83 (Pane)                                                          |     2 |     3 | medium   |
| D7  | Overlay rendering ignores contribution ordering flags                                                                                                                                      | packages/labkit/src/chrome/regions/OverlayRegion.tsx:26 (OverlayRegion)                                                |     2 |     2 | low      |
| D8  | A custom-rendered pane loses its size when the stack is rebuilt                                                                                                                            | packages/labkit/src/chrome/regions/SidebarPanes.tsx:98 (Pane)                                                          |     3 |     1 | medium   |
| D9  | A filling section shares spare space with every pane that has no saved height instead of taking it itself                                                                                  | packages/labkit/src/chrome/regions/SidebarPanes.tsx:85 (Pane)                                                          |     3 |     1 | medium   |
| D10 | Wrapped sidebar titles align to the wrong edge in RTL                                                                                                                                      | packages/labkit/src/chrome/regions/SidebarRegion.less:232 (section title rule)                                         |     3 |     1 | low      |
| D11 | Long section titles overlap their bodies when they wrap past the bar height                                                                                                                | packages/labkit/src/chrome/regions/SidebarRegion.less:207 (section bar rule)                                           |     3 |     2 | medium   |
| D12 | A disabled sidebar seam can still take keyboard focus, with no visible focus indication                                                                                                    | packages/labkit/src/chrome/regions/SidebarRegion.less:332 (seam focus rule)                                            |     4 |     2 | low      |
| D13 | Resizing the seam above a filling pane can open an unrelated folded section below it                                                                                                       | packages/labkit/src/chrome/regions/SidebarPanes.tsx:122 (Pane)                                                         |     5 |     1 | medium   |
| D14 | Palette contributions with no items leave an empty toolbar rendered                                                                                                                        | packages/labkit/src/chrome/regions/PaletteRegion.tsx:43 (PaletteRegion)                                                |     5 |     1 | low      |
| D15 | Custom palette tools display stale shortcut labels after remapping                                                                                                                         | packages/labkit/src/chrome/regions/PaletteRegion.tsx:35 (PaletteRegion)                                                |     6 |     1 | medium   |
