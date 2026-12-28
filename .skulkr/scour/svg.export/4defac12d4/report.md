# svg.export: saturation

Repeated blind reviews of the area `svg.export` (13 files, 1627 lines) at the frozen commit
`4defac12d4`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.36, or 40 occasions have run.
Stopped: D25 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.24. `skulkr ledger report svg.export` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |       20 |  20 |       20 |  20 |   0 |          – |      – |        – | $1.01 |    $0.05 |     5.4 |
|   2 | codex  |       16 |   5 |       25 |  14 |  11 |       29.5 |    4.5 |    15.1% | $0.90 |    $0.08 |     4.6 |
|   3 | codex  |       19 |   8 |       33 |  19 |   6 |       53.1 |   20.1 |    26.3% | $0.91 |    $0.09 |     4.5 |
|   4 | codex  |       16 |   1 |       34 |  15 |   9 |       43.4 |    9.4 |    15.1% | $0.80 |    $0.11 |     4.2 |
|   5 | codex  |       17 |   4 |       38 |  17 |   8 |       52.5 |   14.5 |    15.6% | $0.93 |    $0.12 |     4.4 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| claude      | Chao2     |         8 |        2 |        2.0 |    0.0 |    25.9% |       – |
| codex       | Chao2     |        16 |       46 |       64.8 |   18.8 |    17.7% |       – |
| all sources | Chao2     |        24 |       48 |        5.0 |   19.2 |    18.4% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                | where                                                                           | first | codex | severity |
|-----|-------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------------|------:|------:|----------|
| D1  | A container with a zero-width stroke lets an ancestor's stroke reach its 'inherit' children on export | packages/svg/src/kitInherits.ts:57 (markInherits), also :41 (groupPaintFromKit) |     – |     0 | medium   |
| D2  | svgStrokeFromKit writes a paintless stroke even when it has no marker, contrary to its doc            | packages/svg/src/kitPaint.ts:33 (svgStrokeFromKit)                              |     – |     0 | low      |
| D3  | Unpainted groups with copies lose inherited paint in the copies on export                             | packages/svg/src/fromKit.ts:206 (svgNodesFromKit)                               |     – |     0 | medium   |
| D4  | Custom leaf paint is discarded when its source node inherits paint                                    | packages/svg/src/fromKit.ts:185 (svgNodesFromKit)                               |     – |     0 | medium   |
| D5  | Text export clamps both padding axes to the shorter side                                              | packages/svg/src/kitLeaf.ts:206 (svgTextFromKit)                                |     – |     0 | medium   |
| D6  | Keeping a path frame for its stroke stretches a world-space radial fill                               | packages/svg/src/kitLeaf.ts:164 (leafOnOutline)                                 |     – |     0 | medium   |
| D7  | Deduplicating supplied painters by ID can remove a painter that would claim another node              | packages/svg/src/givenPainters.ts:19 (withGivenPainters)                        |     – |     0 | low      |
| D8  | Export calls a pose composition method without its receiver, losing `this`                            | packages/svg/src/fromKit.ts:111 (svgNodesFromKit)                               |     – |     0 | medium   |
| D9  | Exporting symmetry copies repeats the original nodes' XML IDs, producing duplicate IDs                | packages/svg/src/fromKit.ts:201 (svgNodesFromKit)                               |     – |     0 | medium   |
| D10 | Text padding without paint or clipping loses the editable outer box on export                         | packages/svg/src/kitLeaf.ts:119 (svgLeafFromKit)                                |     – |     0 | medium   |
| D11 | Exporting a selection drops the selected node's inherited paint.                                      | packages/svg/src/sceneSvgWalk.ts:137 (sceneSvgNodes)                            |     – |     0 | medium   |
| D12 | Region export renders a derived mark's stored path when its derivation is missing.                    | packages/svg/src/sceneSvgWalk.ts:170 (sceneSvgNodes)                            |     – |     0 | medium   |
| D13 | Region SVG export omits pose-driven clips.                                                            | packages/svg/src/regionSvgNodes.ts:126 (regionSvgNodes)                         |     – |     0 | medium   |
| D14 | Region export draws the operands of boolean groups.                                                   | packages/svg/src/regionSvgNodes.ts:121 (regionSvgNodes)                         |     – |     0 | high     |
| D15 | Region export loses inherited paint on derived paths.                                                 | packages/svg/src/regionSvgNodes.ts:81 (derivedNodes)                            |     – |     0 | medium   |
| D16 | Region export ignores a derived node's own rotation and transform.                                    | packages/svg/src/regionSvgNodes.ts:148 (regionSvgNodes)                         |     – |     0 | medium   |
| D17 | Region culling ignores bounds from an explicitly supplied painter.                                    | packages/svg/src/regionSvgNodes.ts:143 (regionSvgNodes)                         |     – |     0 | medium   |
| D18 | Region culling discards children that reach the region through copies.                                | packages/svg/src/regionSvgNodes.ts:143 (regionSvgNodes)                         |     – |     0 | medium   |
| D19 | Region export bypasses a supplied painter for a node with a derived path.                             | packages/svg/src/regionSvgNodes.ts:148 (regionSvgNodes)                         |     – |     0 | medium   |
| D20 | SVG region export passes a reduced node to the copy callback.                                         | packages/svg/src/regionSvgNodes.ts:127 (regionSvgNodes)                         |     – |     0 | medium   |
| D21 | A derived mark with no current path exports its authored fallback.                                    | packages/svg/src/regionSvgNodes.ts:148 (regionSvgNodes)                         |     – |     0 | medium   |
| D22 | Strict SVG export silently drops vertex colors on derived geometry.                                   | packages/svg/src/regionSvgNodes.ts:148 (regionSvgNodes)                         |     – |     0 | medium   |
| D23 | SVG export isolates the alpha of painter groups that draw with inherited alpha.                       | packages/svg/src/painterLeaf.ts:97 (lowerGroup)                                 |     – |     0 | medium   |
| D24 | Painter text gradients move with the painter frame even when they are in world units                  | packages/svg/src/painterLeaf.ts:79 (lowerCommands)                              |     – |     0 | medium   |
| D25 | Selection SVG fixes its viewBox before the selected fonts load                                        | packages/svg/src/export/documentSvg.ts:84 (exportDocumentSvg)                   |     1 |     5 | medium   |
| D26 | Document node loss warnings disappear without a callback                                              | packages/svg/src/export/documentSvgNodes.ts:69 (documentSvgNodes)               |     1 |     1 | low      |
| D27 | Painter text rewraps when its wrap width differs from its alignment width                             | packages/svg/src/export/commandLeaves.ts:31 (textLeafOf)                        |     1 |     5 | medium   |
| D28 | Scaled painter text loses the base size of relative runs                                              | packages/svg/src/export/commandLeaves.ts:97 (styledRuns)                        |     1 |     2 | medium   |
| D29 | Region export loses page clips at the start of its walk                                               | packages/svg/src/export/regionSvgNodes.ts:58 (regionSvgNodes)                   |     1 |     5 | medium   |
| D30 | A framed text mark loses its children on document round-trip                                          | packages/svg/src/export/fromKit.ts:214 (svgNodesFromKit)                        |     1 |     4 | medium   |
| D31 | Overlapping export roots give the same scene node duplicate SVG IDs                                   | packages/svg/src/export/fromKit.ts:223 (svgNodesFromKit)                        |     1 |     3 | medium   |
| D32 | Built-in text shadows and equivalent painter commands produce different falloff                       | packages/svg/src/export/kitLeaf.ts:123 (svgLeafFromKit)                         |     1 |     1 | low      |
| D33 | Explicit roots below a hidden group are exported visible                                              | packages/svg/src/export/fromKit.ts:224 (svgNodesFromKit)                        |     1 |     5 | medium   |
| D34 | Painter image commands silently lose nearest-neighbor sampling                                        | packages/svg/src/export/commandLeaves.ts:117 (imageLeavesOf)                    |     1 |     5 | medium   |
| D35 | Exported connectors use parent-local coordinates as world coordinates                                 | packages/svg/src/export/sceneSvgWalk.ts:220 (walkWith)                          |     1 |     1 | high     |
| D36 | Derived outline clips disappear from SVG                                                              | packages/svg/src/export/fromKit.ts:132 (svgNodesFromKit)                        |     1 |     2 | medium   |
| D37 | An explicit source-over blend isolates painter commands in SVG                                        | packages/svg/src/export/painterLeaf.ts:112 (isolates)                           |     1 |     1 | medium   |
| D38 | Justifying wrapped painter text discards its separate alignment                                       | packages/svg/src/export/commandLeaves.ts:32 (textLeafOf)                        |     1 |     5 | medium   |
| D39 | Filled fallback rectangles vanish in export                                                           | packages/svg/src/export/kitLeaf.ts:138 (svgLeafFromKit)                         |     1 |     3 | high     |
| D40 | A rotated three-sided polygon turns around the wrong center                                           | packages/svg/src/export/kitLeaf.ts:184 (leafOnOutline)                          |     1 |     1 | medium   |
| D41 | Custom silhouette clips resolve against a stripped scene node                                         | packages/svg/src/export/sceneSvgWalk.ts:189 (walkWith)                          |     1 |     3 | medium   |
| D42 | A hidden page run becomes visible in document export                                                  | packages/svg/src/export/documentSvgNodes.ts:35 (documentTops)                   |     1 |     1 | medium   |
| D43 | Document export bypasses a registered painter for a live path effect                                  | packages/svg/src/export/sceneSvgWalk.ts:222 (walkWith)                          |     1 |     5 | medium   |
| D44 | Every exported sprite re-encodes and embeds its entire sheet                                          | packages/svg/src/export/commandLeaves.ts:141 (imageLeavesOf)                    |     1 |     2 | medium   |
| D45 | A cropped image loses edge pixels when its source rectangle extends outside the bitmap                | packages/svg/src/export/commandLeaves.ts:124 (imageLeavesOf)                    |     2 |     4 | medium   |
| D46 | Masked painter text can break shaped ligatures on export                                              | packages/svg/src/export/commandLeaves.ts:28 (textLeafOf)                        |     2 |     1 | medium   |
| D47 | Copy transforms move world-space gradients on export                                                  | packages/svg/src/export/fromKit.ts:204 (svgNodesFromKit)                        |     2 |     1 | medium   |
| D48 | Built-in text stretches world-space radial gradients under a skew or uneven scale                     | packages/svg/src/export/kitLeaf.ts:219 (svgTextFromKit)                         |     2 |     2 | medium   |
| D49 | Core's labels are absent from SVG rendering                                                           | packages/svg/src/export/sceneSvgWalk.ts:216 (walkWith)                          |     2 |     3 | medium   |
| D50 | Painter inheritance supplies parent paint for fields the node does not inherit                        | packages/svg/src/export/sceneSvgWalk.ts:230 (walkWith)                          |     3 |     2 | medium   |
| D51 | SVG hierarchy can reverse the canvas layer order                                                      | packages/svg/src/export/sceneSvgWalk.ts:202 (walkWith)                          |     3 |     1 | medium   |
| D52 | A painter's over-children drawing is painted underneath the children                                  | packages/svg/src/export/painterLeaf.ts:57 (svgFromPainter)                      |     3 |     2 | medium   |
| D53 | An empty boolean result loses its identity and node metadata on export                                | packages/svg/src/export/fromKit.ts:192 (svgNodesFromKit)                        |     3 |     1 | medium   |
| D54 | A derived mark's world-space paint rotates with the mark on export                                    | packages/svg/src/export/sceneSvgWalk.ts:174 (walkWith)                          |     3 |     2 | medium   |
| D55 | A caller's namespace mapping can silently erase scene metadata on reopen                              | packages/svg/src/export/documentSvg.ts:74 (exportDocumentSvg)                   |     3 |     1 | low      |
| D56 | Region export can cull text before warming the face that puts it inside the region                    | packages/svg/src/export/regionSvg.ts:72 (exportRegionSvg)                       |     3 |     1 | medium   |
| D57 | A no-op color matrix makes a strict SVG export fail                                                   | packages/svg/src/export/painterLeaf.ts:119 (lowerGroup)                         |     3 |     2 | low      |
| D58 | Region culling drops custom drawings that extend beyond their pose                                    | packages/svg/src/export/regionSvgNodes.ts:70 (regionSvgNodes)                   |     4 |     1 | medium   |
| D59 | Painter text with an explicit infinite wrap width writes an infinite SVG box                          | packages/svg/src/export/commandLeaves.ts:31 (textLeafOf)                        |     5 |     1 | medium   |
| D60 | Padded text resolves bounds-relative paints against the outer frame                                   | packages/svg/src/export/kitLeaf.ts:220 (svgTextFromKit)                         |     5 |     1 | medium   |
| D61 | A page on a hidden layer loses its page marker in document SVG                                        | packages/svg/src/export/sceneSvgWalk.ts:213 (walkWith)                          |     5 |     1 | medium   |
| D62 | A derived node with no result shows its authored fallback path only in document SVG                   | packages/svg/src/export/sceneSvgWalk.ts:233 (walkWith)                          |     5 |     1 | medium   |
