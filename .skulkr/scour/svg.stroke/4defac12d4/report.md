# svg.stroke: saturation

Repeated blind reviews of the area `svg.stroke` (11 files, 986 lines) at the frozen commit
`4defac12d4`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.37, or 40 occasions have run.
Stopped: D40 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.38. `skulkr ledger report svg.stroke` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |       11 |  11 |       11 |  11 |   0 |          – |      – |        – | $0.53 |    $0.05 |     3.6 |
|   2 | codex  |       12 |   5 |       16 |   9 |   7 |       18.9 |    2.9 |    15.3% | $0.60 |    $0.07 |     4.3 |
|   3 | codex  |       13 |   2 |       18 |   7 |   4 |       22.1 |    4.1 |    12.4% | $0.65 |    $0.10 |     4.7 |
|   4 | codex  |       11 |   1 |       19 |   7 |   3 |       25.1 |    6.1 |    11.6% | $0.52 |    $0.12 |     3.7 |
|   5 | codex  |       13 |   1 |       20 |   7 |   2 |       29.8 |    9.8 |    10.2% | $0.54 |    $0.14 |     4.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |        17 |       23 |       30.7 |    7.7 |     9.8% |       – |
| all sources | Chao2     |        17 |       23 |        5.0 |    7.7 |     9.8% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                      | where                                                                | first | codex | severity |
|-----|-------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------|------:|------:|----------|
| D1  | Seating arrowheads shifts the coordinates of the shaft's bounds-relative paint.                             | packages/svg/src/seatedHeads.ts:57 (withSeatedHeads)                 |     – |     0 | medium   |
| D2  | Dash density is decided before marker insets shorten the shaft.                                             | packages/svg/src/resolvedDashes.ts:34 (pathDashes)                   |     – |     0 | low      |
| D3  | A seated head that consumes the whole shaft leaves the full stroke visible.                                 | packages/svg/src/seatedHeads.ts:44 (cutShaft)                        |     – |     0 | medium   |
| D4  | Seating markers moves a bounds-relative stroke gradient.                                                    | packages/svg/src/seatedHeads.ts:58 (withSeatedHeads)                 |     – |     0 | medium   |
| D5  | Fixed-angle seated markers shift along the head angle instead of the shaft tangent.                         | packages/svg/src/seatedHeads.ts:57 (withSeatedHeads)                 |     – |     0 | medium   |
| D6  | Cutting a shaft for an end marker removes mid markers on the cut segment.                                   | packages/svg/src/seatedHeads.ts:58 (withSeatedHeads)                 |     – |     0 | medium   |
| D7  | Splitting a path assigns vertex widths to the wrong anchors.                                                | packages/svg/src/openSubpathFill.ts:94 (pathAsSvgDraws)              |     – |     0 | medium   |
| D8  | Splitting a path changes the bounds used to position its object-bounding-box gradient.                      | packages/svg/src/openSubpathFill.ts:78 (pathAsSvgDraws)              |     – |     0 | medium   |
| D9  | A trimmed path loses its ID when SVG export wraps it in a group.                                            | packages/svg/src/openSubpathFill.ts:101 (drawsAsGroup)               |     – |     0 | medium   |
| D10 | Splitting a stroke can change which subpath paints on top.                                                  | packages/svg/src/openSubpathFill.ts:113 (withFill)                   |     – |     0 | low      |
| D11 | An inherited fill can paint a path whose open geometry should remain unfilled.                              | packages/svg/src/openSubpathFill.ts:89 (pathAsSvgDraws)              |     – |     0 | medium   |
| D12 | Splitting an outlined stroke erases zero-length subpaths reached by its trim                                | packages/svg/src/openSubpathFill.ts:131 (trimOnPart)                 |     – |     0 | medium   |
| D13 | Splitting a marked stroke paints overlapping shafts twice                                                   | packages/svg/src/openSubpathFill.ts:109 (strokeParts)                |     – |     0 | medium   |
| D14 | Splitting a path strips the explicit no-fill from its first stroke piece, so an inherited fill can paint it | packages/svg/src/openSubpathFill.ts:192 (pathAsSvgDraws)             |     – |     0 | medium   |
| D15 | Splitting a path can lose the original bounding box used to position a gradient it inherits.                | packages/svg/src/openSubpathFill.ts:190 (pathAsSvgDraws)             |     – |     0 | medium   |
| D16 | Projecting a trim onto each part measures the entire path again every time.                                 | packages/svg/src/openSubpathFill.ts:131 (trimOnPart)                 |     – |     0 | medium   |
| D17 | An outline with private markers can lose the stroke on reimport                                             | packages/svg/src/strokeOutlineSvg.ts:167 (withOutlinedStroke)        |     – |     0 | medium   |
| D18 | A nonfinite dash becomes a solid shaft after an SVG round trip                                              | packages/svg/src/strokeOutlineSvg.ts:76 (outlinedStrokeAttrs)        |     – |     0 | medium   |
| D19 | Outlined strokes repaint fixed-color marker heads in the shaft color                                        | packages/svg/src/strokeOutlineSvg.ts:117 (strokeOutlineXml)          |     – |     0 | medium   |
| D20 | An outlined non-scaling stroke scales with its SVG                                                          | packages/svg/src/strokeOutlineSvg.ts:117 (strokeOutlineXml)          |     – |     0 | medium   |
| D21 | Outlined strokes lose their trim when the SVG is reopened                                                   | packages/svg/src/strokeOutlineSvg.ts:72 (outlinedStrokeAttrs)        |     – |     0 | medium   |
| D22 | A missing per-vertex width shifts later widths onto earlier anchors                                         | packages/svg/src/strokeOutlineSvg.ts:80 (outlinedStrokeAttrs)        |     – |     0 | medium   |
| D23 | Outlined marker geometry is given a stroke whose paint has been stripped                                    | packages/svg/src/strokeOutlineSvg.ts:97 (kitStroke)                  |     – |     0 | low      |
| D24 | Converting a stroke to an outline shifts its bounds-relative gradient stops.                                | packages/svg/src/strokeOutlineSvg.ts:116 (strokeOutlineXml)          |     – |     0 | medium   |
| D25 | Trimmed pixel-unit dashes take their phase from the unscaled path length                                    | packages/svg/src/trimmedStroke.ts:58 (strokeRuns)                    |     – |     0 | medium   |
| D26 | Marked outlined strokes restart a global trim in each subpath instead of trimming across the whole path     | packages/svg/src/trimmedStroke.ts:25 (withTrimDrawn)                 |     – |     0 | medium   |
| D27 | Outlined trimmed strokes reopen on import with the entire stroke visible, losing the trim                   | packages/svg/src/trimmedStroke.ts:25 (withTrimDrawn)                 |     – |     0 | medium   |
| D28 | A trimmed stroke loses its ID when split from the fill.                                                     | packages/svg/src/trimmedStroke.ts:39 (withTrimDrawn)                 |     – |     0 | medium   |
| D29 | An explicit full stroke trim makes a filled path fail animated path export                                  | packages/svg/src/trimmedStroke.ts:32 (withTrimDrawn)                 |     – |     0 | medium   |
| D30 | Non-scaling dash phase is measured on the wrong rounded corner under an uneven scale                        | packages/svg/src/trimmedStroke.ts:64 (phasedForRoot)                 |     – |     0 | medium   |
| D31 | Trimmed rotated paths can inherit an ancestor's fill instead of their resolved fill                         | packages/svg/src/trimmedStroke.ts:38 (withTrimDrawn)                 |     – |     0 | medium   |
| D32 | Export loses the option that disables the varying-width bevel fallback                                      | packages/svg/src/strokeOutlineSvg.ts:249 (withOutlinedStroke)        |     – |     0 | medium   |
| D33 | Unwrapping an outlined stroke also removes the wrapper's clip                                               | packages/svg/src/strokeOutlineSvg.ts:205 (unwrapStrokeGroup)         |     – |     0 | medium   |
| D34 | An outlined marker callback sees a different opacity from the kit renderer                                  | packages/svg/src/strokeOutlineSvg.ts:142 (kitStroke)                 |     – |     0 | medium   |
| D35 | An outlined stroke at zero width can still paint a solid marker                                             | packages/svg/src/strokeOutlineSvg.ts:190 (ownPaintHeads)             |     – |     0 | medium   |
| D36 | An outlined marker with its own paint loses even-odd holes                                                  | packages/svg/src/strokeOutlineSvg.ts:171 (strokeOutlineXml)          |     – |     0 | medium   |
| D37 | Outlined marker gradients stay aligned to the document instead of turning with the marker                   | packages/svg/src/strokeOutlineSvg.ts:190 (ownPaintHeads)             |     – |     0 | medium   |
| D38 | A marker's own fill covers the inner half of its line-painted outline                                       | packages/svg/src/strokeOutlineSvg.ts:175 (strokeOutlineXml)          |     – |     0 | medium   |
| D39 | A marker outline's gradient uses the ring's expanded box instead of the head's box                          | packages/svg/src/strokeOutlineSvg.ts:193 (ownPaintHeads)             |     – |     0 | low      |
| D40 | The huge stroke bounds benchmark command points to a nonexistent file                                       | packages/svg/src/stroke/hugeStrokeBounds.bench.ts:6 (file header)    |     1 |     5 | low      |
| D41 | A screen-width aligned stroke treats unfilled open contours as filled                                       | packages/svg/src/stroke/alignedPathStroke.ts:34 (alignedPathCopyXml) |     1 |     5 | medium   |
| D42 | Zooming out crops a non-scaling outer stroke at its mask boundary                                           | packages/svg/src/stroke/alignedPathStroke.ts:44 (alignedPathCopyXml) |     1 |     5 | medium   |
| D43 | Trimmed rounded corners can acquire two mid markers                                                         | packages/svg/src/stroke/trimmedStroke.ts:49 (withTrimDrawn)          |     1 |     5 | medium   |
| D44 | Trim-split copies lose the source ID used for decoration                                                    | packages/svg/src/stroke/openSubpathFill.ts:126 (drawsAsGroup)        |     1 |     5 | medium   |
| D45 | A seated arrow cuts the wrong length from a non-scaling shaft                                               | packages/svg/src/stroke/seatCut.ts:28 (seatCutOf)                    |     1 |     5 | medium   |
| D46 | A cut shaft can inherit the unseated marker definition                                                      | packages/svg/src/stroke/seatedHeads.ts:47 (withSeatedHeads)          |     1 |     4 | medium   |
| D47 | Inside-aligned dashed rectangles measure dashes on a different perimeter                                    | packages/svg/src/stroke/alignedPathStroke.ts:34 (alignedPathCopyXml) |     1 |     3 | medium   |
| D48 | Moving mid markers to a carrier reverses their paint order with the end marker                              | packages/svg/src/stroke/seatedHeads.ts:43 (withSeatedHeads)          |     1 |     4 | medium   |
| D49 | Dash normalization measures a multi-subpath stroke before its heads shorten it                              | packages/svg/src/stroke/resolvedDashes.ts:37 (pathDashes)            |     1 |     5 | low      |
| D50 | A removed mid-marker registration can make a rounded path fully opaque                                      | packages/svg/src/stroke/midMarks.ts:19 (midsNeedOwnPath)             |     1 |     2 | medium   |
| D51 | Rounded-corner mid markers multiply after an SVG round trip                                                 | packages/svg/src/stroke/midMarks.ts:19 (midsNeedOwnPath)             |     2 |     1 | medium   |
| D52 | The mid-marker carrier can lose its tangent at translated coordinates                                       | packages/svg/src/stroke/midMarks.ts:36 (midSitesPath)                |     2 |     3 | low      |
| D53 | A rounded path can draw inherited mid markers both on its shaft and on its carrier                          | packages/svg/src/stroke/strokeOutlineSvg.ts:259 (privateMidMarker)   |     2 |     2 | medium   |
| D54 | An outer pixel-aligned stroke can disappear when its gradient has a zero-height bounding box                | packages/svg/src/stroke/alignedPathStroke.ts:35 (alignedPathCopyXml) |     2 |     1 | medium   |
| D55 | Translucent mid markers darken the stroke at rounded corners                                                | packages/svg/src/stroke/outlinedStroke.ts:43 (strokedInParts)        |     2 |     1 | medium   |
| D56 | A normalized solid dash loses the dash offset an animation can use                                          | packages/svg/src/stroke/resolvedDashes.ts:30 (resolvedDash)          |     3 |     1 | low      |
| D57 | Mid markers on an auxiliary path lose the line's stroke opacity                                             | packages/svg/src/stroke/strokeOutlineSvg.ts:268 (strokeMarksXml)     |     3 |     1 | medium   |
| D58 | Mid-marker carriers change the coordinate frame of box-relative stroke paint                                | packages/svg/src/stroke/strokeOutlineSvg.ts:267 (strokeMarksXml)     |     4 |     1 | medium   |
| D59 | A translucent trim with no markers can unnecessarily bake a screen width                                    | packages/svg/src/stroke/outlinedStroke.ts:20 (strokeRunsOf)          |     5 |     1 | medium   |
