# react.hooks: saturation

Repeated blind reviews of the area `react.hooks` (15 files, 931 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Stopped: the next occasion's chance of a new finding is under 20% (8.0%). The next defect should cost about $0.27. `skulkr scour report react.hooks` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   0 |        1 |   1 |   0 |          – |      – |        – | $0.23 |    $0.23 |     0.5 |
|   2 | codex  |       18 |  17 |       18 |  17 |   1 |       52.0 |   34.0 |    80.1% | $0.52 |    $0.04 |     2.3 |
|   3 | codex  |       16 |   4 |       22 |  10 |  11 |       25.0 |    3.0 |    13.6% | $0.41 |    $0.05 |     4.6 |
|   4 | codex  |       14 |   2 |       24 |   9 |   6 |       29.1 |    5.1 |    12.7% | $0.44 |    $0.07 |     2.7 |
|   5 | codex  |       19 |   4 |       28 |   8 |   9 |       30.8 |    2.8 |     7.5% | $0.48 |    $0.07 |     2.5 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         6 |       28 |       31.0 |    3.0 |     8.0% |       – |
| all sources | Chao2     |         6 |       28 |        5.0 |    3.0 |     8.0% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                  | where                                                            | first | codex | severity |
|-----|-----------------------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------|------:|------:|----------|
| D1  | countOf subscribes during render and discards the unsubscribe, leaking a subscription when the render never commits                     | packages/react/src/useNotified.ts:13 (countOf)                   |     1 |     5 | medium   |
| D2  | Replaying held animation frames ignores a cancellation made by an earlier replayed frame                                                | packages/react/src/testing/renderSettled.tsx:67 (holdFrames)     |     2 |     4 | medium   |
| D3  | Media query subscriptions that share one callback interfere with each other                                                             | packages/react/src/testing/stubMatchMedia.ts:17 (stubMatchMedia) |     2 |     4 | low      |
| D4  | Focusing a child marks its host as directly focused                                                                                     | packages/react/src/useCanvasFocus.ts:51 (useCanvasFocus)         |     2 |     3 | medium   |
| D5  | Viewport proximity can stay stale when clipped content moves without a scroll                                                           | packages/react/src/useNearViewport.ts:38 (observeNear)           |     2 |     4 | medium   |
| D6  | A newly observed offscreen target can run a frame before its first intersection report arrives                                          | packages/react/src/useVisibleRaf.ts:131 (syncObserver)           |     2 |     2 | medium   |
| D7  | A suspended loop cannot detect that a target inside a shadow tree was removed                                                           | packages/react/src/useVisibleRaf.ts:86 (watchRemoval)            |     2 |     4 | medium   |
| D8  | Child layout effects can read the previous kit setting after a provider update                                                          | packages/react/src/useKitSetting.ts:22 (KitSettingsProvider)     |     2 |     4 | medium   |
| D9  | Window events can reach a handler after its listener has been disabled                                                                  | packages/react/src/useWindowEvent.ts:27 (useWindowEvent)         |     2 |     2 | medium   |
| D10 | Content comparison treats positive and negative zero as equal                                                                           | packages/react/src/useStableByContent.ts:11 (useStableByContent) |     2 |     2 | low      |
| D11 | A watched box can move entirely within its previous frame without a report                                                              | packages/react/src/watchElementMove.ts:143 (watchElementMove)    |     2 |     2 | medium   |
| D12 | Rounding the frame outward hides fractional translations larger than the movement tolerance                                             | packages/react/src/watchElementMove.ts:44 (marginAround)         |     2 |     1 | low      |
| D13 | A frame requested before actSettled can still run during the async act                                                                  | packages/react/src/testing/renderSettled.tsx:43 (holdFrames)     |     2 |     3 | medium   |
| D14 | A descendant can request a synchronous frame before the loop handle is initialized                                                      | packages/react/src/useVisibleRaf.ts:215 (useVisibleRaf)          |     2 |     3 | medium   |
| D15 | A suspended loop can miss a ref that a descendant's commit retargets                                                                    | packages/react/src/useVisibleRaf.ts:210 (useVisibleRaf)          |     2 |     1 | medium   |
| D16 | Density changes are ignored by media query lists that only support the legacy listener API                                              | packages/react/src/watchDevicePixelRatio.ts:29 (arm)             |     2 |     4 | low      |
| D17 | A retired intersection observer can report another move after reframing                                                                 | packages/react/src/watchElementMove.ts:115 (watchShown)          |     2 |     1 | low      |
| D18 | A ticket can still deliver after its owner has been removed                                                                             | packages/react/src/useLatestOnly.ts:7 (useLatestOnly)            |     2 |     4 | medium   |
| D19 | A loop whose target is in a popout window uses the opener's document visibility and requestAnimationFrame clock instead of the popout's | packages/react/src/useVisibleRaf.ts:67 (useVisibleRaf)           |     3 |     2 | medium   |
| D20 | A transformed static ancestor that clips fixed descendants is not found as their clip root                                              | packages/react/src/watchElementMove.ts:25 (clipRootOf)           |     3 |     1 | medium   |
| D21 | When the focused node is removed, the node that replaces it can stay marked as focused                                                  | packages/react/src/useCanvasFocus.ts:57 (useCanvasFocus)         |     3 |     2 | medium   |
| D22 | The matchMedia test stub calls change listeners without passing them an event                                                           | packages/react/src/testing/stubMatchMedia.ts:22 (stubMatchMedia) |     3 |     2 | low      |
| D23 | A window event can reach the handler registered for a different event type                                                              | packages/react/src/useWindowEvent.ts:29 (useWindowEvent)         |     4 |     2 | medium   |
| D24 | An element that scales up from zero size can leave its move watcher permanently unarmed                                                 | packages/react/src/watchElementMove.ts:96 (awaitSize)            |     4 |     2 | medium   |
| D25 | A notifier that calls listeners newest-first can leave the rendered snapshot one notification behind                                    | packages/react/src/useNotified.ts:25 (useNotified)               |     5 |     1 | medium   |
| D26 | Replacing the frame clock while the loop runs can make elapsed time jump                                                                | packages/react/src/useElapsed.ts:24 (useElapsedRaf)              |     5 |     1 | medium   |
| D27 | watchResize promises an initial report for targets that can never produce one                                                           | packages/react/src/watchResize.ts:8 (watchResize)                |     5 |     1 | low      |
| D28 | A false initial near-viewport state can cause a hydration mismatch                                                                      | packages/react/src/useNearViewport.ts:58 (useNearViewport)       |     5 |     1 | medium   |
