# ui.components.Transport: saturation

Repeated blind reviews of the area `ui.components.Transport` (11 files, 1249 lines) at the frozen commit
`ed4dd0ac16`, with no fixes between them, from `codex`, `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.37, or 40 occasions have run.
Stopped: D44 has been found 10 times, so it goes to a spot fix first. The next defect should cost about $0.42. `skulkr ledger report ui.components.Transport` rewrites this file from the ledger.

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
|   6 | codex  |       11 |   9 |       32 |  21 |   5 |       68.8 |   36.8 |    35.5% | $0.72 |    $0.06 |     3.2 |
|   7 | codex  |       12 |   4 |       36 |  20 |  10 |       53.1 |   17.1 |    27.2% | $0.66 |    $0.07 |     3.9 |
|   8 | codex  |        9 |   2 |       38 |  19 |  10 |       53.8 |   15.8 |    23.3% | $0.56 |    $0.09 |     3.2 |
|   9 | codex  |        7 |   5 |       43 |  24 |  10 |       68.6 |   25.6 |    28.6% | $0.63 |    $0.09 |     3.2 |
|  10 | codex  |        6 |   5 |       48 |  28 |  11 |       80.1 |   32.1 |    31.4% | $0.39 |    $0.09 |     1.9 |
|  11 | codex  |        6 |   1 |       49 |  24 |  16 |       65.4 |   16.4 |    24.1% | $0.39 |    $0.09 |     1.4 |
|  12 | codex  |        5 |   0 |       49 |  23 |  13 |       67.7 |   18.7 |    22.4% | $0.33 |    $0.10 |     1.2 |
|  13 | codex  |        6 |   0 |       49 |  22 |  12 |       67.6 |   18.6 |    20.4% | $0.32 |    $0.11 |     1.3 |
|  14 | codex  |        6 |   0 |       49 |  22 |  10 |       71.5 |   22.5 |    19.6% | $0.28 |    $0.11 |     1.0 |
|  15 | claude |        6 |   2 |       51 |  24 |  10 |       77.9 |   26.9 |    20.4% | $1.69 |    $0.14 |     2.5 |
|  16 | codex  |        8 |   1 |       52 |  25 |  10 |       81.3 |   29.3 |    19.9% | $0.47 |    $0.15 |     2.1 |
|  17 | codex  |        9 |   1 |       53 |  25 |  11 |       79.7 |   26.7 |    18.5% | $0.44 |    $0.15 |     2.3 |
|  18 | codex  |        8 |   0 |       53 |  25 |  11 |       79.8 |   26.8 |    17.5% | $0.42 |    $0.16 |     2.7 |
|  19 | codex  |        9 |   1 |       54 |  26 |  10 |       86.0 |   32.0 |    17.2% | $0.39 |    $0.17 |     2.4 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |        10 |       14 |       23.0 |    9.0 |     7.0% |       – |
| claude         | Chao2     |         1 |        6 |          – |      – |        – |       – |
| all sources    | Chao2     |        19 |       54 |       19.0 |   32.0 |    17.2% |       – |
| codex × claude | Chapman   |         – |       54 |       73.2 |   19.2 |        – |       4 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                | where                                                                                | first | codex | claude | severity |
|-----|-----------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------|------:|------:|-------:|----------|
| D1  | The hook marks zero-rate playback as playing and repeatedly requests animation frames while the playhead stays fixed. | packages/ui/src/components/Transport/useTimelinePlayback.ts:8                        |     1 |     5 |      0 | medium   |
| D2  | An unrelated tooltip turns off document-level Escape propagation stops.                                               | packages/ui/src/components/Tooltip/Tooltip.tsx:78 (useEscapePassesThrough)           |     2 |     3 |      0 | medium   |
| D3  | Held buttons still execute capture-phase press handlers.                                                              | packages/ui/src/components/Tooltip/buttonTooltip.tsx:43 (stillReachable)             |     2 |     4 |      0 | medium   |
| D4  | Enabling Loop after playback finishes leaves the transport stuck on Pause.                                            | packages/ui/src/components/Transport/useTimelinePlayback.ts:11 (isAdvancing)         |     2 |     4 |      0 | medium   |
| D5  | The transport mistakes the start of a later lap for the end of reverse playback.                                      | packages/ui/src/components/Transport/useTimelinePlayback.ts:10 (isAdvancing)         |     2 |     3 |      0 | medium   |
| D6  | Zoom edits throw when the optional commit callback is absent.                                                         | packages/ui/src/components/ZoomControl/ZoomControl.tsx:56 (ZoomControl)              |     2 |     1 |      0 | medium   |
| D7  | A custom time format can make the transport resize as it plays.                                                       | packages/ui/src/components/Transport/Transport.tsx:96 (PlayheadReadout)              |     2 |     1 |      0 | medium   |
| D8  | The Zoom slider announces log coordinates instead of the current percentage.                                          | packages/ui/src/components/ZoomControl/ZoomControl.tsx:54 (ZoomControl)              |     2 |     4 |      0 | medium   |
| D9  | The Zoom slider's arrows can move it opposite the direction pressed.                                                  | packages/ui/src/components/ZoomControl/ZoomControl.tsx:53 (ZoomControl)              |     2 |     1 |      0 | medium   |
| D10 | A held ref removes an accessible description it never installed.                                                      | packages/ui/src/components/heldItem.ts:37 (useHeldAriaRef)                           |     2 |     2 |      0 | low      |
| D11 | Transport story controls cannot update playback state.                                                                | packages/ui/src/components/Transport/Transport.stories.tsx:22 (Harness)              |     2 |     2 |      0 | low      |
| D12 | The Zoom story ignores edits to its zoom control.                                                                     | packages/ui/src/components/ZoomControl/ZoomControl.stories.tsx:17 (Default.render)   |     2 |     2 |      0 | low      |
| D13 | A tooltip mutates the portal container during render.                                                                 | packages/ui/src/components/Tooltip/Tooltip.tsx:179 (TooltipOverlay)                  |     3 |     1 |      0 | low      |
| D14 | An active scrub continues seeking after its playback handle is replaced.                                              | packages/ui/src/components/Transport/AnimatedTransport.tsx:17 (AnimatedTransport)    |     3 |     1 |      0 | medium   |
| D15 | A paused transport can miss a handle update that occurs before its subscriptions attach.                              | packages/ui/src/components/Transport/useTimelinePlayback.ts:20 (useTimelinePlayback) |     3 |     1 |      0 | medium   |
| D16 | Play remains actionable after its playback handle has been canceled.                                                  | packages/ui/src/components/Transport/useTimelinePlayback.ts:44 (useTimelinePlayback) |     3 |     2 |      0 | medium   |
| D17 | Canceling a rate slider drag can restore the wrong playback speed.                                                    | packages/ui/src/components/Transport/Transport.tsx:132 (Transport)                   |     4 |     1 |      0 | medium   |
| D18 | Playing an endless timeline backward from zero throws.                                                                | packages/ui/src/components/Transport/useTimelinePlayback.ts:52 (useTimelinePlayback) |     4 |     1 |      0 | low      |
| D19 | The zoom field and slider show different values after the zoom range narrows.                                         | packages/ui/src/components/ZoomControl/ZoomControl.tsx:65 (ZoomControl)              |     4 |     2 |      0 | low      |
| D20 | A rect-anchored tooltip throws during server rendering                                                                | packages/ui/src/components/Tooltip/Tooltip.tsx:120 (Tooltip)                         |     5 |     1 |      0 | medium   |
| D21 | An unrelated tooltip description prevents Escape from reaching the focused control                                    | packages/ui/src/components/Tooltip/Tooltip.tsx:62 (focusOnTrigger)                   |     5 |     1 |      0 | low      |
| D22 | Dragging away from an off-list playback rate changes which rates the slider's detent indices represent mid-drag       | packages/ui/src/components/Transport/Transport.tsx:132 (Transport)                   |     5 |     1 |      0 | medium   |
| D23 | The scrubber's spoken time mixes localized numbers with English units                                                 | packages/ui/src/components/Transport/timeText.ts:11 (secondsText)                    |     5 |     1 |      0 | low      |
| D24 | A tooltip can open on its own while its trigger still treats it as closed                                             | packages/ui/src/components/Tooltip/Tooltip.tsx:155 (useTooltipState)                 |     6 |     2 |      0 | medium   |
| D25 | Held buttons still run their touch press handlers because PRESSES leaves out touch events                             | packages/ui/src/components/Tooltip/buttonTooltip.tsx:40 (PRESSES)                    |     6 |     2 |      0 | medium   |
| D26 | An endless timeline renders a scrub bar that cannot seek to any finite position                                       | packages/ui/src/components/Transport/Transport.tsx:174 (Transport)                   |     6 |     3 |      0 | medium   |
| D27 | Pressing Play at the start cannot restart a timeline whose animator runs backward                                     | packages/ui/src/components/Transport/useTimelinePlayback.ts:9 (rewind)               |     6 |     3 |      0 | medium   |
| D28 | Changing direction at zero speed loses the requested reverse setting                                                  | packages/ui/src/components/Transport/useTimelinePlayback.ts:71 (useTimelinePlayback) |     6 |     2 |      0 | medium   |
| D29 | The timeline test fixture reports an ended handle as advancing once looping is enabled                                | packages/ui/src/components/Transport/timelineHandle.fixtures.ts:40 (fakeHandle)      |     6 |     2 |      0 | low      |
| D30 | ZoomControl silently drops typed edits when the caller passes only onZoomInput                                        | packages/ui/src/components/ZoomControl/ZoomControl.tsx:86 (ZoomControl)              |     6 |     3 |      0 | medium   |
| D31 | ZoomControl has no way to tell the caller that a zoom drag was canceled                                               | packages/ui/src/components/ZoomControl/ZoomControl.tsx:11 (ZoomControlProps)         |     6 |     1 |      0 | medium   |
| D32 | A palette entry named tint overrides a component's numeric tint                                                       | packages/ui/src/components/appearance.ts:46 (useAppearance)                          |     6 |     1 |      0 | low      |
| D33 | An arrow press on a closed select can redirect a later autofill to the wrong option                                   | packages/ui/src/components/heldItem.ts:116 (useHeldPick)                             |     7 |     1 |      0 | low      |
| D34 | Pressing Play at the endpoint resets a zero-rate timeline without starting it                                         | packages/ui/src/components/Transport/useTimelinePlayback.ts:66 (useTimelinePlayback) |     7 |     1 |      0 | medium   |
| D35 | Disabling a tooltip trigger can leave a tooltip opened from the keyboard visible                                      | packages/ui/src/components/Tooltip/Tooltip.tsx:68 (TooltipTrigger)                   |     7 |     1 |      0 | low      |
| D36 | Negative time is announced with an English minus sign in other locales                                                | packages/ui/src/components/Transport/timeText.ts:15 (secondsText)                    |     7 |     2 |      0 | low      |
| D37 | A NaN anchor coordinate prevents the tooltip from rendering                                                           | packages/ui/src/components/Tooltip/Tooltip.tsx:101 (Tooltip)                         |     8 |     1 |      0 | low      |
| D38 | The timeline test handle accepts seeks that the live handle would wrap, so tests miss wrapping behavior               | packages/ui/src/components/Transport/timelineHandle.fixtures.ts:29 (fakeHandle)      |     8 |     1 |      0 | low      |
| D39 | A scrub already in progress keeps seeking a timeline after its handle is canceled                                     | packages/ui/src/components/Transport/useTimelinePlayback.ts:78 (useTimelinePlayback) |     9 |     6 |      0 | medium   |
| D40 | On an endless timeline, the fixture handle turns a finite seek into NaN                                               | packages/ui/src/components/Transport/timelineHandle.fixtures.ts:37 (fakeHandle)      |     9 |     7 |      0 | low      |
| D41 | The fake handle reports a different loop policy once its final repeat is spent                                        | packages/ui/src/components/Transport/timelineHandle.fixtures.ts:48 (fakeHandle)      |     9 |     1 |      0 | low      |
| D42 | A zoom slider given only a commit callback announces the old zoom value during a drag                                 | packages/ui/src/components/ZoomControl/ZoomControl.tsx:71 (ZoomControl)              |     9 |     1 |      0 | medium   |
| D43 | Held transport sliders lose the held explanation that the held buttons announce                                       | packages/ui/src/components/Transport/Transport.tsx:126 (Transport)                   |     9 |     1 |      0 | medium   |
| D44 | The readout drops the widest text as soon as the playhead moves away, so its reserved width is not kept               | packages/ui/src/components/Transport/readoutBounds.ts:13 (useReadoutBounds)          |    10 |     9 |      1 | medium   |
| D45 | Making the transport read-only mid-drag leaves the previewed rate applied                                             | packages/ui/src/components/Transport/Transport.tsx:120 (Transport)                   |    10 |     7 |      1 | medium   |
| D46 | An external off-list rate change moves the rate slider's detents during a drag                                        | packages/ui/src/components/Transport/TransportRate.tsx:30 (TransportRate)            |    10 |     8 |      0 | medium   |
| D47 | The Reverse switch stays stale when the animator reverses a paused timeline                                           | packages/ui/src/components/Transport/useTimelinePlayback.ts:32 (useTimelinePlayback) |    10 |     7 |      1 | medium   |
| D48 | The fixture handle reports a reverse seam as stopped on later laps                                                    | packages/ui/src/components/Transport/timelineHandle.fixtures.ts:51 (fakeHandle)      |    10 |     8 |      0 | low      |
| D49 | Repeated duration edits can shrink a readout that promises to retain its width                                        | packages/ui/src/components/Transport/readoutBounds.ts:18 (useReadoutBounds)          |    11 |     8 |      1 | low      |
| D50 | An endless timeline calls `formatTime` with an infinite playhead that is never shown                                  | packages/ui/src/components/Transport/readoutBounds.ts:14 (useReadoutBounds)          |    15 |     0 |      1 | low      |
| D51 | The rate readout rounds to two decimals, so it names a rate the timeline is not running at                            | packages/ui/src/components/Transport/TransportRate.tsx:8 (RATE)                      |    15 |     0 |      1 | low      |
| D52 | The timeline fixture throws on the declared checkpoint operation                                                      | packages/ui/src/components/Transport/timelineHandle.fixtures.ts:54 (fakeHandle)      |    16 |     3 |      0 | low      |
| D53 | The full transport overflows a narrow panel                                                                           | packages/ui/src/components/Transport/Transport.module.css:1 (.transport)             |    17 |     1 |      0 | low      |
| D54 | The scrub thumb can announce the old time while displaying a new position                                             | packages/ui/src/components/Transport/Transport.tsx:174 (Transport)                   |    19 |     1 |      0 | medium   |
