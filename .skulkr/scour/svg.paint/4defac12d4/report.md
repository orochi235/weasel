# svg.paint: saturation

Repeated blind reviews of the area `svg.paint` (11 files, 1344 lines) at the frozen commit
`4defac12d4`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.36, or 40 occasions have run.
Stopped: D24 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.23. `skulkr ledger report svg.paint` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        9 |   8 |        8 |   8 |   0 |          – |      – |        – | $0.70 |    $0.09 |     3.4 |
|   2 | codex  |        8 |   4 |       12 |   9 |   3 |       18.8 |    6.8 |    36.0% | $0.53 |    $0.10 |     2.6 |
|   3 | codex  |        8 |   4 |       16 |  11 |   3 |       29.4 |   13.4 |    37.6% | $0.54 |    $0.11 |     2.6 |
|   4 | codex  |       11 |   3 |       19 |  10 |   5 |       26.5 |    7.5 |    22.1% | $0.58 |    $0.12 |     3.3 |
|   5 | codex  |        7 |   1 |       20 |  11 |   3 |       36.1 |   16.1 |    23.6% | $0.61 |    $0.15 |     2.8 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| claude      | Chao2     |         8 |        1 |        1.0 |    0.0 |     0.0% |       – |
| codex       | Chao2     |        16 |       24 |       40.9 |   16.9 |    22.1% |       – |
| all sources | Chao2     |        24 |       25 |        5.0 |   20.2 |    23.9% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                             | where                                                                   | first | codex | severity |
|-----|--------------------------------------------------------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------------|------:|------:|----------|
| D1  | A group's fill="currentColor" is resolved at the group, so a child that sets its own color is imported as inheriting the group's resolved color instead of its own | packages/svg/src/groupPaint.ts:24 (setsFill / inheritsFrom, groupPaint) |     – |     0 | low      |
| D2  | Clipping a gradient ramp can discard the color after its last hard stop                                                                                            | packages/svg/src/gradientStops.ts:109 (sampledStops)                    |     – |     0 | medium   |
| D3  | A sibling drawn for an outlined stroke inherits the path's fill opacity                                                                                            | packages/svg/src/groupPaintXml.ts:82 (fitLeafXml)                       |     – |     0 | medium   |
| D4  | A gradient stop with an invalid color loses its independent opacity                                                                                                | packages/svg/src/gradientStops.ts:38 (readStops)                        |     – |     0 | low      |
| D5  | Linear RGB gradients are exported so that SVG viewers show an sRGB midpoint                                                                                        | packages/svg/src/gradients.ts:23 (rampAttrs)                            |     – |     0 | medium   |
| D6  | A gradient's href can resolve to a non-gradient element such as a rectangle and take coordinates from it                                                           | packages/svg/src/gradientChain.ts:14 (hrefTarget)                       |     1 |     1 | low      |
| D7  | Generated paint and clip IDs can collide with node IDs.                                                                                                            | packages/svg/src/paintServers.ts:36 (PaintServerRegistry.register)      |     – |     0 | medium   |
| D8  | An escaped fragment in a marker key points to the wrong SVG ID                                                                                                     | packages/svg/src/paintServers.ts:109 (markerId)                         |     – |     0 | low      |
| D9  | Exported clips fill open subpaths that the renderer excludes                                                                                                       | packages/svg/src/paintServers.ts:171 (toDefsXml)                        |     – |     0 | medium   |
| D10 | IDs on metadata elements can collide with generated paint IDs on export.                                                                                           | packages/svg/src/paintServers.ts:34 (PaintServerRegistry)               |     – |     0 | medium   |
| D11 | Custom markers lose their registered identity when exported under an ID prefix.                                                                                    | packages/svg/src/paintServers.ts:162 (toDefsXml)                        |     – |     0 | medium   |
| D12 | Transparent paint-server fallback colors become fully opaque.                                                                                                      | packages/svg/src/paintServers.ts:207 (paintFallback)                    |     – |     0 | medium   |
| D13 | Namespace aliases make private gradient definitions disappear                                                                                                      | packages/svg/src/readGradients.ts:43 (collectGradients)                 |     – |     0 | medium   |
| D14 | A long gradient template chain can throw out of parseSvg                                                                                                           | packages/svg/src/readGradients.ts:89 (inheritedAttr)                    |     – |     0 | low      |
| D15 | Percentage coordinates of userSpaceOnUse gradients resolve against the definition's viewport instead of the referencing element's                                  | packages/svg/src/readGradients.ts:163 (coord)                           |     – |     0 | medium   |
| D16 | objectBoundingBox gradient coordinates accept the numeric prefix of an invalid value instead of rejecting it                                                       | packages/svg/src/readGradients.ts:137 (num)                             |     – |     0 | low      |
| D17 | A gradient template href with whitespace around its fragment URL is not resolved, so inherited stops are lost                                                      | packages/svg/src/readGradients.ts:84 (hrefTarget)                       |     – |     0 | low      |
| D18 | Inherited gradient stops resolve currentColor against the template gradient instead of the derived gradient                                                        | packages/svg/src/readGradients.ts:111 (inheritedStops)                  |     2 |     1 | medium   |
| D19 | An inherited interpolation space overrides the derived gradient's own aliased attribute                                                                            | packages/svg/src/readGradients.ts:20 (readInterpolate)                  |     – |     0 | low      |
| D20 | A degenerate linear gradient (zero-length vector) paints the first stop instead of the last                                                                        | packages/svg/src/readGradients.ts:180 (readLinearGradient)              |     – |     0 | medium   |
| D21 | Explicit inheritance of vector-effect loses non-scaling strokes.                                                                                                   | packages/svg/src/readPaint.ts:118 (isNonScalingStroke)                  |     – |     0 | low      |
| D22 | Unknown stroke color functions import as black outlines.                                                                                                           | packages/svg/src/readPaint.ts:32 (readPaint)                            |     – |     0 | low      |
| D23 | An unrecognized private blend value suppresses a supported SVG blend                                                                                               | packages/svg/src/paint/readGradients.ts:31 (readInterpolate)            |     1 |     1 | low      |
| D24 | A mirrored child can lose its mirrored bounds gradient                                                                                                             | packages/svg/src/paint/groupPaint.ts:52 (inheritsFrom)                  |     1 |     5 | medium   |
| D25 | An opaque text run can inherit its group's translucent fill                                                                                                        | packages/svg/src/paint/groupPaintXml.ts:66 (START_TAG)                  |     1 |     3 | medium   |
| D26 | A marker draw's winding rule is lost when the same path data was already registered                                                                                | packages/svg/src/paint/paintServers.ts:124 (markerId)                   |     1 |     4 | low      |
| D27 | Whole-element opacity leaves registered markers' own paints visible                                                                                                | packages/svg/src/paint/fadePaint.ts:35 (markerTo)                       |     1 |     3 | medium   |
| D28 | Held gradients bypass the registered SVG writer                                                                                                                    | packages/svg/src/paint/paintServers.ts:228 (paintServerXml)             |     1 |     5 | medium   |
| D29 | Clipping a perceptual ramp can change the visible blend in a plain span                                                                                            | packages/svg/src/paint/gradientStops.ts:83 (writtenRamp)                |     1 |     1 | medium   |
| D30 | A native SVG ramp can darken a transparent fade on export                                                                                                          | packages/svg/src/paint/gradients.ts:58 (gradientXml)                    |     1 |     1 | medium   |
| D31 | Text drops markers when its stroke paint is none                                                                                                                   | packages/svg/src/paint/readPaint.ts:176 (coreStroke)                    |     2 |     2 | medium   |
| D32 | SVG gradients change color when their stops have different opacities                                                                                               | packages/svg/src/paint/gradientStops.ts:40 (readStops)                  |     2 |     1 | medium   |
| D33 | Invalid suffixes on gradient offsets are read as valid numbers                                                                                                     | packages/svg/src/paint/gradientStops.ts:17 (parseRatio)                 |     2 |     4 | low      |
| D34 | A held gradient loses its template's gradientTransform                                                                                                             | packages/svg/src/paint/readGradients.ts:103 (collectGradients)          |     2 |     1 | low      |
| D35 | Native sRGB gradients import with Oklab interpolation                                                                                                              | packages/svg/src/paint/readGradients.ts:29 (readInterpolate)            |     3 |     1 | medium   |
| D36 | Zero-length kit linear gradients change from the first stop to the last on export                                                                                  | packages/svg/src/paint/gradients.ts:60 (gradientXml)                    |     3 |     1 | low      |
| D37 | Unsupported external paint references discard their explicit fallback colors                                                                                       | packages/svg/src/paint/readPaint.ts:35 (readPaint)                      |     3 |     2 | medium   |
| D38 | An out-of-range stop makes SVG export throw on CSS variable colors elsewhere in the ramp                                                                           | packages/svg/src/paint/gradientStops.ts:85 (writtenRamp)                |     3 |     2 | medium   |
| D39 | A radial gradient with a negative radius remains a drawable paint                                                                                                  | packages/svg/src/paint/readGradients.ts:231 (readRadialGradient)        |     4 |     1 | low      |
| D40 | Stroke-dependent marker variants collapse to one drawing on import                                                                                                 | packages/svg/src/paint/paintServers.ts:121 (markerId)                   |     4 |     1 | medium   |
| D41 | A gradient can acquire another definition's held transform                                                                                                         | packages/svg/src/paint/readPaint.ts:42 (readPaint)                      |     4 |     1 | low      |
| D42 | A template's private interpolation overrides a derived gradient's explicit SVG interpolation                                                                       | packages/svg/src/paint/readGradients.ts:29 (readInterpolate)            |     5 |     1 | medium   |
