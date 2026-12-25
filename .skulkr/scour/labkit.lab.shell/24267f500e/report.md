# labkit.lab.shell: saturation

Repeated blind reviews of the area `labkit.lab.shell` (21 files, 1491 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D4 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.19. `skulkr scour report labkit.lab.shell` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.14 |    $0.14 |     0.1 |
|   2 | codex  |        7 |   6 |        7 |   6 |   1 |       10.8 |    3.8 |    56.3% | $0.41 |    $0.08 |     1.7 |
|   3 | codex  |        9 |   4 |       11 |   6 |   4 |       14.0 |    3.0 |    21.2% | $0.37 |    $0.08 |     1.6 |
|   4 | codex  |        9 |   1 |       12 |   4 |   3 |       14.0 |    2.0 |    10.3% | $0.42 |    $0.11 |     1.9 |
|   5 | codex  |        6 |   1 |       13 |   5 |   1 |       17.0 |    4.0 |    14.2% | $0.32 |    $0.13 |     1.3 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         6 |       14 |       20.3 |    6.3 |    17.0% |       – |
| all sources | Chao2     |         6 |       14 |        5.0 |    6.3 |    17.0% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                                                                              | where                                                                  | first | codex | severity |
|-----|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------|------:|------:|----------|
| D1  | Lab switcher reads location.hash only at render and never subscribes to hash changes, so its current-page marker goes stale after Back/Forward or external hash navigation                                                          | packages/labkit/src/lab/LabSwitcher.tsx:112                            |     – |     0 | medium   |
| D2  | An unreadable record with a long unbroken label can overflow its notice                                                                                                                                                             | packages/labkit/src/lab/UnreadableRecords.tsx:21 (Rows)                |     – |     0 | low      |
| D3  | A presented lab can display an unreadable-record notice and Discard button.                                                                                                                                                         | packages/labkit/src/lab/UnreadableRecords.tsx:18 (Rows)                |     – |     0 | medium   |
| D4  | Overlapping Lab shells restore a stale browser tab title because each shell unconditionally restores the title it saved on mount, overwriting a still-mounted shell's title and leaving the first shell's title after both are gone | packages/labkit/src/lab/LabShell.tsx:51                                |     1 |     5 | medium   |
| D5  | Header actions are clipped when the action group exceeds the header width                                                                                                                                                           | packages/labkit/src/lab/LabShell.less:70 (.lk-shell-header-actions)    |     2 |     4 | medium   |
| D6  | A parameterless zoom trigger reports success at the upper zoom limit                                                                                                                                                                | packages/labkit/src/lab/LabZoom.tsx:131 (LabZoomControls)              |     2 |     3 | low      |
| D7  | A relative switcher link can open a different document from the one used to mark it current                                                                                                                                         | packages/labkit/src/lab/LabSwitcher.tsx:75 (currentPage)               |     2 |     3 | low      |
| D8  | The lab switcher stays on the previous page after a router pushes a new hash                                                                                                                                                        | packages/labkit/src/lab/LabSwitcher.tsx:151 (onNavigate)               |     2 |     1 | medium   |
| D9  | A lent top buffer can miss the host container when it attaches later                                                                                                                                                                | packages/labkit/src/lab/LentTopBuffer.tsx:38 (LentTopBuffer)           |     2 |     3 | medium   |
| D10 | An open stale notice keeps calling the reload callback from when it was queued                                                                                                                                                      | packages/labkit/src/lab/StaleNotice.tsx:28 (StaleNotice)               |     2 |     4 | low      |
| D11 | Zoom availability can stay stale after the focused camera's limits change                                                                                                                                                           | packages/labkit/src/lab/LabZoom.tsx:111 (LabZoomControls)              |     3 |     3 | medium   |
| D12 | A fixed-zoom trial still offers an actual-size reset                                                                                                                                                                                | packages/labkit/src/lab/LabZoom.tsx:116 (LabZoomControls)              |     3 |     2 | low      |
| D13 | A shell without a height container uses the small viewport height                                                                                                                                                                   | packages/labkit/src/lab/LabShell.less:10 (shell height)                |     3 |     1 | low      |
| D14 | A relative explicit path is resolved from the origin root                                                                                                                                                                           | packages/labkit/src/lab/LabSwitcher.tsx:69 (currentPage)               |     3 |     1 | low      |
| D15 | The header alignment regression check runs only as a story play, not as a browser test                                                                                                                                              | packages/labkit/src/lab/LabShell.stories.tsx:79 (HeaderControlsLineUp) |     4 |     1 | low      |
| D16 | A page named /index is marked as the site root                                                                                                                                                                                      | packages/labkit/src/lab/LabSwitcher.tsx:30 (locate)                    |     5 |     1 | low      |
