# svg.meta: saturation

Repeated blind reviews of the area `svg.meta` (11 files, 1043 lines) at the frozen commit
`4defac12d4`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.37, or 40 occasions have run.
Stopped: D18 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.23. `skulkr ledger report svg.meta` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |       12 |  12 |       12 |  12 |   0 |          – |      – |        – | $0.53 |    $0.04 |     3.3 |
|   2 | codex  |       12 |   3 |       15 |   6 |   9 |       16.0 |    1.0 |     6.3% | $0.56 |    $0.07 |     4.4 |
|   3 | codex  |       14 |   3 |       18 |   6 |   4 |       21.0 |    3.0 |     9.5% | $0.54 |    $0.09 |     4.6 |
|   4 | codex  |       16 |   4 |       22 |   7 |   4 |       26.6 |    4.6 |     9.4% | $0.58 |    $0.10 |     4.6 |
|   5 | codex  |        8 |   0 |       22 |   5 |   6 |       23.7 |    1.7 |     5.0% | $0.42 |    $0.12 |     4.0 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |        17 |       26 |       28.4 |    2.4 |     7.4% |       – |
| all sources | Chao2     |        17 |       26 |        5.0 |    2.4 |     7.4% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                | where                                                              | first | codex | severity |
|-----|---------------------------------------------------------------------------------------|--------------------------------------------------------------------|------:|------:|----------|
| D1  | Unsupported path-effect metadata can erase valid fallback artwork.                    | packages/svg/src/sceneMetaEffect.ts:32 (effectOf)                  |     – |     0 | low      |
| D2  | Reading the page background ignores opacity on the marked path.                       | packages/svg/src/sceneMetaPages.ts:64 (svgDocumentBackground)      |     – |     0 | low      |
| D3  | Metadata attributes beginning with xmlns are discarded.                               | packages/svg/src/readMeta.ts:62 (collectNamespacedElement)         |     – |     0 | low      |
| D4  | Metadata collection reorders interleaved namespaced siblings.                         | packages/svg/src/readMeta.ts:78 (collectNamespacedElement)         |     – |     0 | medium   |
| D5  | Mixed text and elements lose the surrounding metadata text.                           | packages/svg/src/readMeta.ts:82 (collectNamespacedElement)         |     – |     0 | medium   |
| D6  | Text from an undeclared metadata child is copied into its parent.                     | packages/svg/src/readMeta.ts:83 (collectNamespacedElement)         |     – |     0 | low      |
| D7  | Whitespace-only metadata text disappears during round-trip.                           | packages/svg/src/readMeta.ts:83 (collectNamespacedElement)         |     – |     0 | low      |
| D8  | Deeply nested metadata can exhaust the call stack during SVG import.                  | packages/svg/src/readMeta.ts:80 (collectNamespacedElement)         |     – |     0 | low      |
| D9  | Static corner metadata can revert an external edit to the visible path.               | packages/svg/src/sceneMetaCorners.ts:56 (pathWithCorners)          |     – |     0 | medium   |
| D10 | Import copies the full preceding metadata list for each sibling                       | packages/svg/src/readMeta.ts:62 (collectChildElements)             |     – |     0 | medium   |
| D11 | Merging metadata can reverse the added document's cross-namespace order               | packages/svg/src/mergeMeta.ts:31 (mergeMeta)                       |     – |     0 | low      |
| D12 | Merging metadata can emit elements deliberately left out of the order list            | packages/svg/src/mergeMeta.ts:79 (mergeMeta)                       |     – |     0 | low      |
| D13 | Export reorders interleaved siblings in namespaced metadata.                          | packages/svg/src/metaXml.ts:15 (namespacedElementXml)              |     – |     0 | medium   |
| D14 | Exporting nested namespace metadata can emit unbound XML prefixes.                    | packages/svg/src/metaXml.ts:18 (namespacedElementXml)              |     – |     0 | medium   |
| D15 | Metadata siblings from different namespaces change order on export                    | packages/svg/src/metaXml.ts:74 (metaElementsXml)                   |     – |     0 | medium   |
| D16 | A text-only metadata content list is silently dropped on export                       | packages/svg/src/metaXml.ts:74 (metaElementsXml)                   |     – |     0 | low      |
| D17 | Whitespace-only mixed metadata content loses significant spaces                       | packages/svg/src/namespaceMeta.ts:36 (NamespacedElement.content)   |     – |     0 | medium   |
| D18 | Reusing a metadata element object drops sibling occurrences                           | packages/svg/src/meta/metaXml.ts:105 (metaElementsXml)             |     1 |     5 | medium   |
| D19 | Metadata child collection discards nonbreaking spaces between inline elements         | packages/svg/src/meta/readMeta.ts:44 (orderedContent)              |     1 |     5 | medium   |
| D20 | Dropping an undeclared child also drops explicitly preserved whitespace               | packages/svg/src/meta/readMeta.ts:182 (collectNamespacedElement)   |     1 |     4 | low      |
| D21 | An empty boolean result loses its id and scene fields                                 | packages/svg/src/meta/booleanGroup.ts:56 (booleanGroupSvg)         |     1 |     5 | medium   |
| D22 | Cross-prefix merging changes an input's existing serialization order                  | packages/svg/src/meta/mergeMeta.ts:40 (sequenceOf)                 |     1 |     4 | medium   |
| D23 | An excluded child shifts or shrinks its saved group's box                             | packages/svg/src/meta/sceneMetaFields.ts:122 (groupBoxAttrs)       |     1 |     4 | medium   |
| D24 | Imported detached copies resize their original group's box                            | packages/svg/src/meta/sceneMetaFields.ts:136 (groupPoseOf)         |     1 |     1 | medium   |
| D25 | Empty registry keys are written but ignored on import                                 | packages/svg/src/meta/sceneMetaFields.ts:74 (fieldsOf)             |     1 |     3 | low      |
| D26 | One collapsed page makes the reader discard every page                                | packages/svg/src/meta/sceneMetaPages.ts:33 (isPageSide)            |     1 |     3 | medium   |
| D27 | A hidden background still becomes the reopened document color                         | packages/svg/src/meta/sceneMetaPages.ts:98 (svgDocumentBackground) |     1 |     1 | low      |
| D28 | Incomplete path effect metadata replaces the SVG fallback drawing                     | packages/svg/src/meta/sceneMetaEffect.ts:41 (effectOf)             |     1 |     4 | medium   |
| D29 | Corner metadata overwrites small edits to large paths                                 | packages/svg/src/meta/sceneMetaCorners.ts:51 (close)               |     1 |     2 | low      |
| D30 | Metadata loses inherited xml:space on a second round trip                             | packages/svg/src/meta/readMeta.ts:139 (collectNamespacedElement)   |     2 |     4 | medium   |
| D31 | Mirroring a cornered mark flattens its editable corners on SVG reopen                 | packages/svg/src/meta/sceneMetaCorners.ts:83 (pathWithCorners)     |     2 |     4 | medium   |
| D32 | A background inside a page group is removed without restoring its color               | packages/svg/src/meta/sceneMetaPages.ts:98 (svgDocumentBackground) |     2 |     2 | medium   |
| D33 | A parent group's saved box can change when an inner group's children overflow it      | packages/svg/src/meta/sceneMetaFields.ts:122 (groupBoxAttrs)       |     3 |     1 | medium   |
| D34 | An empty clipped group disappears on SVG reopen                                       | packages/svg/src/meta/sceneMetaFields.ts:124 (groupBoxAttrs)       |     3 |     2 | medium   |
| D35 | Namespace aliases can make metadata attributes invalidate the whole SVG               | packages/svg/src/meta/metaXml.ts:77 (metaAttrList)                 |     3 |     2 | medium   |
| D36 | The metadata depth limit also drops the sibling text that follows the cut-off element | packages/svg/src/meta/readMeta.ts:172 (collectNamespacedElement)   |     4 |     2 | low      |
| D37 | Metadata element IDs are written without the SVG ID scoping option applied            | packages/svg/src/meta/metaXml.ts:21 (namespacedElementXml)         |     4 |     1 | medium   |
| D38 | A page's logical ID can collide with a content element's SVG ID                       | packages/svg/src/meta/sceneMetaPages.ts:18 (pageElements)          |     4 |     2 | medium   |
| D39 | Rotating a saved group in an SVG editor does not rotate its stored box on reopen      | packages/svg/src/meta/sceneMetaFields.ts:135 (groupPoseOf)         |     4 |     1 | medium   |
