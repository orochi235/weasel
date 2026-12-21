# core.domains.chromeCaps: saturation

Repeated blind reviews of the area `core.domains.chromeCaps` (16 files, 1430 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.26, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.15. `skulkr scour report core.domains.chromeCaps` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.22 |    $0.22 |     0.1 |
|   2 | codex  |        5 |   5 |        6 |   6 |   0 |       13.5 |    7.5 |    71.4% | $0.46 |    $0.11 |     1.4 |
|   3 | codex  |        6 |   2 |        8 |   4 |   4 |        9.3 |    1.3 |    16.7% | $0.47 |    $0.14 |     1.4 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         2 |        7 |        7.6 |    0.6 |     7.4% |       – |
| all sources | Chao2     |         4 |        9 |        3.0 |    2.3 |    25.1% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                            | where                                                                               | first | codex | severity |
|-----|-----------------------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Imperative ingest of a cross-realm File fails instanceof and reaches handlers as a bare File without IngestItem kind or mime      | packages/core/src/domains/ingestion/useCanvasIngestion.ts:106                       |     – |     0 | low      |
| D2  | Hover tracking keeps a stale node id after the scene changes under a stationary pointer, so chrome hover rules use the old target | packages/core/src/domains/chrome-caps/useHoverTracking.ts:49                        |     1 |     1 | low      |
| D3  | Hover change notifications miss changes under a stationary pointer                                                                | packages/core/src/domains/chrome-caps/useHoverTracking.ts:35 (useHoverTracking)     |     2 |     2 | medium   |
| D4  | Replacing a global handler leaves the displaced handler's string flavors admitted                                                 | packages/core/src/domains/ingestion/contentHandlers.ts:141 (registerContentHandler) |     2 |     2 | medium   |
| D5  | File picker cancellation can leave its promise and input alive                                                                    | packages/core/src/domains/ingestion/openFilePicker.ts:35 (openFilePicker)           |     2 |     2 | low      |
| D6  | Exact MIME matches with parameters fail after browser ingestion normalizes the item                                               | packages/core/src/domains/ingestion/contentHandlers.ts:197 (entryMatches)           |     2 |     1 | medium   |
| D7  | Path effects report item editing for sources they render as whole outlines                                                        | packages/core/src/domains/pathEffects/effectSources.ts:29 (effectSourceFor)         |     2 |     2 | medium   |
| D8  | Action eligibility selectors are bypassed on canvases without modes                                                               | packages/core/src/domains/chrome-caps/useChromeCaps.ts:124 (useChromeCaps)          |     3 |     1 | medium   |
| D9  | A drag with unknown MIME can show an accepting cursor with zero handlers                                                          | packages/core/src/domains/ingestion/contentHandlers.ts:213 (couldClaim)             |     3 |     1 | low      |
