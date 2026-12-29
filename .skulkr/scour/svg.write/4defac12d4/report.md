# svg.write: saturation

Repeated blind reviews of the area `svg.write` (10 files, 1258 lines) at the frozen commit
`4defac12d4`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.37, or 40 occasions have run.
Stopped: D31 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.28. `skulkr ledger report svg.write` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |       12 |  11 |       11 |  11 |   0 |          – |      – |        – | $0.60 |    $0.05 |     3.3 |
|   2 | codex  |       11 |   5 |       16 |  10 |   6 |       20.2 |    4.2 |    20.7% | $0.48 |    $0.07 |     2.3 |
|   3 | codex  |       12 |   2 |       18 |   6 |   8 |       19.5 |    1.5 |     7.6% | $0.67 |    $0.10 |     3.4 |
|   4 | codex  |        9 |   2 |       20 |   7 |   5 |       23.7 |    3.7 |    11.0% | $0.53 |    $0.11 |     3.0 |
|   5 | codex  |       16 |   3 |       23 |   8 |   4 |       29.4 |    6.4 |    10.8% | $0.68 |    $0.13 |     4.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |        17 |       37 |       62.4 |   25.4 |    21.6% |       – |
| all sources | Chao2     |        17 |       37 |        5.0 |   25.4 |    21.6% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                   | where                                                               | first | codex | severity |
|-----|------------------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------|------:|------:|----------|
| D1  | The automatic viewBox crops live text that overflows its box.                                                                            | packages/svg/src/serializeBounds.ts:24 (svgBoundsOf)                |     – |     0 | medium   |
| D2  | Adding a display decoration to a hidden node produces invalid XML.                                                                       | packages/svg/src/serialize.ts:176 (nodeXml)                         |     – |     0 | medium   |
| D3  | A stroke-only trim exports with the original untrimmed framing.                                                                          | packages/svg/src/serialize.ts:61 (serializeSvg)                     |     – |     0 | medium   |
| D4  | The automatic viewBox can crop a non-scaling stroke when a group scales its geometry down.                                               | packages/svg/src/serializeBounds.ts:30 (svgBoundsOf)                |     – |     0 | medium   |
| D5  | A decorated stylesheet containing a CDATA terminator makes the serialized SVG malformed.                                                 | packages/svg/src/serialize.ts:95 (serializeSvg)                     |     – |     0 | low      |
| D6  | The automatic viewBox ignores clipping imposed by ancestors.                                                                             | packages/svg/src/serializeBounds.ts:20 (svgBoundsOf)                |     – |     0 | medium   |
| D7  | The automatic viewBox can crop text converted to outlines.                                                                               | packages/svg/src/serialize.ts:61 (serializeSvg)                     |     – |     0 | medium   |
| D8  | Decoration can rename the element ID that associates SVG content with its animations.                                                    | packages/svg/src/serialize.ts:166 (nodeXml)                         |     – |     0 | medium   |
| D9  | The automatic viewBox crops visible text stroke extending beyond the text box.                                                           | packages/svg/src/serializeBounds.ts:31 (svgBoundsOf)                |     – |     0 | medium   |
| D10 | Pretty export can remove the opening delimiter of a valid XML comment                                                                    | packages/svg/src/prettyXml.ts:28 (prettyXml)                        |     – |     0 | low      |
| D11 | Pretty serialization adds whitespace character data inside elements under xml:space="preserve"                                           | packages/svg/src/prettyXml.ts:50 (prettyXml)                        |     – |     0 | low      |
| D12 | Pretty export corrupts valid XML that the decoration hook supplies                                                                       | packages/svg/src/prettyXml.ts:2 (prettyXml)                         |     – |     0 | medium   |
| D13 | Pretty printing inserts whitespace text into empty metadata elements                                                                     | packages/svg/src/prettyXml.ts:38 (prettyXml)                        |     – |     0 | low      |
| D14 | Pretty printing reformats mixed content whose first child is an element, changing its text                                               | packages/svg/src/prettyXml.ts:38 (prettyXml)                        |     – |     0 | medium   |
| D15 | Generated definition IDs are not reserved against authored node IDs, producing duplicate IDs and ambiguous fragment references on export | packages/svg/src/serialize.ts:47                                    |     – |     0 | medium   |
| D16 | Pretty printing can insert spaces into prefixed SVG text                                                                                 | packages/svg/src/prettyXml.ts:55 (prettyXml)                        |     – |     0 | low      |
| D17 | Export prefixes geometry IDs but leaves metadata IDs shared                                                                              | packages/svg/src/serializeOptions.ts:72 (SerializeOptions.idPrefix) |     1 |     1 | low      |
| D18 | Stylesheet-only animation silently leaves outlined strokes behind                                                                        | packages/svg/src/serialize.ts:198 (nodeXml)                         |     – |     0 | medium   |
| D19 | Bounds retain invisible geometry on a trimmed stroke-only path                                                                           | packages/svg/src/serializeBounds.ts:87 (inked)                      |     – |     0 | medium   |
| D20 | Inline SVG decoration can crop content outside its resting view box                                                                      | packages/svg/src/serialize.ts:66 (serializeSvg)                     |     – |     0 | medium   |
| D21 | A non-scaling stroke makes the view box omit its correctly scaled marker                                                                 | packages/svg/src/serializeBounds.ts:46 (leafBox)                    |     – |     0 | medium   |
| D22 | A stored dash offset is lost when a solid stroke later animates its dash pattern                                                         | packages/svg/src/strokeAttrs.ts:123 (dashAttrs)                     |     – |     0 | medium   |
| D23 | Text strokes silently lose their calligraphic nib                                                                                        | packages/svg/src/strokeAttrs.ts:69 (coreStrokeAttrs)                |     – |     0 | medium   |
| D24 | Live SVG warming misses the font face used to place text on its first baseline.                                                          | packages/svg/src/warm.ts:31 (svgNeeds)                              |     – |     0 | medium   |
| D25 | Failed outline loads are not reported to the warming diagnostic sink.                                                                    | packages/svg/src/warm.ts:79 (warmSvg)                               |     – |     0 | medium   |
| D26 | Warm-up can reject on a paint that the serializer removes from the output                                                                | packages/svg/src/warm.ts:24 (svgNeeds)                              |     – |     0 | medium   |
| D27 | A resolved outline face that fails to load can pass SVG warm-up without a diagnostic.                                                    | packages/svg/src/warm.ts:100 (loadOutlinesOf)                       |     – |     0 | medium   |
| D28 | A group with a non-finite dash reads back as a different stroke                                                                          | packages/svg/src/strokeAttrs.ts:140 (dashAttrs)                     |     – |     0 | low      |
| D29 | A text stroke with a no-line dash exports a solid line                                                                                   | packages/svg/src/strokeAttrs.ts:90 (coreStrokeAttrs)                |     – |     0 | medium   |
| D30 | A zero-width text stroke disappears on SVG round-trip                                                                                    | packages/svg/src/strokeAttrs.ts:78 (coreStrokeAttrs)                |     – |     0 | low      |
| D31 | A same-name tag inside a comment misplaces another node's decoration                                                                     | packages/svg/src/write/decorateXml.ts:30 (closeOf)                  |     1 |     5 | medium   |
| D32 | A copied group's paint decoration bleeds into children with their own paints                                                             | packages/svg/src/write/serialize.ts:297 (groupXml)                  |     1 |     2 | medium   |
| D33 | The default viewBox clips baked pixel-width outlines under scaled groups                                                                 | packages/svg/src/write/serializeBounds.ts:54 (leafBox)              |     1 |     4 | medium   |
| D34 | An unused open subpath can dominate the default viewBox                                                                                  | packages/svg/src/write/serializeBounds.ts:47 (leafBox)              |     1 |     4 | medium   |
| D35 | A group's paint reset can erase an explicit text opacity on wrapped runs                                                                 | packages/svg/src/write/serialize.ts:182 (nodeXml)                   |     1 |     1 | medium   |
| D36 | Trim splitting drops the source decoration of a copied path                                                                              | packages/svg/src/write/pathForm.ts:15 (strokesAsWritten)            |     1 |     3 | medium   |
| D37 | Warming live SVG skips run fonts that its default viewBox measures                                                                       | packages/svg/src/write/warm.ts:36 (svgNeeds)                        |     1 |     3 | medium   |
| D38 | An inherited mid marker is drawn on both the rounded shaft and the marker carrier                                                        | packages/svg/src/write/serialize.ts:211 (leafInherits)              |     1 |     1 | medium   |
| D39 | A reduced output size can clip a non-scaling stroke in the default viewBox                                                               | packages/svg/src/write/serialize.ts:65 (serializeSvg)               |     1 |     4 | medium   |
| D40 | A custom namespace can displace the writer's private SVG namespace                                                                       | packages/svg/src/write/serialize.ts:79 (serializeSvg)               |     1 |     5 | medium   |
| D41 | Decoration can duplicate a valid namespaced attribute whose local name contains a period                                                 | packages/svg/src/write/decorateXml.ts:21 (withDecoration)           |     1 |     4 | medium   |
| D42 | Clip bounding boxes admit artwork the SVG fully clips out into the automatic viewBox                                                     | packages/svg/src/write/serializeBounds.ts:27 (svgBoundsOf)          |     2 |     2 | medium   |
| D43 | Outlined paths suppress warnings for unregistered markers                                                                                | packages/svg/src/write/serialize.ts:341 (pathXml)                   |     2 |     2 | low      |
| D44 | Warming skips lazy paint used by an outlined marker                                                                                      | packages/svg/src/write/warm.ts:26 (svgNeeds)                        |     2 |     4 | medium   |
| D45 | A missing separate mid-marker path drops the shaft's opacity                                                                             | packages/svg/src/write/serialize.ts:371 (pathXml)                   |     2 |     3 | medium   |
| D46 | Rotating a circular path expands its automatic viewBox                                                                                   | packages/svg/src/write/serializeBounds.ts:55 (leafBox)              |     2 |     4 | medium   |
| D47 | Measuring a stretched rounded path redraws its corners                                                                                   | packages/svg/src/write/serializeBounds.ts:77 (nonScalingBox)        |     3 |     1 | medium   |
| D48 | Pretty printing changes the ordered metadata that parses back                                                                            | packages/svg/src/write/prettyXml.ts:63 (prettyXml)                  |     3 |     1 | low      |
| D49 | A name on the SVG root can collide with a minted paint or clip ID                                                                        | packages/svg/src/write/serialize.ts:55 (serializeSvg)               |     4 |     2 | medium   |
| D50 | Text loses the retained width and dash of a stroke with no paint                                                                         | packages/svg/src/write/strokeAttrs.ts:79 (coreStrokeAttrs)          |     4 |     1 | medium   |
| D51 | A fully trimmed path still emits an empty wrapper when it has a frame                                                                    | packages/svg/src/write/serialize.ts:292 (groupXml)                  |     5 |     1 | low      |
| D52 | Coverage declares shrink-to-fit round-tripped although the writer bakes it away                                                          | packages/svg/src/write/coverage.ts:24 (NODE_COVERAGE)               |     5 |     1 | low      |
| D53 | A zero-width path can still draw a user-sized marker                                                                                     | packages/svg/src/write/strokeAttrs.ts:141 (strokeAttrsFor)          |     5 |     1 | medium   |
