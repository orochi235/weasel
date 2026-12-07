# ui.components.transport: saturation

Repeated blind reviews of the area `ui.components.transport` (23 files, 1249 lines) at the frozen commit
`ed4dd0ac16`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.48, or 40 occasions have run.
Stopped: D1 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.09. `skulkr scour report ui.components.transport` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.01 |    $0.01 |     0.1 |
|   2 | codex  |       12 |  11 |       12 |  11 |   1 |       25.8 |   13.8 |    71.6% | $0.34 |    $0.03 |     2.6 |
|   3 | codex  |       13 |   4 |       16 |   7 |   8 |       18.0 |    2.0 |    12.6% | $0.29 |    $0.04 |     2.4 |
|   4 | codex  |        8 |   3 |       19 |  10 |   4 |       28.4 |    9.4 |    23.2% | $0.27 |    $0.05 |     1.7 |
|   5 | codex  |       11 |   4 |       23 |  12 |   5 |       34.5 |   11.5 |    22.1% | $0.39 |    $0.06 |     2.4 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       23 |       34.5 |   11.5 |    22.1% |       – |
| all sources | Chao2     |         5 |       23 |        5.0 |   11.5 |    22.1% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                | where                                                                                | first | codex | severity |
|-----|-----------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | The hook marks zero-rate playback as playing and repeatedly requests animation frames while the playhead stays fixed. | packages/ui/src/components/Transport/useTimelinePlayback.ts:8                        |     1 |     5 | medium   |
| D2  | An unrelated tooltip turns off document-level Escape propagation stops.                                               | packages/ui/src/components/Tooltip/Tooltip.tsx:78 (useEscapePassesThrough)           |     2 |     3 | medium   |
| D3  | Held buttons still execute capture-phase press handlers.                                                              | packages/ui/src/components/Tooltip/buttonTooltip.tsx:43 (stillReachable)             |     2 |     4 | medium   |
| D4  | Enabling Loop after playback finishes leaves the transport stuck on Pause.                                            | packages/ui/src/components/Transport/useTimelinePlayback.ts:11 (isAdvancing)         |     2 |     4 | medium   |
| D5  | The transport mistakes the start of a later lap for the end of reverse playback.                                      | packages/ui/src/components/Transport/useTimelinePlayback.ts:10 (isAdvancing)         |     2 |     3 | medium   |
| D6  | Zoom edits throw when the optional commit callback is absent.                                                         | packages/ui/src/components/ZoomControl/ZoomControl.tsx:56 (ZoomControl)              |     2 |     1 | medium   |
| D7  | A custom time format can make the transport resize as it plays.                                                       | packages/ui/src/components/Transport/Transport.tsx:96 (PlayheadReadout)              |     2 |     1 | low      |
| D8  | The Zoom slider announces log coordinates instead of the current percentage.                                          | packages/ui/src/components/ZoomControl/ZoomControl.tsx:54 (ZoomControl)              |     2 |     4 | medium   |
| D9  | The Zoom slider's arrows can move it opposite the direction pressed.                                                  | packages/ui/src/components/ZoomControl/ZoomControl.tsx:53 (ZoomControl)              |     2 |     1 | medium   |
| D10 | A held ref removes an accessible description it never installed.                                                      | packages/ui/src/components/heldItem.ts:37 (useHeldAriaRef)                           |     2 |     2 | low      |
| D11 | Transport story controls cannot update playback state.                                                                | packages/ui/src/components/Transport/Transport.stories.tsx:22 (Harness)              |     2 |     2 | low      |
| D12 | The Zoom story ignores edits to its zoom control.                                                                     | packages/ui/src/components/ZoomControl/ZoomControl.stories.tsx:17 (Default.render)   |     2 |     2 | low      |
| D13 | A tooltip mutates the portal container during render.                                                                 | packages/ui/src/components/Tooltip/Tooltip.tsx:179 (TooltipOverlay)                  |     3 |     1 | low      |
| D14 | An active scrub continues seeking after its playback handle is replaced.                                              | packages/ui/src/components/Transport/AnimatedTransport.tsx:17 (AnimatedTransport)    |     3 |     1 | medium   |
| D15 | A paused transport can miss a handle update that occurs before its subscriptions attach.                              | packages/ui/src/components/Transport/useTimelinePlayback.ts:20 (useTimelinePlayback) |     3 |     1 | medium   |
| D16 | Play remains actionable after its playback handle has been canceled.                                                  | packages/ui/src/components/Transport/useTimelinePlayback.ts:44 (useTimelinePlayback) |     3 |     2 | medium   |
| D17 | Canceling a rate slider drag can restore the wrong playback speed.                                                    | packages/ui/src/components/Transport/Transport.tsx:132 (Transport)                   |     4 |     1 | medium   |
| D18 | Playing an endless timeline backward from zero throws.                                                                | packages/ui/src/components/Transport/useTimelinePlayback.ts:52 (useTimelinePlayback) |     4 |     1 | low      |
| D19 | The zoom field and slider show different values after the zoom range narrows.                                         | packages/ui/src/components/ZoomControl/ZoomControl.tsx:65 (ZoomControl)              |     4 |     2 | low      |
| D20 | A rect-anchored tooltip throws during server rendering                                                                | packages/ui/src/components/Tooltip/Tooltip.tsx:120 (Tooltip)                         |     5 |     1 | medium   |
| D21 | An unrelated tooltip description prevents Escape from reaching the focused control                                    | packages/ui/src/components/Tooltip/Tooltip.tsx:62 (focusOnTrigger)                   |     5 |     1 | low      |
| D22 | Dragging away from an off-list playback rate changes which rates the slider's detent indices represent mid-drag       | packages/ui/src/components/Transport/Transport.tsx:132 (Transport)                   |     5 |     1 | medium   |
| D23 | The scrubber's spoken time mixes localized numbers with English units                                                 | packages/ui/src/components/Transport/timeText.ts:11 (secondsText)                    |     5 |     1 | low      |
