# labkit.chrome.shell: saturation

Repeated blind reviews of the area `labkit.chrome.shell` (7 files, 842 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D9 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.45. `skulkr scour report labkit.chrome.shell` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        0 |   0 |        0 |   0 |   0 |          – |      – |        – | $0.23 |        – |     0.1 |
|   2 | codex  |        4 |   3 |        4 |   4 |   0 |        7.0 |    3.0 |    60.0% | $0.48 |    $0.18 |     1.5 |
|   3 | codex  |        6 |   2 |        6 |   2 |   4 |        6.3 |    0.3 |     6.7% | $0.51 |    $0.20 |     1.9 |
|   4 | codex  |        6 |   1 |        7 |   2 |   1 |        7.4 |    0.4 |     9.4% | $0.56 |    $0.25 |     2.1 |
|   5 | codex  |        4 |   0 |        7 |   2 |   0 |        7.8 |    0.8 |     6.7% | $0.52 |    $0.33 |     1.7 |
|   6 | codex  |        4 |   4 |       11 |   6 |   0 |       23.5 |   12.5 |    23.1% | $0.35 |    $0.24 |     1.4 |
|   7 | codex  |        4 |   2 |       13 |   6 |   2 |       20.7 |    7.7 |    19.3% | $0.40 |    $0.23 |     1.5 |
|   8 | codex  |        3 |   0 |       13 |   5 |   1 |       17.4 |    4.4 |    15.3% | $0.32 |    $0.26 |     1.1 |
|   9 | codex  |        3 |   1 |       14 |   6 |   0 |       27.3 |   13.3 |    16.8% | $0.34 |    $0.27 |     1.3 |
|  10 | codex  |        2 |   0 |       14 |   5 |   1 |       18.5 |    4.5 |    13.3% | $0.32 |    $0.29 |     1.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |        7 |        8.2 |    1.2 |    16.1% |       – |
| all sources | Chao2     |        11 |       14 |       10.0 |    4.5 |    13.0% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                | where                                                                     | first | codex | severity |
|-----|-------------------------------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------|------:|------:|----------|
| D1  | useBoundShortcuts' useSyncExternalStore has no server snapshot, so LabHeaderRegion throws during server rendering                                     | packages/labkit/src/chrome/LabChrome.tsx:116 (LabHeaderRegion)            |     2 |     4 | medium   |
| D2  | The trial zoom slider's range cannot reach zoom levels the camera allows                                                                              | packages/labkit/src/chrome/builtins.tsx:224 (zoomContributions)           |     2 |     3 | medium   |
| D3  | A custom sidebar section can share a fold flag with a Settings group, so folding one folds the other                                                  | packages/labkit/src/chrome/builtins.tsx:344 (builtinContributions)        |     2 |     4 | low      |
| D4  | The chrome stories show tool shortcuts that are not bound and do nothing when pressed                                                                 | packages/labkit/src/chrome/ChromeRegions.stories.tsx:31 (FullInstrument)  |     2 |     4 | low      |
| D5  | Orbit trials lose the viewport zoom controls even though they report a camera zoom                                                                    | packages/labkit/src/chrome/builtins.tsx:191 (zoomContributions)           |     3 |     3 | medium   |
| D6  | LabHeaderItem.keys documentation promises the shortcut fires from editable fields, which it does not                                                  | packages/labkit/src/chrome/labTypes.ts:38 (LabHeaderItem.keys)            |     3 |     1 | low      |
| D7  | Built-in contributions added conditionally can collide on id only once a trial is already in use, so mergeContributions misses the collision up front | packages/labkit/src/chrome/merge.ts:17 (mergeContributions)               |     4 |     1 | medium   |
| D8  | A disabled submenu's commands remain runnable from the Lab menu                                                                                       | packages/labkit/src/chrome/headerMenuEntries.ts:31 (headerMenuRows)       |     6 |     3 | medium   |
| D9  | A menu row with a slash in its key can share a command id with a nested row                                                                           | packages/labkit/src/chrome/headerMenuEntries.ts:7 (labMenuEntryCommandId) |     6 |     5 | medium   |
| D10 | A disabled header menu still exposes runnable commands in the Lab menu                                                                                | packages/labkit/src/chrome/headerMenuEntries.ts:14 (headerMenuEntries)    |     6 |     3 | medium   |
| D11 | Scene-backed trials lose their own viewport zoom controls                                                                                             | packages/labkit/src/chrome/builtins.tsx:193 (zoomContributions)           |     6 |     1 | medium   |
| D12 | Resizing two lab sidebar panes in one drag can lose one pane's height                                                                                 | packages/labkit/src/chrome/LabChrome.tsx:155 (LabSections)                |     7 |     2 | medium   |
| D13 | The Marks panel disagrees with the overlay on reported Auto values                                                                                    | packages/labkit/src/chrome/builtins.tsx:333 (builtinContributions)        |     7 |     1 | medium   |
| D14 | LabHeaderItem's bindings accept gestures the lab dispatcher cannot hear, so such a binding never fires                                                | packages/labkit/src/chrome/labTypes.ts:40 (LabHeaderItem)                 |     9 |     1 | low      |
