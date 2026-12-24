# ui.overlays: saturation

Repeated blind reviews of the area `ui.overlays` (14 files, 850 lines) at the frozen commit
`ed4dd0ac16`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.26, or 40 occasions have run.
Stopped: D30 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.15. `skulkr scour report ui.overlays` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.01 |    $0.01 |     0.1 |
|   2 | codex  |       11 |  10 |       10 |   9 |   1 |       19.0 |    9.0 |    66.9% | $0.26 |    $0.03 |     2.3 |
|   3 | codex  |       11 |   3 |       13 |   6 |   6 |       15.0 |    2.0 |    14.3% | $0.21 |    $0.04 |     1.8 |
|   4 | codex  |       16 |   7 |       20 |  10 |   5 |       27.5 |    7.5 |    20.8% | $0.22 |    $0.03 |     2.2 |
|   5 | codex  |       13 |   3 |       23 |  10 |   4 |       33.0 |   10.0 |    16.3% | $0.26 |    $0.04 |     2.5 |
|   6 | codex  |        7 |   5 |       28 |  15 |   4 |       51.4 |   23.4 |    24.2% | $0.28 |    $0.04 |     0.9 |
|   7 | codex  |        6 |   3 |       31 |  15 |   7 |       44.8 |   13.8 |    20.9% | $0.28 |    $0.05 |     0.9 |
|   8 | codex  |        6 |   3 |       34 |  18 |   4 |       69.4 |   35.4 |    24.9% | $0.27 |    $0.05 |     0.9 |
|   9 | codex  |        6 |   2 |       36 |  18 |   6 |       60.0 |   24.0 |    22.5% | $0.27 |    $0.06 |     1.0 |
|  10 | codex  |        6 |   0 |       36 |  16 |   7 |       52.5 |   16.5 |    18.2% | $0.26 |    $0.06 |     0.9 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       13 |       17.8 |    4.8 |    16.6% |       – |
| all sources | Chao2     |        10 |       36 |       10.0 |   16.5 |    18.2% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                | where                                                               | first | codex | severity |
|-----|-------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------|------:|------:|----------|
| D1  | An infinite animation on an overlay can keep it mounted after close.                                  | packages/ui/src/overlays/overlayAnimation.ts:40                     |     1 |     5 | medium   |
| D2  | Toast duration settings accept zero and then ignore it                                                | packages/ui/src/kitSettings.ts:68 (uiKitSettingsSchema)             |     2 |     3 | medium   |
| D3  | will-change: transform-origin falsely captures a fixed overlay                                        | packages/ui/src/overlays/blockFrame.ts:35 (holdsPositioned)         |     2 |     4 | medium   |
| D4  | A preserve-3d host is missed when locating a fixed frame's containing block                           | packages/ui/src/overlays/blockFrame.ts:24 (holdsPositioned)         |     2 |     3 | low      |
| D5  | A nested overlay provider loses to an outer React Aria portal target                                  | packages/ui/src/overlays/portalHost.tsx:92 (useOverlayTarget)       |     2 |     4 | medium   |
| D6  | Theme host lookup stays stale when the same ancestor changes its host attributes                      | packages/ui/src/overlays/portalHost.tsx:126 (useOverlayPortal)      |     2 |     4 | medium   |
| D7  | Measuring a button label consumes single-use iterable children                                        | packages/ui/src/nodeText.ts:8 (nodeText)                            |     2 |     4 | low      |
| D8  | A closed popover can leave a scrollport wider than its content                                        | packages/ui/src/overlays/overlayFrame.ts:133 (mountOverlayFrame)    |     2 |     3 | medium   |
| D9  | A static zoomed portal host skips coordinate conversion                                               | packages/ui/src/overlays/overlayFrame.ts:133 (mountOverlayFrame)    |     2 |     2 | medium   |
| D10 | Overlay measurements drop scaling in a same-origin iframe                                             | packages/ui/src/overlays/blockFrame.ts:67 (blockFrame)              |     2 |     4 | medium   |
| D11 | A toolbar mounted under a hidden ancestor loses its keyboard entry point                              | packages/ui/src/isRendered.ts:5 (isRendered)                        |     2 |     1 | medium   |
| D12 | Text measurement omits labels rendered by child components.                                           | packages/ui/src/nodeText.ts:7 (nodeText)                            |     3 |     2 | medium   |
| D13 | Positioned body hosts bypass the viewport placement correction.                                       | packages/ui/src/overlays/overlayFrame.ts:131 (mountOverlayFrame)    |     3 |     3 | medium   |
| D14 | The visibility fallback includes controls hidden by content-visibility.                               | packages/ui/src/isRendered.ts:10 (isRendered)                       |     3 |     1 | low      |
| D15 | Containing-block lookup misses a fixed containing block across a shadow boundary.                     | packages/ui/src/overlays/blockFrame.ts:56 (containingBlock)         |     4 |     1 | low      |
| D16 | A zero-scale host produces invalid overlay frame coordinates.                                         | packages/ui/src/overlays/blockFrame.ts:81 (scaleOf)                 |     4 |     1 | low      |
| D17 | Overlay frames remain in the portal host after teardown.                                              | packages/ui/src/overlays/overlayFrame.ts:135 (mountOverlayFrame)    |     4 |     2 | medium   |
| D18 | Zoomed popover frames lose the popover stacking level.                                                | packages/ui/src/overlays/overlayFrame.module.css:13 (.fixed)        |     4 |     2 | medium   |
| D19 | Entry setup cancels the transition started by the entry styles.                                       | packages/ui/src/overlays/overlayAnimation.ts:18 (useEnterAnimation) |     4 |     1 | medium   |
| D20 | The visibility check misses hidden controls in browsers that use the original visibility option name. | packages/ui/src/isRendered.ts:5 (isRendered)                        |     4 |     1 | low      |
| D21 | Explicit body portals can mount outside the trigger's iframe.                                         | packages/ui/src/overlays/portalHost.tsx:101 (theBody)               |     4 |     1 | medium   |
| D22 | The visibility fallback treats detached elements as rendered.                                         | packages/ui/src/isRendered.ts:6 (isRendered)                        |     5 |     1 | low      |
| D23 | A static motion-path host is skipped when locating a fixed overlay's containing block.                | packages/ui/src/overlays/blockFrame.ts:27 (holdsPositioned)         |     5 |     1 | low      |
| D24 | The legacy visibility walk stops at shadow boundaries and misses hidden ancestors beyond them.        | packages/ui/src/isRendered.ts:10 (isRendered)                       |     5 |     1 | low      |
| D25 | A nested overlay provider loses to an outer React Aria portal target                                  | packages/ui/src/overlays/portalHost.tsx:92 (useOverlayTarget)       |     – |     0 | medium   |
| D26 | Theme host lookup stays stale when the same ancestor changes its host attributes                      | packages/ui/src/overlays/portalHost.tsx:126 (useOverlayPortal)      |     – |     0 | medium   |
| D27 | Explicit body portals can mount outside the trigger's iframe.                                         | packages/ui/src/overlays/portalHost.tsx:101 (theBody)               |     – |     0 | medium   |
| D28 | Image-map area visibility follows the first matching image even when that image is hidden             | packages/ui/src/isRendered.ts:44 (imageOfArea)                      |     6 |     4 | medium   |
| D29 | The repeat interval preference accepts zero, giving a zero-delay stepper loop                         | packages/ui/src/kitSettings.ts:46 (uiKitSettingsSchema)             |     6 |     2 | medium   |
| D30 | Child zoom incorrectly scales the containing block's border and scroll correction                     | packages/ui/src/overlays/blockFrame.ts:57 (blockFrame)              |     6 |     5 | medium   |
| D31 | Reflected containing blocks place overlays on the wrong side                                          | packages/ui/src/overlays/blockFrame.ts:63 (drawnFrame)              |     6 |     1 | low      |
| D32 | An iframe tooltip can leave pre-placement transitions running                                         | packages/ui/src/overlays/overlayAnimation.ts:21 (useEnterAnimation) |     6 |     5 | low      |
| D33 | Inherited visibility from a hidden roving root excludes its future tab stop                           | packages/ui/src/isRendered.ts:28 (drawnBelow)                       |     7 |     1 | medium   |
| D34 | A scaled zero-size positioning host loses its scale                                                   | packages/ui/src/overlays/blockFrame.ts:81 (scaleOf)                 |     7 |     1 | medium   |
| D35 | An unrelated CSS animation can keep a closed tooltip mounted                                          | packages/ui/src/overlays/overlayAnimation.ts:42 (useAnimationEnd)   |     7 |     1 | medium   |
| D36 | Case folding of map names can pick an image belonging to a different map                              | packages/ui/src/isRendered.ts:42 (imageOfArea)                      |     8 |     2 | low      |
| D37 | A static zoom wrapper can be mistaken for the overlay's containing block                              | packages/ui/src/overlays/blockFrame.ts:34 (containingBlock)         |     8 |     1 | medium   |
| D38 | A small containing block can lose a real scale factor                                                 | packages/ui/src/overlays/blockFrame.ts:80 (scaleOf)                 |     8 |     3 | medium   |
| D39 | Distinct row IDs can produce the same detail element ID                                               | packages/ui/src/idTokenFor.ts:4 (idTokenFor)                        |     9 |     1 | low      |
| D40 | A component inside a fragment's Set escapes button label validation                                   | packages/ui/src/nodeText.ts:15 (opaqueElementIn)                    |     9 |     2 | medium   |
