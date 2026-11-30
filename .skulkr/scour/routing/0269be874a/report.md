# routing: saturation

Repeated blind reviews of the area `routing` (35 files, 3449 lines) at the frozen commit
`0269be874a`, with no fixes between them, from `codex`, `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.17, or 40 occasions have run.
Stopped: D5 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $2.22. `skulkr scour report routing` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        2 |   3 |        3 |   3 |   0 |          – |      – |        – | $0.18 |    $0.06 |     0.2 |
|   2 | claude |        1 |   1 |        4 |   4 |   0 |        7.0 |    3.0 |    60.0% | $1.80 |    $0.49 |     3.5 |
|   3 | claude |        3 |   3 |        7 |   7 |   0 |       21.0 |   14.0 |    85.7% | $0.90 |    $0.41 |     2.7 |
|   4 | claude |        2 |   1 |        8 |   7 |   1 |       15.9 |    7.9 |    71.0% | $1.24 |    $0.51 |     4.1 |
|   5 | claude |        2 |   1 |        9 |   8 |   0 |       31.4 |   22.4 |    67.9% | $1.07 |    $0.58 |     3.6 |
|   6 | claude |        3 |   2 |       11 |   8 |   2 |       24.3 |   13.3 |    48.5% | $1.13 |    $0.57 |     4.1 |
|   7 | claude |        4 |   2 |       13 |   8 |   4 |       19.9 |    6.9 |    36.1% | $0.83 |    $0.55 |     2.8 |
|   8 | claude |        2 |   1 |       14 |   8 |   5 |       19.6 |    5.6 |    32.3% | $1.07 |    $0.59 |     3.9 |
|   9 | claude |        2 |   0 |       14 |   7 |   5 |       18.4 |    4.4 |    25.8% | $0.90 |    $0.65 |     3.0 |
|  10 | claude |        3 |   0 |       14 |   7 |   3 |       21.4 |    7.4 |    24.6% | $0.88 |    $0.71 |     3.0 |
|  11 | claude |        5 |   2 |       16 |   9 |   3 |       28.3 |   12.3 |    27.2% | $0.71 |    $0.67 |     2.6 |
|  12 | claude |        3 |   0 |       16 |   9 |   2 |       34.6 |   18.6 |    25.4% | $0.71 |    $0.71 |     2.6 |
|  13 | claude |        2 |   1 |       17 |  10 |   1 |       37.8 |   20.8 |    27.3% | $0.82 |    $0.72 |     2.7 |
|  14 | claude |        2 |   0 |       17 |   9 |   2 |       35.8 |   18.8 |    22.9% | $0.86 |    $0.77 |     2.8 |
|  15 | claude |        2 |   0 |       17 |   8 |   3 |       27.0 |   10.0 |    19.0% | $2.18 |    $0.90 |     5.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         1 |        3 |          – |      – |        – |       – |
| claude         | Chao2     |        14 |       14 |       17.9 |    3.9 |    12.4% |       – |
| all sources    | Chao2     |        15 |       17 |       27.0 |   10.0 |    19.0% |       – |
| codex × claude | Chapman   |         – |       17 |       59.0 |   42.0 |        – |       0 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                           | where                                                                                                                              | first | codex | claude | severity |
|-----|--------------------------------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------------------------------------------------------------|------:|------:|-------:|----------|
| D1  | A string item suppresses the fallback FileList, so files exposed only through dataTransfer.files are lost on ingestion                           | packages/routing/src/ingestion/ingestItems.ts:100 (materializer)                                                                   |     1 |     1 |      0 | medium   |
| D2  | itemTypesFromDataTransfer skips the files fallback when string items exist, hiding a pending file type and blocking a matching file-drop preview | packages/routing/src/ingestion/ingestItems.ts (itemTypesFromDataTransfer)                                                          |     1 |     1 |      0 | medium   |
| D3  | The paint color setter spreads the paint captured when the menu resolved, writing back stale opacity and other paint fields                      | packages/routing/src/menus/compoundRows.ts:207 (paint color row setter)                                                            |     1 |     1 |      0 | low      |
| D4  | Clicking a union's already-checked variant row resets the union to that variant's default, wiping its fields                                     | packages/routing/src/menus/compoundRows.ts:162 (unionRows)                                                                         |     2 |     0 |      2 | medium   |
| D5  | A debug flag set to 0 or false turns tracing on for the no-argument check instead of off                                                         | packages/routing/src/dlog.ts:39 (read)                                                                                             |     3 |     0 |      5 | low      |
| D6  | mergeMenuDefs takes `when` from a later def, though its doc says it comes from the first def                                                     | packages/routing/src/menus/pickMenu.ts:44 (mergeMenuDefs)                                                                          |     3 |     0 |      6 | low      |
| D7  | When two useContributions callers mount together, the last to mount seeds focus, though the first should                                         | packages/routing/src/contributions/useContributions.ts:76 (useContributions, first-mount sync)                                     |     3 |     0 |      4 | medium   |
| D8  | A publisher unmounting in the same render that delivers another publisher's selection clears that selection                                      | packages/routing/src/ambient/SelectionContext.tsx:126 (usePublishSelection, unmount cleanup)                                       |     4 |     0 |      5 | low      |
| D9  | Changing beforePaint or the ref object renders the caller at 0 × 0 before it measures again                                                      | packages/routing/src/viewport/useElementSize.ts:77 (useElementSize)                                                                |     5 |     0 |      2 | low      |
| D10 | useElementSize renders 0 × 0 on first mount even when beforePaint is set, before the first measurement lands                                     | packages/routing/src/viewport/useElementSize.ts:71 (useElementSize / elementSizeStore)                                             |     6 |     0 |      1 | low      |
| D11 | Releasing a menu def leaves its open menu on screen showing stale rows                                                                           | packages/routing/src/menus/menuHost.ts:96 (hostOver → define / release)                                                            |     6 |     0 |      3 | low      |
| D12 | A multi-variant action leaf and an `actions` leaf drop the leaf's `access` from the rows they build                                              | packages/routing/src/menus/resolveMenu.ts:156 (actionRows), packages/routing/src/menus/resolveMenu.ts:169 (rowsOf, `actions` case) |     7 |     0 |      3 | low      |
| D13 | A list row reads the stored list raw and ignores the read rules of `minItems`/`maxItems`                                                         | packages/routing/src/menus/compoundRows.ts:91 (listRows, `held`)                                                                   |     7 |     0 |      1 | low      |
| D14 | A compound leaf's own path reads the raw stored value, but every path below it reads the defaulted held() value, so the two disagree             | packages/routing/src/menus/compoundRows.ts:45 (below → values)                                                                     |     8 |     0 |      2 | low      |
| D15 | A readout number row still carries a working set, though every other value row withholds writes from a readout                                   | packages/routing/src/menus/valueRows.ts:94 (numberRows)                                                                            |    11 |     0 |      1 | low      |
| D16 | describeRule renders an { in: [...] } list with the AND joiner '+', though in means any-of                                                       | packages/routing/src/eligibility/rule.ts:132 (describeValue)                                                                       |    11 |     0 |      1 | low      |
| D17 | Unmounting the most recent selection publisher clears the shared slot instead of falling back to a selection another still-mounted canvas holds  | packages/routing/src/ambient/SelectionContext.tsx:127 (usePublishSelection cleanup)                                                |    13 |     0 |      1 | low      |
