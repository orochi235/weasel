# svg.part4_6: saturation

Repeated blind reviews of the area `svg.part4_6` (10 files, 735 lines) at the frozen commit
`6190c203fe`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.29, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.18. `skulkr scour report svg.part4_6` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        8 |   8 |        8 |   8 |   0 |          – |      – |        – | $0.39 |    $0.05 |     1.9 |
|   2 | codex  |        7 |   4 |       12 |   9 |   3 |       18.8 |    6.8 |    36.0% | $0.43 |    $0.07 |     2.0 |
|   3 | codex  |        8 |   4 |       16 |  12 |   1 |       38.0 |   22.0 |    48.2% | $0.42 |    $0.08 |     2.1 |
|   4 | codex  |        7 |   2 |       18 |  11 |   3 |       33.1 |   15.1 |    31.0% | $0.44 |    $0.09 |     1.9 |
|   5 | codex  |        7 |   1 |       19 |  11 |   2 |       43.2 |   24.2 |    27.3% | $0.37 |    $0.11 |     1.7 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| all sources | Chao2     |         5 |       19 |        5.0 |   24.2 |    27.3% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                               | where                                                           | first | codex | severity |
|-----|--------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------|------:|------:|----------|
| D1  | Referenced symbols bypass conditional rendering checks, so their artwork can appear even when the symbol’s language condition fails. | packages/svg/src/use.ts:55,73; packages/svg/src/parse.ts:215    |     – |     0 | medium   |
| D2  | Fitting a dropped SVG scales text padding while leaving its other frame metrics at full size.                                        | packages/svg/src/unpackFiles.ts:45 (scaleDraftData)             |     – |     0 | medium   |
| D3  | Live SVG warming misses the font face used to place text on its first baseline.                                                      | packages/svg/src/warm.ts:31 (svgNeeds)                          |     – |     0 | medium   |
| D4  | Looking up an animation's base value brings back presentation attributes that had been reverted.                                     | packages/svg/src/underlyingValue.ts:24 (underlyingValueOf)      |     – |     0 | medium   |
| D5  | When an SVG is dropped, fitting and centering ignore any content that lies outside a mark's pose.                                    | packages/svg/src/unpackFiles.ts:93 (unpackSvgFiles)             |     – |     0 | medium   |
| D6  | Animations lose the underlying color of paints set to currentColor.                                                                  | packages/svg/src/underlyingValue.ts:26 (underlyingValueOf)      |     – |     0 | medium   |
| D7  | Animations lose font-relative stroke widths as their base value.                                                                     | packages/svg/src/underlyingValue.ts:26 (underlyingValueOf)      |     – |     0 | medium   |
| D8  | A symbol's own opacity is dropped when the symbol is instanced through use.                                                          | packages/svg/src/use.ts:75 (parseUse)                           |     – |     0 | medium   |
| D9  | Reused geometry resolves percentages against the definition's viewport instead of the one where it is used.                          | packages/svg/src/use.ts:72 (parseUse)                           |     – |     0 | medium   |
| D10 | Once the use budget is used up, each rejected target's descendants are still walked.                                                 | packages/svg/src/use.ts:61 (parseUse)                           |     – |     0 | medium   |
| D11 | Failed outline loads are not reported to the warming diagnostic sink.                                                                | packages/svg/src/warm.ts:79 (warmSvg)                           |     – |     0 | medium   |
| D12 | Page backgrounds inside page groups are imported as editable scene marks instead of being treated as the page background             | packages/svg/src/unpack.ts:137 (svgNodesToKitDrafts)            |     – |     0 | medium   |
| D13 | A symbol's own fill is replaced by the enclosing group's fill when the symbol is instanced through use                               | packages/svg/src/use.ts:75 (parseUse)                           |     – |     0 | medium   |
| D14 | A symbol's own transform is discarded when the symbol is referenced through use                                                      | packages/svg/src/use.ts:74 (parseUse)                           |     – |     0 | medium   |
| D15 | A scaled use loses the scaled width of strokes it inherits from an enclosing group                                                   | packages/svg/src/use.ts:53 (parseUse)                           |     – |     0 | medium   |
| D16 | Warm-up can reject on a paint that the serializer removes from the output                                                            | packages/svg/src/warm.ts:24 (svgNeeds)                          |     – |     0 | medium   |
| D17 | An empty import can silently use up a slot in the drop cascade                                                                       | packages/svg/src/unpackFiles.ts:112 (unpackSvgFiles)            |     – |     0 | low      |
| D18 | SVG file ingestion ignores the character encoding named in the XML declaration, so a file in a non-UTF-8 encoding is decoded wrongly | packages/svg/src/unpackFiles.ts:23 (readFileText)               |     – |     0 | low      |
| D19 | Import registers markers permanently even when the drafts that use them are dropped.                                                 | packages/svg/src/unpack.ts:132 (svgNodesToKitDrafts)            |     – |     0 | medium   |
| D20 | Dropping an SVG silently removes saved node locks.                                                                                   | packages/svg/src/unpackFiles.ts:111 (unpackSvgFiles)            |     – |     0 | medium   |
| D21 | An effect that uses another live effect as its source reopens flattened.                                                             | packages/svg/src/unpack.ts:138 (svgNodesToKitDrafts)            |     – |     0 | medium   |
| D22 | Animation base lengths are read in different units from the static shape.                                                            | packages/svg/src/underlyingValue.ts:24 (underlyingValueOf)      |     – |     0 | medium   |
| D23 | SVG opacity animations use the initial value when opacity explicitly specifies inherit.                                              | packages/svg/src/underlyingValue.ts:21 (underlyingValueOf)      |     – |     0 | medium   |
| D24 | Imported marker registrations survive disposal of their scenes.                                                                      | packages/svg/src/unpack.ts:132 (svgNodesToKitDrafts)            |     – |     0 | medium   |
| D25 | A hidden symbol instance is discarded even when hidden content is kept.                                                              | packages/svg/src/use.ts:56 (parseUse)                           |     – |     0 | low      |
| D26 | Symbol branch of use skips systemLanguage/requiredExtensions checks, so a symbol with failing conditions still imports               | packages/svg/src/use.ts:55                                      |     – |     0 | low      |
| D27 | A stroke-box transform inside a use copy measures the original element's stroke instead of the copy's.                               | packages/svg/src/underlyingValue.ts:30 (inheritedValueOf)       |     1 |     1 | medium   |
| D28 | A to-only geometry animation starts from a CSS declaration that was rejected as invalid.                                             | packages/svg/src/underlyingValue.ts:36 (ownValueOf)             |     1 |     3 | medium   |
| D29 | A use inside a definition can be rejected as circular even though the drawing tree is acyclic.                                       | packages/svg/src/use.ts:66 (parseUse)                           |     1 |     2 | low      |
| D30 | Flattening a page group can discard the paint its children inherit from it.                                                          | packages/svg/src/unpack.ts:137 (svgNodesToKitDrafts)            |     1 |     1 | medium   |
| D31 | Fit bounds can omit visible children of a clipped mark.                                                                              | packages/svg/src/unpackFiles.ts:58 (treeBounds)                 |     1 |     1 | low      |
| D32 | Flat SVG groups make file placement copy a quadratic number of child entries.                                                        | packages/svg/src/unpackFiles.ts:57 (treeBounds)                 |     1 |     5 | medium   |
| D33 | A resolved outline face that fails to load can pass SVG warm-up without a diagnostic.                                                | packages/svg/src/warm.ts:100 (loadOutlinesOf)                   |     1 |     4 | medium   |
| D34 | Zero kerning loses its effect on import without an import warning.                                                                   | packages/svg/src/unreadProperties.ts:54 (UNREAD_INHERITED)      |     1 |     3 | low      |
| D35 | Percent-encoded local use references are not resolved, so their instances are lost.                                                  | packages/svg/src/use.ts:61 (parseUse)                           |     2 |     2 | medium   |
| D36 | Hidden use targets consume the use budget and can exhaust it, suppressing visible instances.                                         | packages/svg/src/use.ts:80 (parseUse)                           |     2 |     1 | medium   |
| D37 | A to-only radius animation loses the base radius implied by the shape's other axis.                                                  | packages/svg/src/underlyingValue.ts:25 (underlyingValueOf)      |     2 |     4 | medium   |
| D38 | Paint-order is reported as an import loss even when the stroke is invisible and the order has no effect.                             | packages/svg/src/unreadProperties.ts:27 (paintsInOrder)         |     2 |     1 | low      |
| D39 | A symbol instance resolves percentage geometry against the outer viewport instead of the symbol's own.                               | packages/svg/src/use.ts:98 (drawSymbol)                         |     3 |     3 | medium   |
| D40 | Paint-order is reported as an import loss for a straight line, whose fill cannot draw, so the order has no effect.                   | packages/svg/src/unreadProperties.ts:28 (paintsInOrder)         |     3 |     1 | low      |
| D41 | Fitting a dropped SVG leaves the visible width of strokes out of the bounds.                                                         | packages/svg/src/unpackFiles.ts:59 (treeBounds)                 |     3 |     1 | medium   |
| D42 | The mark option documents a child requirement that the importer does not enforce.                                                    | packages/svg/src/unpack.ts:89 (SvgNodesToKitDraftsOptions.mark) |     3 |     1 | low      |
| D43 | Fit bounds include hidden SVG layers, so dropping a file can shrink and displace its visible art.                                    | packages/svg/src/unpackFiles.ts:55 (treeBounds)                 |     4 |     1 | medium   |
| D44 | Inert descendants of a use target are charged to the use expansion budget on every copy, though they draw nothing.                   | packages/svg/src/use.ts:115 (spend)                             |     4 |     1 | medium   |
| D45 | Dropping an SVG file flattens registered live path effects instead of reopening them as live effects.                                | packages/svg/src/unpackFiles.ts:127 (unpackSvgFiles)            |     5 |     1 | medium   |
