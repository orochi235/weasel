# apps.shared: saturation

Repeated blind reviews of the area `apps.shared` (12 files, 648 lines) at the frozen commit
`9c4522d635`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.27, or 40 occasions have run.
Stopped: the next defect would cost about $0.46, over the limit of $0.27 (4× the $0.07 going rate). The next defect should cost about $0.46. `skulkr scour report apps.shared` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.16 |    $0.16 |     0.1 |
|   2 | codex  |        1 |   1 |        2 |   2 |   0 |        2.5 |    0.5 |    33.3% | $0.21 |    $0.18 |     0.2 |
|   3 | codex  |        1 |   1 |        3 |   3 |   0 |        5.0 |    2.0 |    66.7% | $0.21 |    $0.19 |     0.2 |
|   4 | codex  |        5 |   5 |        8 |   8 |   0 |       29.0 |   21.0 |    91.3% | $0.33 |    $0.11 |     1.4 |
|   5 | codex  |        3 |   3 |       11 |  11 |   0 |       55.0 |   44.0 |    95.2% | $0.27 |    $0.11 |     1.1 |
|   6 | codex  |        5 |   0 |       11 |   6 |   5 |       14.0 |    3.0 |    28.1% | $0.35 |    $0.14 |     1.4 |
|   7 | codex  |        4 |   1 |       12 |   7 |   2 |       22.5 |   10.5 |    32.0% | $0.36 |    $0.16 |     1.7 |
|   8 | codex  |        3 |   0 |       12 |   6 |   3 |       17.3 |    5.3 |    22.8% | $0.32 |    $0.18 |     1.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |        9 |       10.2 |    1.2 |    10.0% |       – |
| all sources | Chao2     |         8 |       12 |        8.0 |    5.3 |    22.8% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                       | where                                               | first | codex | severity |
|-----|--------------------------------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------|------:|------:|----------|
| D1  | vite:preloadError listener reloads the page on any payload, including evaluation errors thrown by a successfully fetched lazy module, interrupting app state | apps/shared/chunkReload.ts:55                       |     1 |     1 | medium   |
| D2  | Lab switcher hard-codes localhost for dev destinations, so links from a remote LAN dev session point at the browser's own machine                            | apps/shared/labs.ts:7                               |     2 |     1 | low      |
| D3  | Chunk recovery reload guard is keyed per origin and tab, not per app, so a reload in one same-origin app suppresses recovery in another for 30 seconds       | apps/shared/chunkReload.ts:19, :29                  |     3 |     1 | –        |
| D4  | Hash route stays stale when the allowed routes or fallback change                                                                                            | apps/shared/hashRoute.ts:12 (useHashRoute)          |     4 |     1 | low      |
| D5  | A slow retry can repeatedly reload a page with a missing chunk                                                                                               | apps/shared/chunkReload.ts:37 (reloadOnce)          |     4 |     2 | medium   |
| D6  | The Draw prefs round trip can pass with an unusable toolbar layout                                                                                           | apps/shared/prefsRoundTrip.ts:30 (otherPrefValue)   |     4 |     3 | low      |
| D7  | The Draw recent-tool round trip uses a nonexistent tool                                                                                                      | apps/shared/prefsRoundTrip.ts:24 (otherPrefValue)   |     4 |     1 | low      |
| D8  | A release with eight entries can miss all documented fallback highlights                                                                                     | apps/shared/releases.ts:137 (summarize)             |     4 |     2 | low      |
| D9  | Invalid version text can switch the release-history page                                                                                                     | apps/shared/releaseMajor.ts:7 (majorOf)             |     5 |     4 | low      |
| D10 | Demos routes accept and ignore extra path segments                                                                                                           | apps/shared/packageRoutes.ts:34 (parsePackageRoute) |     5 |     4 | low      |
| D11 | Reloading one Forge story frame blocks chunk recovery in other frames                                                                                        | apps/shared/chunkReload.ts:66 (reloadOnStaleChunks) |     5 |     1 | medium   |
| D12 | A hash change during mount, before the hook is listening, is missed and leaves the lab on the previous page                                                  | apps/shared/hashRoute.ts:12 (useHashRoute)          |     7 |     2 | low      |
