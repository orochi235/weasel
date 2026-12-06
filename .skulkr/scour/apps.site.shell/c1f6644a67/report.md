# apps.site_1: saturation

Repeated blind reviews of the area `apps.site_1` (25 files, 1875 lines) at the frozen commit
`c1f6644a67`, with no fixes between them, from `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.10, or 40 occasions have run.
Stopped: the next occasion's chance of a new finding is under 20% (15.2%). The next defect should cost about $2.30. `skulkr scour report apps.site_1` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | claude |        3 |   3 |        3 |   3 |   0 |          – |      – |        – | $1.27 |    $0.42 |     2.7 |
|   2 | claude |        4 |   3 |        6 |   5 |   1 |       12.3 |    6.3 |    51.0% | $0.98 |    $0.37 |     3.3 |
|   3 | claude |        1 |   0 |        6 |   5 |   0 |       12.7 |    6.7 |    62.5% | $0.81 |    $0.51 |     2.7 |
|   4 | claude |        2 |   1 |        7 |   6 |   0 |       18.3 |   11.3 |    60.0% | $0.77 |    $0.55 |     2.3 |
|   5 | claude |        4 |   3 |       10 |   8 |   1 |       35.6 |   25.6 |    53.8% | $0.90 |    $0.47 |     2.5 |
|   6 | claude |        2 |   1 |       11 |   8 |   2 |       24.3 |   13.3 |    45.5% | $0.87 |    $0.51 |     2.9 |
|   7 | claude |        3 |   1 |       12 |   9 |   1 |       46.7 |   34.7 |    45.7% | $0.99 |    $0.55 |     2.7 |
|   8 | claude |        3 |   0 |       12 |   6 |   4 |       15.9 |    3.9 |    22.9% | $0.84 |    $0.62 |     2.3 |
|   9 | claude |        2 |   0 |       12 |   4 |   6 |       13.2 |    1.2 |    12.1% | $0.61 |    $0.67 |     1.7 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         1 |        2 |          – |      – |        – |       – |
| claude      | Chao2     |         9 |       12 |       13.2 |    1.2 |    12.1% |       – |
| all sources | Chao2     |        10 |       13 |       14.9 |    1.9 |    15.2% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                    | where                                                                                                      | first | claude | severity |
|-----|-------------------------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------------------------------------|------:|-------:|----------|
| D1  | Modified (Ctrl/Cmd) clicks on the Older Releases link are prevented and navigate the current tab instead of opening a new one             | apps/site/ReleaseHistory.tsx:89                                                                            |     – |      0 | low      |
| D2  | The demo resize control resets only on double-click; Enter and Space do nothing, so keyboard users cannot reset it                        | apps/site/DemoFrame.tsx:152                                                                                |     1 |      5 | low      |
| D3  | Fence languages are matched raw, so `TS`, `TypeScript` or `ts title=x` fences render without syntax coloring                              | apps/site/Prose.tsx:15 (fenceLanguage)                                                                     |     1 |      3 | low      |
| D4  | The 120 px stage floor is defined in two places instead of one shared constant                                                            | apps/site/DemoFrame.tsx:26 (MIN_STAGE)                                                                     |     1 |      1 | low      |
| D5  | Filter chip counts ignore the other active filter, so a chip's count misstates how many releases filtering to it leaves                   | apps/site/ReleaseHistory.tsx:20 (countsIn), apps/site/ReleaseFilter.tsx:30                                 |     2 |      1 | low      |
| D6  | A deep link scrolls to its release before the lead release above it loads, so the target ends up pushed down (in Safari)                  | apps/site/ReleaseSection.tsx:93 (ReleaseSection scroll effect)                                             |     2 |      2 | medium   |
| D7  | The resize handle handles arrow keys even with modifiers held, which blocks Alt+Left/Right back and forward navigation while it has focus | apps/site/DemoFrame.tsx:130 (ResizeHandle onKeyDown)                                                       |     2 |      1 | low      |
| D8  | Switching source tabs renders the previous tab's source text in the new tab's language for one commit                                     | apps/site/WeaselDemos.tsx:138 (useSourceText), apps/site/WeaselDemos.tsx:180 (DemoView source)             |     4 |      2 | low      |
| D9  | A release closed before its entries finish loading ignores the cache when reopened, refetching and showing "Loading…" again               | apps/site/ReleaseSection.tsx:30-49 (useEntries)                                                            |     5 |      2 | low      |
| D10 | Going from Releases to Older releases and back drops any package filter the older page does not list                                      | apps/site/ReleaseHistory.tsx:42-48 (readFilter), apps/site/ReleaseHistory.tsx:136-138 (writeParams effect) |     5 |      2 | medium   |
| D11 | The sidebar marks no item active on the Older releases page                                                                               | apps/site/SiteNav.tsx:7-13 (PAGES), apps/site/SiteNav.tsx:67 (NavLink)                                     |     5 |      2 | low      |
| D12 | A ?v= deep link to a release the URL's own filter hides is silently ignored but stays in the URL                                          | apps/site/ReleaseHistory.tsx:131 (ReleaseHistory: version / linked), apps/site/ReleaseHistory.tsx:203      |     6 |      2 | low      |
| D13 | Shell's comment describes a back-compat path for hooks that no longer exist                                                               | apps/site/Shell.tsx:12 (Shell)                                                                             |     7 |      1 | low      |
