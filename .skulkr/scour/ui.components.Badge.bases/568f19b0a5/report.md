# ui.components.Badge.bases: saturation

Repeated blind reviews of the area `ui.components.Badge.bases` (14 files, 1554 lines) at the frozen commit
`568f19b0a5`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D4 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.23. `skulkr scour report ui.components.Badge.bases` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.21 |    $0.21 |     0.2 |
|   2 | codex  |        1 |   1 |        2 |   2 |   0 |        2.5 |    0.5 |    33.3% | $0.14 |    $0.18 |     0.1 |
|   3 | codex  |        9 |   9 |       11 |  11 |   0 |       47.7 |   36.7 |    90.9% | $0.29 |    $0.06 |     1.3 |
|   4 | codex  |       13 |   6 |       17 |  10 |   7 |       22.4 |    5.4 |    28.4% | $0.33 |    $0.06 |     1.6 |
|   5 | codex  |        9 |   1 |       18 |   8 |   4 |       24.4 |    6.4 |    18.8% | $0.33 |    $0.07 |     1.5 |
|   6 | codex  |       11 |   2 |       20 |   7 |   4 |       25.1 |    5.1 |    12.4% | $0.29 |    $0.08 |     1.3 |
|   7 | codex  |       10 |   1 |       21 |   7 |   3 |       28.0 |    7.0 |    10.9% | $0.39 |    $0.09 |     2.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         6 |       20 |       25.0 |    5.0 |     9.1% |       – |
| all sources | Chao2     |         7 |       21 |        7.0 |    7.0 |    10.9% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                 | where                                                                              | first | codex | severity |
|-----|------------------------------------------------------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Sampling a polygon at distance zero picks a zero-length first edge (fully chamfered square) and returns a (0, 0) normal                                                | packages/ui/src/components/Badge/bases/polygonSampler.ts:30                        |     1 |     1 | low      |
| D2  | A zero-length polygon edge is accepted when the perimeter distance wraps to zero, so the sampled normal stays (0, 0) and an edge profile has no offset direction there | packages/ui/src/components/Badge/bases/polygonSampler.ts:30                        |     2 |     1 | –        |
| D3  | Interpolating spline can swing through the center between nonnegative anchors                                                                                          | packages/ui/src/components/Badge/bases/OctantSpline.tsx:227 (splineVertices)       |     3 |     4 | medium   |
| D4  | Interior spline weights can turn a smooth anchor into a corner                                                                                                         | packages/ui/src/components/Badge/bases/OctantSpline.tsx:149 (compileSpline)        |     3 |     5 | medium   |
| D5  | Quadrant B-spline radius clamps outside its first period                                                                                                               | packages/ui/src/components/Badge/bases/OctantBSpline.tsx:145 (octantBSplineRadius) |     3 |     5 | medium   |
| D6  | Sample counts can break the rendered octant symmetry                                                                                                                   | packages/ui/src/components/Badge/bases/OctantSpline.tsx:218 (splineVertices)       |     3 |     5 | low      |
| D7  | Tall powerline puzzle sockets can cut past the reserved padding                                                                                                        | packages/ui/src/components/Badge/bases/Powerline.tsx:65 (Powerline.insets)         |     3 |     3 | medium   |
| D8  | Ribbon insets can leave full-height content in the notch                                                                                                               | packages/ui/src/components/Badge/bases/Ribbon.tsx:50 (sideInsetCss)                |     3 |     5 | medium   |
| D9  | Pinched rounded rectangles can lose the center apex in the drawn path                                                                                                  | packages/ui/src/components/Badge/bases/RoundedRect.tsx:178 (pinchedSampler)        |     3 |     1 | low      |
| D10 | Outline fitting can accept content entirely outside the silhouette                                                                                                     | packages/ui/src/components/Badge/bases/inscribedRect.ts:110 (fitTouching)          |     3 |     3 | medium   |
| D11 | Outline fitting rejects feasible rectangles in small centered silhouettes                                                                                              | packages/ui/src/components/Badge/bases/inscribedRect.ts:66 (fitAxis)               |     3 |     4 | medium   |
| D12 | Polygon sampler can disagree with its own rendered path after a vertex edit                                                                                            | packages/ui/src/components/Badge/bases/polygonSampler.ts:33 (polygonSampler)       |     4 |     2 | medium   |
| D13 | Maximum opposite puzzle sockets can touch and split the badge                                                                                                          | packages/ui/src/components/Badge/bases/Puzzle.tsx:45 (maxTabSize)                  |     4 |     3 | medium   |
| D14 | Quatrefoil sample counts can make matching lobes unequal                                                                                                               | packages/ui/src/components/Badge/bases/Quatrefoil.tsx:121 (quatrefoilVertices)     |     4 |     3 | low      |
| D15 | Rounded end padding can place rectangular content outside the pill                                                                                                     | packages/ui/src/components/Badge/bases/RoundedRect.tsx:228 (RoundedRect)           |     4 |     1 | medium   |
| D16 | A large chamfer clips the corners of full-height content                                                                                                               | packages/ui/src/components/Badge/bases/ChamferedRect.tsx:35 (ChamferedRect)        |     4 |     2 | medium   |
| D17 | Polygon badges keep square padding for shapes that cut into content                                                                                                    | packages/ui/src/components/Badge/bases/Polygon.tsx:20 (Polygon)                    |     4 |     2 | medium   |
| D18 | Quatrefoil valley smoothing leaves a sharp corner at the valley                                                                                                        | packages/ui/src/components/Badge/bases/Quatrefoil.tsx:110 (quatrefoilRadius)       |     5 |     3 | medium   |
| D19 | Moving two spline anchors close together can produce an extreme radial overshoot                                                                                       | packages/ui/src/components/Badge/bases/OctantSpline.tsx:94 (solveCubicSpline)      |     6 |     1 | low      |
| D20 | Full pinch leaves vertical edges when the badge also has rounded corners                                                                                               | packages/ui/src/components/Badge/bases/RoundedRect.tsx:222 (RoundedRect.build)     |     6 |     1 | medium   |
| D21 | Pinched rounded rectangles reserve no padding for the vertical squeeze, so content can fall outside the pinched outline                                                | packages/ui/src/components/Badge/bases/RoundedRect.tsx:228 (RoundedRect)           |     7 |     1 | medium   |
