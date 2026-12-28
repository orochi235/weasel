# svg.references: saturation

Repeated blind reviews of the area `svg.references` (10 files, 1218 lines) at the frozen commit
`4defac12d4`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.36, or 40 occasions have run.
Stopped: D48 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.23. `skulkr ledger report svg.references` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |       10 |  10 |       10 |  10 |   0 |          – |      – |        – | $0.43 |    $0.04 |     2.6 |
|   2 | codex  |       14 |   8 |       18 |  12 |   6 |       24.0 |    6.0 |    25.0% | $0.63 |    $0.06 |     3.7 |
|   3 | codex  |       13 |   3 |       21 |  10 |   6 |       26.6 |    5.6 |    16.9% | $0.63 |    $0.08 |     3.4 |
|   4 | codex  |       12 |   2 |       23 |  10 |   5 |       30.5 |    7.5 |    15.3% | $0.55 |    $0.10 |     3.4 |
|   5 | codex  |       13 |   3 |       26 |  12 |   3 |       45.2 |   19.2 |    17.2% | $0.53 |    $0.11 |     2.9 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| claude      | Chao2     |         8 |        0 |        0.0 |    0.0 |     0.0% |       – |
| codex       | Chao2     |        16 |       31 |       46.3 |   15.3 |    18.9% |       – |
| all sources | Chao2     |        24 |       31 |        5.0 |   15.7 |    19.3% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                               | where                                                            | first | codex | severity |
|-----|--------------------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------|------:|------:|----------|
| D1  | Marker reference offsets treat absolute length units as raw numbers                                                                  | packages/svg/src/markerAttrs.ts:18 (markerRef)                   |     – |     0 | low      |
| D2  | Percent-escaped fragment URLs can resolve to an element whose ID is the literal percent-spelled string                               | packages/svg/src/fragment.ts:16 (atFragment)                     |     – |     0 | low      |
| D3  | Generated marker definitions pass a fake stroke to marker geometry callbacks                                                         | packages/svg/src/markerDefs.ts:102 (markerDefXml)                |     – |     0 | medium   |
| D4  | Exported even-odd marker drawings lose their fill rule, so their holes are filled                                                    | packages/svg/src/markerDefs.ts:129 (markerDefXml)                |     – |     0 | medium   |
| D5  | Marker clipping discards strokes that intersect the viewport because it tests an undersized ink box                                  | packages/svg/src/markerViewport.ts:72 (partsWithin)              |     – |     0 | low      |
| D6  | Paint server indexing can select a later duplicate id                                                                                | packages/svg/src/elements.ts:27 (collectElementsByTag)           |     – |     0 | low      |
| D7  | Referenced symbols bypass conditional rendering checks, so their artwork can appear even when the symbol’s language condition fails. | packages/svg/src/use.ts:55,73; packages/svg/src/parse.ts:215     |     – |     0 | medium   |
| D8  | A symbol's own opacity is dropped when the symbol is instanced through use.                                                          | packages/svg/src/use.ts:75 (parseUse)                            |     – |     0 | medium   |
| D9  | Reused geometry resolves percentages against the definition's viewport instead of the one where it is used.                          | packages/svg/src/use.ts:72 (parseUse)                            |     – |     0 | medium   |
| D10 | Once the use budget is used up, each rejected target's descendants are still walked.                                                 | packages/svg/src/use.ts:61 (parseUse)                            |     – |     0 | medium   |
| D11 | A symbol's own fill is replaced by the enclosing group's fill when the symbol is instanced through use                               | packages/svg/src/use.ts:75 (parseUse)                            |     – |     0 | medium   |
| D12 | A symbol's own transform is discarded when the symbol is referenced through use                                                      | packages/svg/src/use.ts:74 (parseUse)                            |     – |     0 | medium   |
| D13 | A scaled use loses the scaled width of strokes it inherits from an enclosing group                                                   | packages/svg/src/use.ts:53 (parseUse)                            |     – |     0 | medium   |
| D14 | A hidden symbol instance is discarded even when hidden content is kept.                                                              | packages/svg/src/use.ts:56 (parseUse)                            |     – |     0 | low      |
| D15 | Symbol branch of use skips systemLanguage/requiredExtensions checks, so a symbol with failing conditions still imports               | packages/svg/src/use.ts:55                                       |     – |     0 | low      |
| D16 | A use inside a definition can be rejected as circular even though the drawing tree is acyclic.                                       | packages/svg/src/use.ts:66 (parseUse)                            |     – |     0 | low      |
| D17 | Percent-encoded local use references are not resolved, so their instances are lost.                                                  | packages/svg/src/use.ts:61 (parseUse)                            |     – |     0 | medium   |
| D18 | Hidden use targets consume the use budget and can exhaust it, suppressing visible instances.                                         | packages/svg/src/use.ts:80 (parseUse)                            |     – |     0 | medium   |
| D19 | A symbol instance resolves percentage geometry against the outer viewport instead of the symbol's own.                               | packages/svg/src/use.ts:98 (drawSymbol)                          |     – |     0 | medium   |
| D20 | Inert descendants of a use target are charged to the use expansion budget on every copy, though they draw nothing.                   | packages/svg/src/use.ts:115 (spend)                              |     – |     0 | medium   |
| D21 | Clip reader skips display/visibility checks, so a hidden clip shape still clips imported content                                     | packages/svg/src/readClips.ts:49                                 |     – |     0 | medium   |
| D22 | A clip-path set on a clipPath element is silently ignored                                                                            | packages/svg/src/readClips.ts:45 (collectClipPaths)              |     – |     0 | medium   |
| D23 | A clip-path set explicitly to inherit is dropped instead of taking the parent's clip reference                                       | packages/svg/src/readClips.ts:92 (clipFor)                       |     – |     0 | medium   |
| D24 | Prefixed SVG marker definitions cannot be resolved.                                                                                  | packages/svg/src/readMarkers.ts:55 (ingestMarkers)               |     – |     0 | low      |
| D25 | Percentage marker references are used as raw coordinates.                                                                            | packages/svg/src/readMarkers.ts:154 (markerRef)                  |     – |     0 | medium   |
| D26 | Zero-sized marker viewports still produce drawable markers.                                                                          | packages/svg/src/readMarkers.ts:237 (markerEntryFrom)            |     – |     0 | medium   |
| D27 | Marker child transforms scale geometry but leave outline width unchanged.                                                            | packages/svg/src/readMarkers.ts:292 (markerEntryFrom)            |     – |     0 | medium   |
| D28 | Explicit positive marker angles fall back to zero.                                                                                   | packages/svg/src/readMarkers.ts:169 (markerOrient)               |     – |     0 | low      |
| D29 | Marker opacity is discarded for a single filled part.                                                                                | packages/svg/src/readMarkers.ts:290 (markerEntryFrom)            |     – |     0 | medium   |
| D30 | Marker viewport dimensions ignore SVG length units.                                                                                  | packages/svg/src/readMarkers.ts:239 (markerEntryFrom)            |     – |     0 | low      |
| D31 | Marker paths ignore the SVG fill-rule.                                                                                               | packages/svg/src/readMarkers.ts:303 (markerEntryFrom)            |     – |     0 | medium   |
| D32 | Context-stroke marker paint ignores its own paint opacity.                                                                           | packages/svg/src/readMarkers.ts:187 (markerPaint)                |     – |     0 | medium   |
| D33 | A clip definition with one unsupported child silently clips with a partial outline                                                   | packages/svg/src/readClips.ts:33 (collectClipPaths)              |     – |     0 | medium   |
| D34 | Setting clip-path to its initial value (none) emits an unsupported-clip warning                                                      | packages/svg/src/readClips.ts:70 (clipFor)                       |     – |     0 | low      |
| D35 | A clip path with no geometry leaves the whole target visible instead of clipping all of it                                           | packages/svg/src/readClips.ts:50 (collectClipPaths)              |     – |     0 | medium   |
| D36 | Image pattern import treats dimensions as unitless numbers.                                                                          | packages/svg/src/patterns.ts:136 (readImagePattern)              |     – |     0 | medium   |
| D37 | Image pattern import stretches images that use default aspect-ratio fitting.                                                         | packages/svg/src/patterns.ts:145 (readImagePattern)              |     – |     0 | medium   |
| D38 | Image pattern import ignores the image's opacity.                                                                                    | packages/svg/src/patterns.ts:148 (readImagePattern)              |     – |     0 | medium   |
| D39 | Image pattern import ignores the image's display setting.                                                                            | packages/svg/src/patterns.ts:148 (readImagePattern)              |     – |     0 | medium   |
| D40 | Malformed tile attributes can pass import and then cause export to throw.                                                            | packages/svg/src/patterns.ts:114 (readPattern)                   |     – |     0 | medium   |
| D41 | Image pattern visibility ignores the pattern's ancestors.                                                                            | packages/svg/src/patterns.ts:183 (pictureOpacity)                |     – |     0 | medium   |
| D42 | A conditional shape can cut a clip even when its language condition fails                                                            | packages/svg/src/readClips.ts:91 (rendersInClip)                 |     – |     0 | low      |
| D43 | Imported marker geometry escapes its default viewport clip                                                                           | packages/svg/src/readMarkers.ts:182 (drawnMarkerFrom)            |     – |     0 | medium   |
| D44 | A marker clips both axes even when CSS only clips one                                                                                | packages/svg/src/references/markerViewport.ts:37 (clipsOverflow) |     1 |     1 | low      |
| D45 | Gradient marker paint is replaced by the shaft's paint on SVG export                                                                 | packages/svg/src/references/markerDefs.ts:161 (markerPaintAttrs) |     1 |     1 | medium   |
| D46 | A hidden clip child can erase an unrelated clip by creating a false dependency cycle                                                 | packages/svg/src/references/readClips.ts:68 (clipsNamedBy)       |     1 |     4 | medium   |
| D47 | Overlapping even-odd marker parts cancel each other's fill                                                                           | packages/svg/src/references/readMarkers.ts:251 (drawnMarkerFrom) |     1 |     5 | medium   |
| D48 | A zero-area marker viewBox still renders a marker                                                                                    | packages/svg/src/references/readMarkers.ts:189 (drawnMarkerFrom) |     1 |     5 | medium   |
| D49 | Reopening exported stroke-dependent markers reuses the first stroke's geometry                                                       | packages/svg/src/references/readMarkers.ts:97 (ingestMarkers)    |     1 |     5 | medium   |
| D50 | An explicit user-space content unit disables an otherwise supported image pattern                                                    | packages/svg/src/references/patterns.ts:164 (readImagePattern)   |     1 |     5 | medium   |
| D51 | A pattern with explicit auto image sizing is stretched to the tile size                                                              | packages/svg/src/references/patterns.ts:171 (readImagePattern)   |     1 |     3 | medium   |
| D52 | The use budget rescans every descendant of a subtree it skips                                                                        | packages/svg/src/references/use.ts:117 (drawnCount)              |     1 |     3 | medium   |
| D53 | A marker's open stroke loses its butt caps and sharp joins on import                                                                 | packages/svg/src/references/markerViewport.ts:49 (partOutline)   |     1 |     4 | medium   |
| D54 | A marker with an invalid overflow value escapes its default viewport clip                                                            | packages/svg/src/references/markerViewport.ts:37 (clipsOverflow) |     2 |     1 | low      |
| D55 | An origin written as pattern x and y moves the tile boundary without moving its artwork                                              | packages/svg/src/references/patterns.ts:92 (patternBoxAttrs)     |     2 |     1 | medium   |
| D56 | A percent-escaped clip reference creates a false dependency cycle through its unused fallback                                        | packages/svg/src/references/readClips.ts:65 (clipsNamedBy)       |     2 |     4 | medium   |
| D57 | Fixed-angle markers ignore rotations baked into the referencing path                                                                 | packages/svg/src/references/readMarkers.ts:207 (drawnMarkerFrom) |     2 |     1 | medium   |
| D58 | A referenced symbol loses its own x and y positioning                                                                                | packages/svg/src/references/use.ts:98 (drawSymbol)               |     2 |     1 | low      |
| D59 | A fully transparent marker stroke disables viewport clipping of the marker's visible fill                                            | packages/svg/src/references/markerViewport.ts:85 (partsWithin)   |     2 |     2 | medium   |
| D60 | Marker import loses SVG's implicit fill closure for callers using openFill none                                                      | packages/svg/src/references/readMarkers.ts:268 (drawnMarkerFrom) |     2 |     2 | medium   |
| D61 | Marker export fills open contours whose kit fill is disabled                                                                         | packages/svg/src/references/markerDefs.ts:118 (markerDefXml)     |     2 |     3 | medium   |
| D62 | Bitmap pattern references ignore tile settings inherited from the pattern they reference                                             | packages/svg/src/references/patterns.ts:159 (readImagePattern)   |     3 |     3 | medium   |
| D63 | A raw clip ID can resolve to a different clip when its own definition is unsupported                                                 | packages/svg/src/references/readClips.ts:156 (namedClip)         |     3 |     2 | low      |
| D64 | The sized marker IDs documented in the SVG README do not match the IDs export writes                                                 | packages/svg/src/references/markerDefs.ts:75 (markerDefOf)       |     3 |     1 | low      |
| D65 | User-space markers are imported with stroke-relative sizing                                                                          | packages/svg/src/references/readMarkers.ts:197 (drawnMarkerFrom) |     4 |     1 | medium   |
| D66 | A reused symbol resolves gradient percentages against the outer viewport instead of the symbol's own                                 | packages/svg/src/references/use.ts:103 (drawSymbol)              |     4 |     1 | medium   |
| D67 | Percentage tile dimensions of an image pattern are resolved in the definition's viewport for every consumer                          | packages/svg/src/references/patterns.ts:167 (readImagePattern)   |     5 |     1 | medium   |
| D68 | A symbol instance with a zero-sized viewport still draws its children                                                                | packages/svg/src/references/use.ts:83 (parseUse)                 |     5 |     1 | medium   |
| D69 | Marker parts with different transformed stroke widths silently acquire one outline width                                             | packages/svg/src/references/readMarkers.ts:246 (drawnMarkerFrom) |     5 |     1 | medium   |
