# ui.components.transport: saturation

Repeated blind reviews of the area `ui.components.transport` (23 files, 1249 lines) at the frozen commit
`ed4dd0ac16`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.48, or 40 occasions have run.
Stopped: the next occasion's chance of a new finding is under 20% (19.2%). The next defect should cost about $0.20. `skulkr scour report ui.components.transport` rewrites this file from the ledger.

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
|   6 | codex  |       11 |   9 |       32 |  19 |   7 |       53.5 |   21.5 |    29.6% | $0.72 |    $0.06 |     3.2 |
|   7 | codex  |       12 |   4 |       36 |  18 |   9 |       51.4 |   15.4 |    22.7% | $0.66 |    $0.07 |     3.9 |
|   8 | codex  |        9 |   2 |       38 |  17 |   9 |       52.0 |   14.0 |    19.2% | $0.56 |    $0.09 |     3.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         3 |       19 |       25.7 |    6.7 |    20.8% |       – |
| all sources | Chao2     |         8 |       38 |        8.0 |   14.0 |    19.2% |       – |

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
| D7  | A custom time format can make the transport resize as it plays.                                                       | packages/ui/src/components/Transport/Transport.tsx:96 (PlayheadReadout)              |     2 |     4 | medium   |
| D8  | The Zoom slider announces log coordinates instead of the current percentage.                                          | packages/ui/src/components/ZoomControl/ZoomControl.tsx:54 (ZoomControl)              |     2 |     4 | medium   |
| D9  | The Zoom slider's arrows can move it opposite the direction pressed.                                                  | packages/ui/src/components/ZoomControl/ZoomControl.tsx:53 (ZoomControl)              |     2 |     1 | medium   |
| D10 | A held ref removes an accessible description it never installed.                                                      | packages/ui/src/components/heldItem.ts:37 (useHeldAriaRef)                           |     2 |     3 | low      |
| D11 | Transport story controls cannot update playback state.                                                                | packages/ui/src/components/Transport/Transport.stories.tsx:22 (Harness)              |     2 |     2 | low      |
| D12 | The Zoom story ignores edits to its zoom control.                                                                     | packages/ui/src/components/ZoomControl/ZoomControl.stories.tsx:17 (Default.render)   |     2 |     2 | low      |
| D13 | A tooltip mutates the portal container during render.                                                                 | packages/ui/src/components/Tooltip/Tooltip.tsx:179 (TooltipOverlay)                  |     3 |     1 | low      |
| D14 | An active scrub continues seeking after its playback handle is replaced.                                              | packages/ui/src/components/Transport/AnimatedTransport.tsx:17 (AnimatedTransport)    |     3 |     1 | medium   |
| D15 | A paused transport can miss a handle update that occurs before its subscriptions attach.                              | packages/ui/src/components/Transport/useTimelinePlayback.ts:20 (useTimelinePlayback) |     3 |     1 | medium   |
| D16 | Play remains actionable after its playback handle has been canceled.                                                  | packages/ui/src/components/Transport/useTimelinePlayback.ts:44 (useTimelinePlayback) |     3 |     2 | medium   |
| D17 | Canceling a rate slider drag can restore the wrong playback speed.                                                    | packages/ui/src/components/Transport/Transport.tsx:132 (Transport)                   |     4 |     1 | medium   |
| D18 | Playing an endless timeline backward from zero throws.                                                                | packages/ui/src/components/Transport/useTimelinePlayback.ts:52 (useTimelinePlayback) |     4 |     1 | low      |
| D19 | The zoom field and slider show different values after the zoom range narrows.                                         | packages/ui/src/components/ZoomControl/ZoomControl.tsx:65 (ZoomControl)              |     4 |     3 | low      |
| D20 | A rect-anchored tooltip throws during server rendering                                                                | packages/ui/src/components/Tooltip/Tooltip.tsx:120 (Tooltip)                         |     5 |     1 | medium   |
| D21 | An unrelated tooltip description prevents Escape from reaching the focused control                                    | packages/ui/src/components/Tooltip/Tooltip.tsx:62 (focusOnTrigger)                   |     5 |     1 | low      |
| D22 | Dragging away from an off-list playback rate changes which rates the slider's detent indices represent mid-drag       | packages/ui/src/components/Transport/Transport.tsx:132 (Transport)                   |     5 |     1 | medium   |
| D23 | The scrubber's spoken time mixes localized numbers with English units                                                 | packages/ui/src/components/Transport/timeText.ts:11 (secondsText)                    |     5 |     2 | low      |
| D24 | A tooltip can open on its own while its trigger still treats it as closed                                             | packages/ui/src/components/Tooltip/Tooltip.tsx:155 (useTooltipState)                 |     6 |     2 | medium   |
| D25 | Held buttons still run their touch press handlers because PRESSES leaves out touch events                             | packages/ui/src/components/Tooltip/buttonTooltip.tsx:40 (PRESSES)                    |     6 |     2 | medium   |
| D26 | An endless timeline renders a scrub bar that cannot seek to any finite position                                       | packages/ui/src/components/Transport/Transport.tsx:174 (Transport)                   |     6 |     3 | medium   |
| D27 | Pressing Play at the start cannot restart a timeline whose animator runs backward                                     | packages/ui/src/components/Transport/useTimelinePlayback.ts:9 (rewind)               |     6 |     3 | medium   |
| D28 | Changing direction at zero speed loses the requested reverse setting                                                  | packages/ui/src/components/Transport/useTimelinePlayback.ts:71 (useTimelinePlayback) |     6 |     2 | medium   |
| D29 | The timeline test fixture reports an ended handle as advancing once looping is enabled                                | packages/ui/src/components/Transport/timelineHandle.fixtures.ts:40 (fakeHandle)      |     6 |     2 | low      |
| D30 | ZoomControl silently drops typed edits when the caller passes only onZoomInput                                        | packages/ui/src/components/ZoomControl/ZoomControl.tsx:86 (ZoomControl)              |     6 |     3 | medium   |
| D31 | ZoomControl has no way to tell the caller that a zoom drag was canceled                                               | packages/ui/src/components/ZoomControl/ZoomControl.tsx:11 (ZoomControlProps)         |     6 |     1 | medium   |
| D32 | A palette entry named tint overrides a component's numeric tint                                                       | packages/ui/src/components/appearance.ts:46 (useAppearance)                          |     6 |     1 | low      |
| D33 | An arrow press on a closed select can redirect a later autofill to the wrong option                                   | packages/ui/src/components/heldItem.ts:116 (useHeldPick)                             |     7 |     1 | low      |
| D34 | Pressing Play at the endpoint resets a zero-rate timeline without starting it                                         | packages/ui/src/components/Transport/useTimelinePlayback.ts:66 (useTimelinePlayback) |     7 |     1 | medium   |
| D35 | Disabling a tooltip trigger can leave a tooltip opened from the keyboard visible                                      | packages/ui/src/components/Tooltip/Tooltip.tsx:68 (TooltipTrigger)                   |     7 |     1 | low      |
| D36 | Negative time is announced with an English minus sign in other locales                                                | packages/ui/src/components/Transport/timeText.ts:15 (secondsText)                    |     7 |     2 | low      |
| D37 | A NaN anchor coordinate prevents the tooltip from rendering                                                           | packages/ui/src/components/Tooltip/Tooltip.tsx:101 (Tooltip)                         |     8 |     1 | low      |
| D38 | The timeline test handle accepts seeks that the live handle would wrap, so tests miss wrapping behavior               | packages/ui/src/components/Transport/timelineHandle.fixtures.ts:29 (fakeHandle)      |     8 |     1 | low      |
