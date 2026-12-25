# react.testing: saturation

Repeated blind reviews of the area `react.testing` (22 files, 1009 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D3 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.09. `skulkr scour report react.testing` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.14 |    $0.14 |     0.1 |
|   2 | codex  |       18 |  17 |       18 |  17 |   1 |       52.0 |   34.0 |    80.1% | $0.38 |    $0.03 |     2.4 |
|   3 | codex  |       15 |   5 |       23 |  12 |  11 |       27.4 |    4.4 |    18.4% | $0.32 |    $0.04 |     1.5 |
|   4 | codex  |       15 |   5 |       28 |  15 |   5 |       44.9 |   16.9 |    25.0% | $0.32 |    $0.04 |     1.6 |
|   5 | codex  |       17 |   3 |       31 |  14 |   7 |       42.2 |   11.2 |    17.0% | $0.36 |    $0.05 |     2.0 |
|   6 | codex  |       15 |   4 |       35 |  17 |   7 |       52.2 |   17.2 |    18.0% | $0.32 |    $0.05 |     1.6 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         7 |       36 |       55.8 |   19.8 |    19.4% |       – |
| all sources | Chao2     |         7 |       36 |        6.0 |   19.8 |    19.4% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                             | where                                                                  | first | codex | severity |
|-----|--------------------------------------------------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------|------:|------:|----------|
| D1  | A canceled update invoked from a drained paint snapshot cancels its replacement handle and runs in the stale slot                                                  | packages/react/src/scheduledFrame.ts:29                                |     – |     0 | medium   |
| D2  | A canceled update's early callback from a stale queue snapshot bypasses the handle check, cancels the replacement handle and runs the update in the old frame slot | packages/react/src/scheduledFrame.ts:103                               |     1 |     2 | medium   |
| D3  | Claims for differently capitalized HTML attribute names compete without sharing ownership                                                                          | packages/react/src/claimAttribute.ts:31 (claimAttribute)               |     2 |     5 | medium   |
| D4  | Stylesheet fallback throws for documents with no head                                                                                                              | packages/react/src/adoptCss.ts:41 (adoptCss)                           |     2 |     1 | low      |
| D5  | Settings paths with dots in a declared key are advertised but unreadable                                                                                           | packages/react/src/kitSettings.ts:35 (leafAt)                          |     2 |     3 | low      |
| D6  | Early paint can promote an update registered for the next frame                                                                                                    | packages/react/src/scheduledFrame.ts:142 (useScheduledFrame)           |     2 |     1 | medium   |
| D7  | Rendering equal values suspends the initial mount in the abandon helper                                                                                            | packages/react/src/testing/abandonRender.tsx:36 (renderThenAbandon)    |     2 |     5 | medium   |
| D8  | Rendering a view without a canvas can activate another view's canvas                                                                                               | packages/react/src/testing/giveKeys.ts:30 (renderWithKeys)             |     2 |     5 | medium   |
| D9  | The baseline probe can wrap onto a second line                                                                                                                     | packages/react/src/testing/baselineOf.ts:16 (baselineOf)               |     2 |     5 | medium   |
| D10 | Residue snapshots miss text overlays left directly in a portal host                                                                                                | packages/react/src/testing/domResidue.ts:10 (domResidue)               |     2 |     2 | low      |
| D11 | Store reads and notifications disagree for class-based settings                                                                                                    | packages/react/src/kitSettings.ts:44 (flatten)                         |     2 |     1 | low      |
| D12 | An abortable listener retains its target after manual removal                                                                                                      | packages/react/src/testing/leakProbe.ts:144 (watchListeners)           |     2 |     5 | medium   |
| D13 | Duplicate registration of a preexisting once listener reports a new leak                                                                                           | packages/react/src/testing/leakProbe.ts:133 (watchListeners)           |     2 |     1 | low      |
| D14 | Restoring the probe leaves its once helpers registered                                                                                                             | packages/react/src/testing/leakProbe.ts:365 (installLeakProbe.restore) |     2 |     5 | medium   |
| D15 | Flush invokes callbacks canceled earlier in the same batch                                                                                                         | packages/react/src/testing/leakProbe.ts:319 (runAll)                   |     2 |     5 | medium   |
| D16 | The probe misses connected targets and browser APIs in popouts                                                                                                     | packages/react/src/testing/leakProbe.ts:77 (reachable)                 |     2 |     4 | medium   |
| D17 | String timer handlers stop executing while the probe is installed                                                                                                  | packages/react/src/testing/leakProbe.ts:182 (watchTimer)               |     2 |     2 | low      |
| D18 | The media mock misses onchange and accepts listeners the browser keeps distinct                                                                                    | packages/react/src/testing/leakProbe.ts:290 (watchMedia)               |     2 |     1 | medium   |
| D19 | Restoring the probe retains canceled timer callbacks and lets a later flush run them                                                                               | packages/react/src/testing/leakProbe.ts:365 (installLeakProbe.restore) |     2 |     2 | medium   |
| D20 | Canceling and requesting paint during an update loses the replacement frame                                                                                        | packages/react/src/scheduledFrame.ts:143 (useScheduledFrame)           |     3 |     4 | medium   |
| D21 | An update can make paint run after its visibility gate has closed                                                                                                  | packages/react/src/scheduledFrame.ts:143 (useScheduledFrame)           |     3 |     1 | medium   |
| D22 | A detached shadow tree can be missed when attached to a different document                                                                                         | packages/react/src/elementRoots.ts:49 (trackElement)                   |     3 |     2 | medium   |
| D23 | A throwing update delays paint that it already requested                                                                                                           | packages/react/src/scheduledFrame.ts:65 (runUpdate)                    |     3 |     4 | low      |
| D24 | An omitted jsdom position is treated as an absolute containing block                                                                                               | packages/react/src/containingBlock.ts:36 (isContainingBlock)           |     3 |     1 | low      |
| D25 | React 18 ref detachment skips the component's release callback                                                                                                     | packages/react/src/assignRef.ts:36 (relayRef)                          |     4 |     1 | medium   |
| D26 | Reverting staged settings before flush still emits a change                                                                                                        | packages/react/src/kitSettings.ts:101 (createStagedKitSettingsStore)   |     4 |     2 | low      |
| D27 | Moving aria-hidden between equivalent siblings can pass residue comparison                                                                                         | packages/react/src/testing/domResidue.ts:18 (domResidue)               |     4 |     1 | medium   |
| D28 | A bound global event listener can be tracked against the wrong target                                                                                              | packages/react/src/testing/leakProbe.ts:156 (watchListeners)           |     4 |     1 | medium   |
| D29 | Tracking misses moves into an already attached, previously unknown shadow root                                                                                     | packages/react/src/elementRoots.ts:57 (trackElement)                   |     4 |     1 | medium   |
| D30 | Mutating settings overrides changes live reads without publishing                                                                                                  | packages/react/src/kitSettings.ts:93 (createStagedKitSettingsStore)    |     5 |     2 | medium   |
| D31 | An adopted shadow tree can receive styles in the wrong root                                                                                                        | packages/react/src/adoptCss.ts:7 (styleRootOf)                         |     5 |     1 | medium   |
| D32 | A failed CSS installation suppresses later retries                                                                                                                 | packages/react/src/adoptCss.ts:61 (adoptCssOnce)                       |     5 |     1 | low      |
| D33 | Moving a tracked node between a detached subtree and its document suppresses the change callback                                                                   | packages/react/src/elementRoots.ts:53 (trackElement)                   |     6 |     1 | medium   |
| D34 | Detached documents require a global ShadowRoot even when the root is an ordinary document                                                                          | packages/react/src/adoptCss.ts:7 (styleRootOf)                         |     6 |     1 | low      |
| D35 | DOM residue misses leaked attributes on persistent overlay hosts                                                                                                   | packages/react/src/testing/domResidue.ts:9 (domResidue)                |     6 |     1 | low      |
| D36 | The media stand-in keeps listeners removed by an abort signal in the leak count                                                                                    | packages/react/src/testing/leakProbe.ts:309 (watchMedia)               |     6 |     1 | low      |
