# diagram-formats_1: saturation

Repeated blind reviews of the area `diagram-formats_1` (9 files, 991 lines) at the frozen commit
`6190c203fe`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D15 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.16. `skulkr scour report diagram-formats_1` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        6 |   6 |        6 |   6 |   0 |          – |      – |        – | $0.32 |    $0.05 |     1.3 |
|   2 | codex  |        7 |   4 |       10 |   7 |   3 |       14.1 |    4.1 |    29.0% | $0.49 |    $0.08 |     2.4 |
|   3 | codex  |        7 |   3 |       13 |   9 |   1 |       25.0 |   12.0 |    40.5% | $0.35 |    $0.09 |     1.4 |
|   4 | codex  |        6 |   1 |       14 |   7 |   4 |       18.6 |    4.6 |    19.5% | $0.41 |    $0.11 |     1.7 |
|   5 | codex  |        8 |   4 |       18 |   9 |   5 |       24.5 |    6.5 |    20.7% | $0.44 |    $0.11 |     1.9 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         6 |       18 |       24.8 |    6.8 |    21.7% |       – |
| all sources | Chao2     |         6 |       18 |        5.0 |    6.8 |    21.7% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                   | where                                                                                                                         | first | codex | severity |
|-----|----------------------------------------------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Graph export loss warning checks only waypoints, so connectors whose bends are in routed lose them in DOT with no warning                                | packages/diagram-formats/src/graphWrite.ts:117                                                                                |     – |     0 | low      |
| D2  | A connector to a container on the written page that leaves for another page is dropped from graph export with no warning                                 | packages/diagram-formats/src/graphWrite.ts:104 (graphOut)                                                                     |     – |     0 | low      |
| D3  | Cross-page connectors keep waypoints in the source scene's world, but import places pages in a different world, so the waypoints land in the wrong place | packages/diagram-formats/src/fromScene.ts:132 (documentFromScene), packages/diagram-formats/src/toScene.ts:62 (graphSpecs)    |     – |     0 | medium   |
| D4  | A sequence root that is not its page's root is dropped from the export entirely                                                                          | packages/diagram-formats/src/fromScene.ts:117 (documentFromScene)                                                             |     – |     0 | medium   |
| D5  | exportPageOf climbs past the page run, so a follower kept in the run exports to whichever page the whole run's bounds favor                              | packages/diagram-formats/src/exportPage.ts:16 (exportPageOf)                                                                  |     – |     0 | medium   |
| D6  | decodeEntities reads a named reference spelled &x<hex>; as a hex character reference                                                                     | packages/diagram-formats/src/graphRead.ts:45 (decodeEntities)                                                                 |     – |     0 | low      |
| D7  | An undirected DOT graph with its opening brace on the next line is detected as Mermaid and misread                                                       | packages/diagram-formats/src/formats.ts:23 (detectFormat)                                                                     |     – |     0 | medium   |
| D8  | &nbsp; at either end of a label line is trimmed away                                                                                                     | packages/diagram-formats/src/graphRead.ts:49 (markupLines)                                                                    |     – |     0 | low      |
| D9  | contentPage measures every root, including page structure, so the page it picks is skewed by roots that are not content                                  | packages/diagram-formats/src/fromScene.ts:37 (contentPage)                                                                    |     – |     0 | low      |
| D10 | documentFromScene strips colors against opts.theme but does not record that theme, so writers re-default the stripped colors from the night theme        | packages/diagram-formats/src/fromScene.ts:93 (documentFromScene)                                                              |     – |     0 | medium   |
| D11 | DOT HTML labels decode only six named entities                                                                                                           | packages/diagram-formats/src/graphRead.ts:33 (NAMED / decodeEntities)                                                         |     – |     0 | low      |
| D12 | documentFromScene silently drops a plot root nested inside a group or container on a graph page                                                          | packages/diagram-formats/src/fromScene.ts:102 (documentFromScene)                                                             |     – |     0 | medium   |
| D13 | A scene of a diagram type with no notation (network, bpmn, orgChart) reopens as a flowchart after a document round trip                                  | packages/diagram-formats/src/fromScene.ts:132 (documentFromScene), packages/diagram-formats/src/toScene.ts:150 (typeOfGraphs) |     – |     0 | medium   |
| D14 | decodeEntities never matches an entity name containing a digit (&frac12;, &sup2;, &there4;), so those stay literal                                       | packages/diagram-formats/src/graphRead.ts:40 (decodeEntities)                                                                 |     – |     0 | medium   |
| D15 | A generated embed group can reuse an existing shape ID                                                                                                   | packages/diagram-formats/src/embeds.ts:53 (embedSpecs)                                                                        |     1 |     5 | medium   |
| D16 | Export records an unknown theme ID instead of the fallback theme used for the colors                                                                     | packages/diagram-formats/src/fromScene.ts:161 (documentFromScene)                                                             |     1 |     3 | medium   |
| D17 | A synthetic page can cut off rotated shapes                                                                                                              | packages/diagram-formats/src/fromScene.ts:43 (contentPage)                                                                    |     1 |     2 | medium   |
| D18 | Label markup strips text between literal comparison signs                                                                                                | packages/diagram-formats/src/graphRead.ts:33 (markupLines)                                                                    |     1 |     4 | medium   |
| D19 | DOT HTML label tags leak quoted attribute text into labels                                                                                               | packages/diagram-formats/src/graphRead.ts:33 (markupLines)                                                                    |     1 |     1 | low      |
| D20 | Leading whitespace drops explicit opaque alpha from hex colors                                                                                           | packages/diagram-formats/src/graphWrite.ts:269 (hexColor)                                                                     |     1 |     2 | low      |
| D21 | Graph writers can nest a pool that the diagram draws at the top level                                                                                    | packages/diagram-formats/src/graphWrite.ts:150 (clusterTree)                                                                  |     2 |     2 | medium   |
| D22 | Graph export silently drops theme role colors for header bands                                                                                           | packages/diagram-formats/src/graphWrite.ts:92 (OwnStyles.node)                                                                |     2 |     1 | low      |
| D23 | An empty container ID makes the graph writer lose the root cluster tree                                                                                  | packages/diagram-formats/src/graphWrite.ts:167 (clusterTree)                                                                  |     2 |     3 | medium   |
| D24 | Format capability checks accept a format with no writer                                                                                                  | packages/diagram-formats/src/document.ts:159 (formatFits)                                                                     |     2 |     1 | low      |
| D25 | Export-page lookup throws for a deleted node                                                                                                             | packages/diagram-formats/src/exportPage.ts:17 (exportPageOf)                                                                  |     3 |     1 | low      |
| D26 | Generated graph edge IDs can duplicate lane IDs                                                                                                          | packages/diagram-formats/src/graphRead.ts:126 (graphPage)                                                                     |     3 |     2 | medium   |
| D27 | Reusing an edge object bypasses ID deduplication                                                                                                         | packages/diagram-formats/src/graphRead.ts:106 (withEdgeIds)                                                                   |     3 |     1 | low      |
| D28 | An explicit flowchart page loses its notation override on a scene round trip                                                                             | packages/diagram-formats/src/fromScene.ts:176 (documentFromScene)                                                             |     4 |     2 | medium   |
| D29 | Graph readers can give a page and one of its items the same ID                                                                                           | packages/diagram-formats/src/graphRead.ts:125 (graphPage)                                                                     |     5 |     1 | medium   |
| D30 | A page synthesized for an unpaged scene can share an ID with its content                                                                                 | packages/diagram-formats/src/fromScene.ts:49 (contentPage)                                                                    |     5 |     1 | medium   |
| D31 | DOT and Mermaid can export dashed outlines for solid regions                                                                                             | packages/diagram-formats/src/graphWrite.ts:148 (clusterTree)                                                                  |     5 |     1 | medium   |
| D32 | Rotating an embedded chart is lost across Diagram JSON export and import                                                                                 | packages/diagram-formats/src/embeds.ts:22 (embedOf)                                                                           |     5 |     1 | medium   |
