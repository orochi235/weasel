# svg.unpack: saturation

Repeated blind reviews of the area `svg.unpack` (12 files, 1226 lines) at the frozen commit
`4defac12d4`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.36, or 40 occasions have run.
Stopped: fewer than 1 defect per thousand lines estimated unseen (0.92). The next defect should cost about $0.17. `skulkr ledger report svg.unpack` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |       13 |  13 |       13 |  13 |   0 |          – |      – |        – | $0.73 |    $0.06 |     4.3 |
|   2 | codex  |       12 |   6 |       19 |  13 |   6 |       26.0 |    7.0 |    27.0% | $0.52 |    $0.07 |     3.0 |
|   3 | codex  |       12 |   3 |       22 |  11 |   7 |       27.8 |    5.8 |    18.2% | $0.53 |    $0.08 |     3.1 |
|   4 | codex  |       12 |   2 |       24 |   6 |  12 |       25.1 |    1.1 |     5.1% | $0.64 |    $0.10 |     3.4 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         4 |       24 |       25.1 |    1.1 |     5.1% |       – |
| all sources | Chao2     |         4 |       24 |        4.0 |    1.1 |     5.1% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                               | where                                                           | first | codex | severity |
|-----|--------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------|------:|------:|----------|
| D1  | A live path effect can reference a draft that was skipped during import                                                              | packages/svg/src/draftSpecs.ts:57 (svgDraftSpecs)               |     – |     0 | medium   |
| D2  | Framed text recovery ignores the inner group's opacity                                                                               | packages/svg/src/draftWalk.ts:124 (visitFramedText)             |     – |     0 | low      |
| D3  | Framed text recovery drops the text element's own opacity                                                                            | packages/svg/src/draftWalk.ts:126 (visitFramedText)             |     – |     0 | medium   |
| D4  | Framed text recovery drops opacity animation bindings                                                                                | packages/svg/src/draftWalk.ts:131 (visitFramedText)             |     – |     0 | medium   |
| D5  | Clipped mark import counts static opacity twice in an animated fade                                                                  | packages/svg/src/draftWalk.ts:67 (visitFaded)                   |     – |     0 | medium   |
| D6  | Rotated framed text can import with its box dimensions swapped                                                                       | packages/svg/src/draftWalk.ts:127 (visitFramedText)             |     – |     0 | medium   |
| D7  | An unrecognized MIME charset suppresses a usable XML encoding declaration                                                            | packages/svg/src/fileText.ts:23 (encodingOf)                    |     – |     0 | low      |
| D8  | An explicitly endian-tagged UTF-16 SVG without a BOM is decoded as UTF-8                                                             | packages/svg/src/fileText.ts:19 (encodingOf)                    |     – |     0 | low      |
| D9  | Fitting a dropped SVG scales text padding while leaving its other frame metrics at full size.                                        | packages/svg/src/unpackFiles.ts:45 (scaleDraftData)             |     – |     0 | medium   |
| D10 | When an SVG is dropped, fitting and centering ignore any content that lies outside a mark's pose.                                    | packages/svg/src/unpackFiles.ts:93 (unpackSvgFiles)             |     – |     0 | medium   |
| D11 | Page backgrounds inside page groups are imported as editable scene marks instead of being treated as the page background             | packages/svg/src/unpack.ts:137 (svgNodesToKitDrafts)            |     – |     0 | medium   |
| D12 | An empty import can silently use up a slot in the drop cascade                                                                       | packages/svg/src/unpackFiles.ts:112 (unpackSvgFiles)            |     – |     0 | low      |
| D13 | SVG file ingestion ignores the character encoding named in the XML declaration, so a file in a non-UTF-8 encoding is decoded wrongly | packages/svg/src/unpackFiles.ts:23 (readFileText)               |     – |     0 | low      |
| D14 | Import registers markers permanently even when the drafts that use them are dropped.                                                 | packages/svg/src/unpack.ts:132 (svgNodesToKitDrafts)            |     – |     0 | medium   |
| D15 | Dropping an SVG silently removes saved node locks.                                                                                   | packages/svg/src/unpackFiles.ts:111 (unpackSvgFiles)            |     – |     0 | medium   |
| D16 | An effect that uses another live effect as its source reopens flattened.                                                             | packages/svg/src/unpack.ts:138 (svgNodesToKitDrafts)            |     – |     0 | medium   |
| D17 | Imported marker registrations survive disposal of their scenes.                                                                      | packages/svg/src/unpack.ts:132 (svgNodesToKitDrafts)            |     – |     0 | medium   |
| D18 | Flattening a page group can discard the paint its children inherit from it.                                                          | packages/svg/src/unpack.ts:137 (svgNodesToKitDrafts)            |     – |     0 | medium   |
| D19 | Fit bounds can omit visible children of a clipped mark.                                                                              | packages/svg/src/unpackFiles.ts:58 (treeBounds)                 |     – |     0 | low      |
| D20 | Flat SVG groups make file placement copy a quadratic number of child entries.                                                        | packages/svg/src/unpackFiles.ts:57 (treeBounds)                 |     – |     0 | medium   |
| D21 | Fitting a dropped SVG leaves the visible width of strokes out of the bounds.                                                         | packages/svg/src/unpackFiles.ts:59 (treeBounds)                 |     – |     0 | medium   |
| D22 | The mark option documents a child requirement that the importer does not enforce.                                                    | packages/svg/src/unpack.ts:89 (SvgNodesToKitDraftsOptions.mark) |     – |     0 | low      |
| D23 | Fit bounds include hidden SVG layers, so dropping a file can shrink and displace its visible art.                                    | packages/svg/src/unpackFiles.ts:55 (treeBounds)                 |     – |     0 | medium   |
| D24 | Dropping an SVG file flattens registered live path effects instead of reopening them as live effects.                                | packages/svg/src/unpackFiles.ts:127 (unpackSvgFiles)            |     – |     0 | medium   |
| D25 | A framed text leaf's opacity is not applied to its shadow, which imports unchanged                                                   | packages/svg/src/unpack/draftWalk.ts:144 (visitFramedText)      |     1 |     4 | medium   |
| D26 | An outer clip on a boolean mark is discarded on import                                                                               | packages/svg/src/unpack/draftWalk.ts:51 (clippedMark)           |     1 |     4 | medium   |
| D27 | File placement scales the measured width of a non-scaling stroke                                                                     | packages/svg/src/unpack/unpackFiles.ts:98 (unpackSvgFiles)      |     1 |     3 | medium   |
| D28 | Dropping a document SVG discards the exported page clip                                                                              | packages/svg/src/unpack/draftWalk.ts:130 (visitPage)            |     1 |     3 | medium   |
| D29 | Clipping a shape that inherits its paint can erase that paint                                                                        | packages/svg/src/unpack/draftTakes.ts:25 (groupTakes)           |     1 |     2 | medium   |
| D30 | A mark predicate that depends on the clip loses the mark it claimed                                                                  | packages/svg/src/unpack/draftWalk.ts:53 (clippedMark)           |     1 |     3 | medium   |
| D31 | An empty boolean result contributes its operands' bounds to file fitting                                                             | packages/svg/src/unpack/draftBounds.ts:23 (draftScene)          |     1 |     1 | medium   |
| D32 | An effect containing only an empty nested effect leaves a phantom fallback group                                                     | packages/svg/src/unpack/draftSpecs.ts:59 (svgDraftSpecs)        |     1 |     1 | low      |
| D33 | A clipped effect loses its clip when its source is available                                                                         | packages/svg/src/unpack/draftSpecs.ts:79 (svgDraftSpecs)        |     1 |     2 | medium   |
| D34 | A generic UTF-16 MIME charset misdecodes a big-endian SVG                                                                            | packages/svg/src/unpack/fileText.ts:26 (encodingOf)             |     1 |     2 | low      |
| D35 | A rotated clipping group applies its pose transform to an outline that is already transformed                                        | packages/svg/src/unpack/draftWalk.ts:113 (visitGroup)           |     1 |     2 | medium   |
| D36 | Dropping a file with multiple empty fallback effects inserts an empty wrapper                                                        | packages/svg/src/unpack/unpackFiles.ts:89 (unpackSvgFiles)      |     1 |     2 | medium   |
| D37 | A fully transparent shape counts toward fit bounds and can dominate the file's fit                                                   | packages/svg/src/unpack/draftBounds.ts:21 (draftScene)          |     1 |     2 | medium   |
| D38 | An animated group opacity leaves the group's reconstructed background and border frozen                                              | packages/svg/src/unpack/draftWalk.ts:122 (visitGroup)           |     2 |     2 | medium   |
| D39 | Flattening a mark's children group can revive a disabled stroke                                                                      | packages/svg/src/unpack/draftTakes.ts:35 (takesThrough)         |     2 |     3 | medium   |
| D40 | Fit-clamping measures non-scaling strokes as though the canvas were at 100% zoom                                                     | packages/svg/src/unpack/draftBounds.ts:41 (drawnDraftBounds)    |     2 |     2 | medium   |
| D41 | A hidden mark element hides siblings that SVG still draws                                                                            | packages/svg/src/unpack/draftWalk.ts:159 (visitMark)            |     2 |     1 | medium   |
| D42 | Shapes with neither fill nor stroke count toward fit bounds and can shrink and displace visible imports                              | packages/svg/src/unpack/draftBounds.ts:41 (drawnDraftBounds)    |     2 |     2 | medium   |
| D43 | Reopening a live path effect drops its declared minimum size                                                                         | packages/svg/src/unpack/draftSpecs.ts:79 (svgDraftSpecs)        |     2 |     1 | low      |
| D44 | Legacy-encoded files fall back to UTF-8 when the XML declaration extends past 256 bytes                                              | packages/svg/src/unpack/fileText.ts:25 (encodingOf)             |     3 |     2 | low      |
| D45 | A marker with its own paint stays visible on an invisible path                                                                       | packages/svg/src/unpack/draftLeaf.ts:103 (leafDraft)            |     3 |     2 | medium   |
| D46 | Drop placement measures baked effect paths that the scene replaces with the live effect's own result                                 | packages/svg/src/unpack/unpackFiles.ts:88 (unpackSvgFiles)      |     3 |     2 | medium   |
| D47 | A replacement mark paint leaks into its SVG siblings                                                                                 | packages/svg/src/unpack/draftWalk.ts:163 (visitMark)            |     4 |     1 | medium   |
| D48 | A retained clipped empty group contributes no bounds to its parent                                                                   | packages/svg/src/unpack/draftWalk.ts:119 (visitGroup)           |     4 |     1 | low      |
