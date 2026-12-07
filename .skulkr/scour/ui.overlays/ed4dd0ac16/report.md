# ui.overlays: saturation

Repeated blind reviews of the area `ui.overlays` (13 files, 850 lines) at the frozen commit
`ed4dd0ac16`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.48, or 40 occasions have run.
Stopped: D1 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.08. `skulkr scour report ui.overlays` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.01 |    $0.01 |     0.1 |
|   2 | codex  |       11 |  10 |       11 |  10 |   1 |       22.3 |   11.3 |    69.4% | $0.26 |    $0.02 |     2.3 |
|   3 | codex  |       11 |   3 |       14 |   6 |   7 |       15.7 |    1.7 |    12.0% | $0.21 |    $0.03 |     1.8 |
|   4 | codex  |       16 |   7 |       21 |  10 |   5 |       28.5 |    7.5 |    19.2% | $0.22 |    $0.03 |     2.2 |
|   5 | codex  |       13 |   3 |       24 |  10 |   4 |       34.0 |   10.0 |    15.4% | $0.26 |    $0.04 |     2.5 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       24 |       34.0 |   10.0 |    15.4% |       – |
| all sources | Chao2     |         5 |       24 |        5.0 |   10.0 |    15.4% |       – |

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
| D7  | Measuring a button label consumes single-use iterable children                                        | packages/ui/src/nodeText.ts:8 (nodeText)                            |     2 |     3 | low      |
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
