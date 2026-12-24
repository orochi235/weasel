# react.hooks: saturation

Repeated blind reviews of the area `react.hooks` (20 files, 931 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.30, or 40 occasions have run.
Stopped: D61 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.22. `skulkr scour report react.hooks` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   0 |        0 |   0 |   0 |          – |      – |        – | $0.23 |        – |     0.5 |
|   2 | codex  |       18 |  17 |       16 |  16 |   0 |       76.0 |   60.0 |    88.2% | $0.52 |    $0.05 |     2.3 |
|   3 | codex  |       16 |   4 |       20 |   9 |  11 |       22.5 |    2.5 |    13.1% | $0.41 |    $0.06 |     4.6 |
|   4 | codex  |       14 |   2 |       22 |   8 |   6 |       26.0 |    4.0 |    12.1% | $0.44 |    $0.07 |     2.7 |
|   5 | codex  |       19 |   4 |       26 |   7 |   9 |       28.2 |    2.2 |     6.9% | $0.48 |    $0.08 |     2.5 |
|   6 | codex  |       12 |  11 |       37 |  18 |   9 |       52.0 |   15.0 |    20.5% | $0.33 |    $0.07 |     1.5 |
|   7 | codex  |       13 |   7 |       44 |  20 |  14 |       56.2 |   12.2 |    19.1% | $0.35 |    $0.06 |     1.8 |
|   8 | codex  |       11 |   7 |       50 |  23 |  16 |       64.5 |   14.5 |    20.2% | $0.35 |    $0.06 |     1.9 |
|   9 | codex  |       12 |   2 |       52 |  21 |  16 |       64.3 |   12.2 |    16.6% | $0.31 |    $0.07 |     1.4 |
|  10 | codex  |       12 |   1 |       53 |  20 |  15 |       65.0 |   12.0 |    14.7% | $0.33 |    $0.07 |     1.7 |
|  11 | codex  |       10 |   8 |       61 |  28 |  15 |       84.8 |   23.8 |    20.2% | $0.38 |    $0.07 |     2.0 |
|  12 | codex  |       10 |   7 |       68 |  32 |  18 |       94.1 |   26.1 |    21.5% | $0.37 |    $0.07 |     1.8 |
|  13 | codex  |        7 |   2 |       70 |  31 |  19 |       93.3 |   23.3 |    19.8% | $0.31 |    $0.07 |     1.4 |
|  14 | codex  |        8 |   0 |       70 |  28 |  19 |       89.2 |   19.2 |    16.9% | $0.33 |    $0.07 |     1.3 |
|  15 | codex  |        8 |   2 |       72 |  30 |  16 |       98.3 |   26.3 |    17.5% | $0.35 |    $0.08 |     1.5 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       19 |       37.0 |   18.0 |    22.7% |       – |
| all sources | Chao2     |        16 |       72 |       15.0 |   26.4 |    17.6% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                  | where                                                              | first | codex | severity |
|-----|-----------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------|------:|------:|----------|
| D1  | countOf subscribes during render and discards the unsubscribe, leaking a subscription when the render never commits                     | packages/react/src/useNotified.ts:13 (countOf)                     |     1 |     6 | medium   |
| D2  | Replaying held animation frames ignores a cancellation made by an earlier replayed frame                                                | packages/react/src/testing/renderSettled.tsx:67 (holdFrames)       |     2 |     4 | medium   |
| D3  | Media query subscriptions that share one callback interfere with each other                                                             | packages/react/src/testing/stubMatchMedia.ts:17 (stubMatchMedia)   |     2 |     4 | low      |
| D4  | Focusing a child marks its host as directly focused                                                                                     | packages/react/src/useCanvasFocus.ts:51 (useCanvasFocus)           |     2 |     3 | medium   |
| D5  | Viewport proximity can stay stale when clipped content moves without a scroll                                                           | packages/react/src/useNearViewport.ts:38 (observeNear)             |     2 |     4 | medium   |
| D6  | A newly observed offscreen target can run a frame before its first intersection report arrives                                          | packages/react/src/useVisibleRaf.ts:131 (syncObserver)             |     2 |     2 | medium   |
| D7  | A suspended loop cannot detect that a target inside a shadow tree was removed                                                           | packages/react/src/useVisibleRaf.ts:86 (watchRemoval)              |     2 |     4 | medium   |
| D8  | Child layout effects can read the previous kit setting after a provider update                                                          | packages/react/src/useKitSetting.ts:22 (KitSettingsProvider)       |     2 |     4 | medium   |
| D9  | Window events can reach a handler after its listener has been disabled                                                                  | packages/react/src/useWindowEvent.ts:27 (useWindowEvent)           |     2 |     2 | medium   |
| D10 | Content comparison treats positive and negative zero as equal                                                                           | packages/react/src/useStableByContent.ts:11 (useStableByContent)   |     2 |     2 | low      |
| D11 | A watched box can move entirely within its previous frame without a report                                                              | packages/react/src/watchElementMove.ts:143 (watchElementMove)      |     2 |     2 | medium   |
| D12 | Rounding the frame outward hides fractional translations larger than the movement tolerance                                             | packages/react/src/watchElementMove.ts:44 (marginAround)           |     2 |     3 | medium   |
| D13 | A frame requested before actSettled can still run during the async act                                                                  | packages/react/src/testing/renderSettled.tsx:43 (holdFrames)       |     2 |     3 | medium   |
| D14 | A descendant can request a synchronous frame before the loop handle is initialized                                                      | packages/react/src/useVisibleRaf.ts:215 (useVisibleRaf)            |     2 |     3 | medium   |
| D15 | A suspended loop can miss a ref that a descendant's commit retargets                                                                    | packages/react/src/useVisibleRaf.ts:210 (useVisibleRaf)            |     2 |     1 | medium   |
| D16 | Density changes are ignored by media query lists that only support the legacy listener API                                              | packages/react/src/watchDevicePixelRatio.ts:29 (arm)               |     2 |     4 | low      |
| D17 | A retired intersection observer can report another move after reframing                                                                 | packages/react/src/watchElementMove.ts:115 (watchShown)            |     2 |     1 | low      |
| D18 | A ticket can still deliver after its owner has been removed                                                                             | packages/react/src/useLatestOnly.ts:7 (useLatestOnly)              |     2 |     4 | medium   |
| D19 | A loop whose target is in a popout window uses the opener's document visibility and requestAnimationFrame clock instead of the popout's | packages/react/src/useVisibleRaf.ts:67 (useVisibleRaf)             |     3 |     2 | medium   |
| D20 | A transformed static ancestor that clips fixed descendants is not found as their clip root                                              | packages/react/src/watchElementMove.ts:25 (clipRootOf)             |     3 |     1 | medium   |
| D21 | When the focused node is removed, the node that replaces it can stay marked as focused                                                  | packages/react/src/useCanvasFocus.ts:57 (useCanvasFocus)           |     3 |     2 | medium   |
| D22 | The matchMedia test stub calls change listeners without passing them an event                                                           | packages/react/src/testing/stubMatchMedia.ts:22 (stubMatchMedia)   |     3 |     2 | low      |
| D23 | A window event can reach the handler registered for a different event type                                                              | packages/react/src/useWindowEvent.ts:29 (useWindowEvent)           |     4 |     2 | medium   |
| D24 | An element that scales up from zero size can leave its move watcher permanently unarmed                                                 | packages/react/src/watchElementMove.ts:96 (awaitSize)              |     4 |     2 | medium   |
| D25 | A notifier that calls listeners newest-first can leave the rendered snapshot one notification behind                                    | packages/react/src/useNotified.ts:25 (useNotified)                 |     5 |     1 | medium   |
| D26 | Replacing the frame clock while the loop runs can make elapsed time jump                                                                | packages/react/src/useElapsed.ts:24 (useElapsedRaf)                |     5 |     1 | medium   |
| D27 | watchResize promises an initial report for targets that can never produce one                                                           | packages/react/src/watchResize.ts:8 (watchResize)                  |     5 |     1 | low      |
| D28 | A false initial near-viewport state can cause a hydration mismatch                                                                      | packages/react/src/useNearViewport.ts:58 (useNearViewport)         |     5 |     1 | medium   |
| D29 | Moving focus out of a removed shadow-tree canvas leaves the focus flag set                                                              | packages/react/src/useCanvasFocus.ts:107 (watchFocusLoss)          |     6 |     5 | medium   |
| D30 | Reasserting focus disables focus-loss tracking                                                                                          | packages/react/src/useCanvasFocus.ts:55 (useCanvasFocus)           |     6 |     4 | medium   |
| D31 | A child-only commit can leave the committed element pointing to a detached node                                                         | packages/react/src/useCommittedElement.ts:11 (useCommittedElement) |     6 |     4 | medium   |
| D32 | A throwing held frame prevents later held frames from running                                                                           | packages/react/src/testing/renderSettled.tsx:67 (holdFrames)       |     6 |     4 | low      |
| D33 | An oversized element can move inside a clip without reporting the move                                                                  | packages/react/src/watchElementMove.ts:225 (watchElementMove)      |     6 |     2 | medium   |
| D34 | Retargeting a loop to a visible element in another window leaves visibility events on the old document                                  | packages/react/src/useVisibleRaf.ts:141 (useVisibleRaf)            |     6 |     4 | medium   |
| D35 | A frame requested in a descendant's layout effect can be lost on Strict Mode replay                                                     | packages/react/src/useVisibleRaf.ts:142 (useVisibleRaf)            |     6 |     1 | medium   |
| D36 | Elapsed time can jump when the default frame clock changes windows                                                                      | packages/react/src/useElapsed.ts:23 (useElapsedRaf)                |     6 |     3 | medium   |
| D37 | Changing a settings override gives descendant render and layout different values                                                        | packages/react/src/useKitSetting.ts:33 (KitSettingsProvider)       |     6 |     3 | medium   |
| D38 | A listener stays on the old node after a child-only replacement                                                                         | packages/react/src/useListenOn.ts:11 (useListenOn)                 |     6 |     3 | medium   |
| D39 | A near-viewport observer stays on the old node after a child-only replacement                                                           | packages/react/src/useNearViewport.ts:76 (useNearViewport)         |     6 |     2 | medium   |
| D40 | A near-viewport result survives removal of the observed element                                                                         | packages/react/src/useNearViewport.ts:79 (useNearViewport)         |     7 |     2 | medium   |
| D41 | A loop suspended only by document visibility misses a target arriving in another document                                               | packages/react/src/visibleRafTarget.ts:88 (syncRemoval)            |     7 |     2 | medium   |
| D42 | Resize listeners can miss border-box changes under the default options                                                                  | packages/react/src/watchResize.ts:23 (watchResize)                 |     7 |     1 | low      |
| D43 | A synchronous first frame can run before the offscreen gate is initialized                                                              | packages/react/src/useVisibleRaf.ts:141 (request)                  |     7 |     1 | medium   |
| D44 | The matchMedia test stub keeps firing a listener registered with once                                                                   | packages/react/src/testing/stubMatchMedia.ts:25 (stubMatchMedia)   |     7 |     1 | low      |
| D45 | A canceled frame can still run after the settling helper returns                                                                        | packages/react/src/testing/renderSettled.tsx:53 (holdFrames)       |     7 |     1 | low      |
| D46 | A near-viewport watcher keeps its old document after the host is adopted into another                                                   | packages/react/src/useNearViewport.ts:79 (useNearViewport)         |     7 |     1 | medium   |
| D47 | Raising a changed claim publishes an intermediate winner                                                                                | packages/react/src/useClaim.ts:34 (useClaim)                       |     8 |     4 | medium   |
| D48 | Strict Mode drops the removal watch for a canvas focused on mount                                                                       | packages/react/src/useCanvasFocus.ts:74 (useCanvasFocus)           |     8 |     1 | medium   |
| D49 | Window handlers can run after their owner has unmounted                                                                                 | packages/react/src/useWindowEvent.ts:32 (useWindowEvent)           |     8 |     2 | medium   |
| D50 | A pending frame retains its old phase when the phase option changes                                                                     | packages/react/src/useVisibleRaf.ts:103 (syncClock)                |     8 |     1 | medium   |
| D51 | A suspended loop can miss removal after its target moves into another shadow root                                                       | packages/react/src/visibleRafTarget.ts:45 (watchRemoval)           |     8 |     1 | medium   |
| D52 | A scaled clipping root produces a mispositioned movement frame                                                                          | packages/react/src/watchElementMove.ts:43 (marginAround)           |     8 |     1 | medium   |
| D53 | Media stubs emit change even when a query's match is unchanged                                                                          | packages/react/src/testing/stubMatchMedia.ts:44 (stubMatchMedia)   |     8 |     1 | low      |
| D54 | A display-none target can be reported near even when its host was far below the fold                                                    | packages/react/src/useNearViewport.ts:43 (observeNear)             |     9 |     1 | medium   |
| D55 | Thin elements can resize inside their frame without a movement report                                                                   | packages/react/src/watchElementMove.ts:193 (watchInner)            |     9 |     2 | medium   |
| D56 | A loop whose target is in a popout window observes it against the opener's intersection root                                            | packages/react/src/visibleRafTarget.ts:97 (useRafTarget)           |    10 |     1 | medium   |
| D57 | A held frame can hang actSettled when the test awaits it                                                                                | packages/react/src/testing/renderSettled.tsx:27 (actSettled)       |    11 |     1 | medium   |
| D58 | A reentrant media change can swallow the notification for a second list                                                                 | packages/react/src/testing/stubMatchMedia.ts:79 (stubMatchMedia)   |    11 |     3 | low      |
| D59 | Held-frame wrappers can retain every callback and cancellation from a settled render                                                    | packages/react/src/testing/renderSettled.tsx:48 (holdFrames)       |    11 |     1 | medium   |
| D60 | A focused shadow descendant marks its host as directly focused                                                                          | packages/react/src/useCanvasFocus.ts:81 (useCanvasFocus)           |    11 |     3 | medium   |
| D61 | A frame uses the visibility of an element the loop no longer targets                                                                    | packages/react/src/useVisibleRaf.ts:102 (useVisibleRafOnClock)     |    11 |     5 | medium   |
| D62 | A queued intersection for an earlier observation can suspend a newly selected target                                                    | packages/react/src/visibleRafTarget.ts:77 (useRafTarget)           |    11 |     4 | low      |
| D63 | A fully clipped element can keep an obsolete viewport answer after the root changes size                                                | packages/react/src/useNearViewport.ts:20 (observeNear)             |    11 |     1 | low      |
| D64 | An error in a released frame can replace the test's original failure                                                                    | packages/react/src/testing/renderSettled.tsx:33 (actSettled)       |    11 |     4 | low      |
| D65 | A reentrant media setter can fire the same change twice                                                                                 | packages/react/src/testing/stubMatchMedia.ts:81 (stubMatchMedia)   |    12 |     3 | low      |
| D66 | Media lists returned by the stub omit the legacy listener API                                                                           | packages/react/src/testing/stubMatchMedia.ts:24 (mediaList)        |    12 |     4 | medium   |
| D67 | A Suspense hide invalidates tickets for a component that stays mounted                                                                  | packages/react/src/useLatestOnly.ts:10 (useLatestOnly)             |    12 |     2 | medium   |
| D68 | A thin element can shrink without a movement report                                                                                     | packages/react/src/watchElementMove.ts:242 (watchElementMove)      |    12 |     1 | medium   |
| D69 | A scaled clipping root enlarges the movement blind zone beyond a viewport pixel                                                         | packages/react/src/watchElementMove.ts:47 (marginAround)           |    12 |     4 | medium   |
| D70 | A Suspense hide can permanently stop an elapsed clock                                                                                   | packages/react/src/useVisibleRaf.ts:158 (useVisibleRafOnClock)     |    12 |     1 | medium   |
| D71 | A clip outside a shadow root is skipped when watching element movement                                                                  | packages/react/src/watchElementMove.ts:27 (clipRootOf)             |    12 |     1 | medium   |
| D72 | An update that suspends a paint loop can still cause it to paint                                                                        | packages/react/src/useVisibleRaf.ts:127 (syncGate)                 |    13 |     1 | medium   |
| D73 | A clipped target inside a shadow tree misses the scroll recheck, so its near-viewport answer goes stale                                 | packages/react/src/useNearViewport.ts:31 (observeNear)             |    13 |     1 | low      |
| D74 | Settled act stops holding frames if the outer call finishes before an overlapping call                                                  | packages/react/src/testing/renderSettled.tsx:45 (holdFrames)       |    15 |     1 | low      |
| D75 | A clipped viewport watcher ignores the observer available in its target window                                                          | packages/react/src/useNearViewport.ts:91 (useNearViewport)         |    15 |     1 | low      |
