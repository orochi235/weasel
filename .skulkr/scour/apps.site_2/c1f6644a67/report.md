# apps.site_2: saturation

Repeated blind reviews of the area `apps.site_2` (14 files, 1718 lines) at the frozen commit
`c1f6644a67`, with no fixes between them, from `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.10, or 40 occasions have run.
Stopped: fewer than 1 defect per thousand lines estimated unseen (0.58). The next defect should cost about $2.29. `skulkr scour report apps.site_2` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | claude |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $1.04 |    $1.04 |     1.9 |
|   2 | claude |        2 |   2 |        3 |   3 |   0 |        4.5 |    1.5 |   100.0% | $0.56 |    $0.53 |     1.1 |
|   3 | claude |        1 |   1 |        4 |   4 |   0 |        8.0 |    4.0 |   100.0% | $0.54 |    $0.53 |     1.0 |
|   4 | claude |        2 |   2 |        6 |   6 |   0 |       17.3 |   11.3 |   100.0% | $0.71 |    $0.48 |     1.7 |
|   5 | claude |        5 |   2 |        8 |   5 |   3 |       11.3 |    3.3 |    35.0% | $0.56 |    $0.43 |     1.2 |
|   6 | claude |        2 |   1 |        9 |   6 |   2 |       16.5 |    7.5 |    40.7% | $0.71 |    $0.46 |     1.5 |
|   7 | claude |        2 |   0 |        9 |   5 |   2 |       14.4 |    5.4 |    29.4% | $0.54 |    $0.52 |     1.1 |
|   8 | claude |        2 |   0 |        9 |   3 |   4 |       10.0 |    1.0 |    12.8% | $0.39 |    $0.56 |     0.6 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         1 |        0 |          – |      – |        – |       – |
| claude      | Chao2     |         8 |        9 |       10.0 |    1.0 |    12.8% |       – |
| all sources | Chao2     |         9 |        9 |       10.0 |    1.0 |    13.2% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                      | where                                                                                                  | first | claude | severity |
|-----|-----------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------------------------|------:|-------:|----------|
| D1  | Curve lab's grid columns are sized 2px narrower than the stages they hold, so each canvas overruns its panel's right border | apps/site/canvas-kit-demo.css:673 (.curve-lab-grid)                                                    |     1 |      1 | low      |
| D2  | Glyph comments in packages.mjs describe drawings that are no longer there                                                   | apps/site/icons/packages.mjs:183 (PACKAGES.quantity), :199 (simulation), :207 (symmetry), :226 (theme) |     2 |      3 | low      |
| D3  | Orphaned comment names a gradient rule that no longer exists                                                                | apps/site/canvas-kit-demo.css:48 (comment above .ckd-sidebar-home:hover)                               |     2 |      2 | low      |
| D4  | Live slider readouts under demo canvases reflow their row as the value changes                                              | apps/site/canvas-kit-demo.css:347 (.ckd-control output), :844 (.ckd-paint-rows output)                 |     3 |      1 | low      |
| D5  | Nine published packages have no badge in the site's icon set                                                                | apps/site/icons/packages.mjs:36 (PACKAGES)                                                             |     4 |      3 | medium   |
| D6  | isoDay prints "NaN-NaN-NaN" for a timestamp it cannot parse                                                                 | apps/site/isoDay.ts:3 (isoDay)                                                                         |     4 |      1 | low      |
| D7  | Each re-evaluation of main.tsx adds another vite:preloadError listener                                                      | apps/site/main.tsx:10 (module top level)                                                               |     5 |      2 | low      |
| D8  | ageOf says "today" for a timestamp on the previous calendar day                                                             | apps/site/isoDay.ts:14 (ageOf)                                                                         |     5 |      2 | low      |
| D9  | Demo-updates title links swallow Cmd/Ctrl/Shift-click, so opening one in a new tab navigates in place instead               | apps/site/WhatsNew.tsx:34 (WhatsNew, title column render)                                              |     6 |      2 | medium   |
