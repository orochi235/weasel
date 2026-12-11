# diagram-formats.pages: saturation

Repeated blind reviews of the area `diagram-formats.pages` (26 files, 1950 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Not stopped yet. `skulkr scour report diagram-formats.pages` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        2 |   2 |        2 |   2 |   0 |          – |      – |        – | $0.15 |    $0.08 |     0.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         2 |        3 |        4.5 |    1.5 |    50.0% |       – |
| claude      | Chao2     |        33 |       18 |       37.6 |   19.6 |    30.9% |       – |
| all sources | Chao2     |        35 |       20 |        1.0 |   17.5 |    31.0% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                                      | where                                                                                                                            | first | codex | severity |
|-----|---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | A collapsed shape with a blank header loses that header on save, so it reopens unfolded with changed geometry                                                                               | packages/diagram-formats/src/sceneReaders.ts:178                                                                                 |     1 |     1 | –        |
| D2  | Plot JSON import reports success for chart entries missing required fields that the renderer cannot draw                                                                                    | packages/diagram-formats/src/jsonPageData.ts:58                                                                                  |     1 |     1 | –        |
| D3  | Native JSON reader accepts a sequence page with data {} without warnings; sequenceLayout later throws on missing participants                                                               | packages/diagram-formats/src/jsonFormat.ts:38                                                                                    |     – |     0 | medium   |
| D4  | documentFromScene drops a shape's header band and header text colors                                                                                                                        | packages/diagram-formats/src/sceneReaders.ts:194 (readShape)                                                                     |     – |     0 | medium   |
| D5  | documentFromScene drops a container's or pool's own stroke width                                                                                                                            | packages/diagram-formats/src/sceneReaders.ts:262 (regionColors)                                                                  |     – |     0 | low      |
| D6  | laidOutPage sizes the page from boxes only, ignoring laid-out routes                                                                                                                        | packages/diagram-formats/src/pageLayout.ts:86 (laidOutPage)                                                                      |     – |     0 | low      |
| D7  | JSON reader accepts ids repeated across pages and repeated page ids, which the document model forbids                                                                                       | packages/diagram-formats/src/jsonFormat.ts:58 (read / pageProblem)                                                               |     – |     0 | low      |
| D8  | readMarks stops at the first missing mark index and drops every later mark                                                                                                                  | packages/diagram-formats/src/markReaders.ts:61 (readMarks)                                                                       |     – |     0 | low      |
| D9  | JSON document whose version is NaN or a fraction is read as version 2                                                                                                                       | packages/diagram-formats/src/jsonFormat.ts:63 (read)                                                                             |     – |     0 | low      |
| D10 | JSON reader copies unknown top-level keys into the document                                                                                                                                 | packages/diagram-formats/src/jsonFormat.ts:84 (read)                                                                             |     – |     0 | low      |
| D11 | documentSpecs' doc comment says unplaced graph pages use layered, but the code uses the page's own layout and also lays out fully placed pages that have an unboxed pool or empty container | packages/diagram-formats/src/toScene.ts:62 (documentSpecs doc comment)                                                           |     – |     0 | low      |
| D12 | Diagram JSON reader accepts a cluster with no members list, which then throws in every graph writer                                                                                         | packages/diagram-formats/src/jsonFormat.ts:41 (pageProblem)                                                                      |     – |     0 | low      |
| D13 | A collapsed node exports every hidden row as visible text, and its collapsed state is dropped without a warning                                                                             | packages/diagram-formats/src/rowLines.ts:5 (rowLines), reached through packages/diagram-formats/src/graphWrite.ts:47 (nodeLines) |     – |     0 | low      |
| D14 | sortedPage sorts with localeCompare, which ties distinct ids, so the comparison can fail spuriously                                                                                         | packages/diagram-formats/src/testing/samePage.ts:5 (byId)                                                                        |     – |     0 | low      |
| D15 | JSON reader passes plot page data through without checking it                                                                                                                               | packages/diagram-formats/src/jsonFormat.ts:28 (pageProblem)                                                                      |     – |     0 | low      |
| D16 | A pool nested in a container is left out of the container's members on export                                                                                                               | packages/diagram-formats/src/sceneReaders.ts:283 (membersOf)                                                                     |     – |     0 | low      |
| D17 | JSON reader never checks edge ids for repeats, so it accepts documents that documentSpecs then refuses                                                                                      | packages/diagram-formats/src/jsonFormat.ts:120 (repeatedId)                                                                      |     – |     0 | medium   |
| D18 | PAGE_TEMPLATES is a plain object, so a lookup by a caller-supplied id can reach Object.prototype members                                                                                    | packages/diagram-formats/src/templates/catalog.ts:51 (PAGE_TEMPLATES)                                                            |     – |     0 | low      |
| D19 | addTemplatePage on a scene with no pages puts all existing content on the new template page                                                                                                 | packages/diagram-formats/src/templates/templateScene.ts:39 (addTemplatePage)                                                     |     – |     0 | low      |
| D20 | addTemplatePage places the page it makes for pageless content at the origin rather than around that content, so the content overlaps the template's page                                    | packages/diagram-formats/src/templates/templateScene.ts:44 (addTemplatePage)                                                     |     – |     0 | medium   |
