# labkit.chrome.shell: saturation

Repeated blind reviews of the area `labkit.chrome.shell` (6 files, 842 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Stopped: fewer than 1 defect per thousand lines estimated unseen (0.99). The next defect should cost about $1.17. `skulkr scour report labkit.chrome.shell` rewrites this file from the ledger.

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

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         6 |        7 |        7.8 |    0.8 |     6.8% |       – |
| all sources | Chao2     |         6 |        7 |        5.0 |    0.8 |     6.8% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                | where                                                                    | first | codex | severity |
|-----|-------------------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------|------:|------:|----------|
| D1  | useBoundShortcuts' useSyncExternalStore has no server snapshot, so LabHeaderRegion throws during server rendering                                     | packages/labkit/src/chrome/LabChrome.tsx:116 (LabHeaderRegion)           |     2 |     4 | medium   |
| D2  | The trial zoom slider's range cannot reach zoom levels the camera allows                                                                              | packages/labkit/src/chrome/builtins.tsx:224 (zoomContributions)          |     2 |     3 | medium   |
| D3  | A custom sidebar section can share a fold flag with a Settings group, so folding one folds the other                                                  | packages/labkit/src/chrome/builtins.tsx:344 (builtinContributions)       |     2 |     4 | low      |
| D4  | The chrome stories show tool shortcuts that are not bound and do nothing when pressed                                                                 | packages/labkit/src/chrome/ChromeRegions.stories.tsx:31 (FullInstrument) |     2 |     4 | low      |
| D5  | Orbit trials lose the viewport zoom controls even though they report a camera zoom                                                                    | packages/labkit/src/chrome/builtins.tsx:191 (zoomContributions)          |     3 |     3 | medium   |
| D6  | LabHeaderItem.keys documentation promises the shortcut fires from editable fields, which it does not                                                  | packages/labkit/src/chrome/labTypes.ts:38 (LabHeaderItem.keys)           |     3 |     1 | low      |
| D7  | Built-in contributions added conditionally can collide on id only once a trial is already in use, so mergeContributions misses the collision up front | packages/labkit/src/chrome/merge.ts:17 (mergeContributions)              |     4 |     1 | medium   |
