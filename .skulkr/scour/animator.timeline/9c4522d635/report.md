# animator.timeline: saturation

Repeated blind reviews of the area `animator.timeline` (17 files, 1806 lines) at the frozen commit
`9c4522d635`, with no fixes between them, from `codex`, `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.36. `skulkr scour report animator.timeline` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        2 |   2 |        2 |   2 |   0 |          – |      – |        – | $0.17 |    $0.09 |     0.2 |
|   2 | claude |        6 |   5 |        7 |   6 |   1 |       10.8 |    3.8 |    56.3% | $1.41 |    $0.23 |     4.3 |
|   3 | claude |        5 |   3 |       10 |   8 |   1 |       19.3 |    9.3 |    54.7% | $1.05 |    $0.26 |     4.2 |
|   4 | claude |        5 |   1 |       11 |   7 |   2 |       20.2 |    9.2 |    32.7% | $0.92 |    $0.32 |     3.9 |
|   5 | claude |        7 |   4 |       15 |  10 |   2 |       35.0 |   20.0 |    36.4% | $1.08 |    $0.31 |     4.4 |
|   6 | claude |        3 |   3 |       18 |  13 |   2 |       53.2 |   35.2 |    43.7% | $1.53 |    $0.34 |     4.1 |
|   7 | claude |        3 |   2 |       20 |  14 |   3 |       48.0 |   28.0 |    42.2% | $1.09 |    $0.36 |     4.1 |
|   8 | claude |        5 |   3 |       23 |  16 |   3 |       60.3 |   37.3 |    42.2% | $1.01 |    $0.36 |     3.5 |
|   9 | claude |        8 |   3 |       26 |  16 |   5 |       48.8 |   22.8 |    33.7% | $1.36 |    $0.37 |     4.7 |
|  10 | claude |        7 |   3 |       29 |  18 |   5 |       58.2 |   29.2 |    33.2% | $1.58 |    $0.39 |     3.5 |
|  11 | claude |        4 |   1 |       30 |  17 |   7 |       48.8 |   18.8 |    28.6% | $1.54 |    $0.42 |     4.6 |
|  12 | claude |        5 |   2 |       32 |  17 |   8 |       48.6 |   16.6 |    26.1% | $1.44 |    $0.44 |     3.5 |
|  13 | claude |        3 |   1 |       33 |  17 |   8 |       49.7 |   16.7 |    25.0% | $1.15 |    $0.46 |     4.7 |
|  14 | claude |        5 |   0 |       33 |  16 |   7 |       50.0 |   17.0 |    22.0% | $1.24 |    $0.50 |     5.2 |
|  15 | claude |        4 |   2 |       35 |  18 |   6 |       60.2 |   25.2 |    23.5% | $1.11 |    $0.50 |     5.1 |
|  16 | codex  |        1 |   1 |       36 |  19 |   6 |       64.2 |   28.2 |    24.6% | $0.24 |    $0.50 |     0.1 |
|  17 | codex  |        1 |   1 |       37 |  20 |   6 |       68.4 |   31.4 |    25.7% | $0.24 |    $0.49 |     0.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         2 |        2 |        2.5 |    0.5 |    33.3% |       – |
| all sources    | Chao2     |        17 |       37 |       17.0 |   49.5 |    57.2% |       – |
| codex × claude | Chapman   |         – |       37 |       86.5 |   49.5 |        – |       1 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                     | where                                                                                                                               | first | codex | claude | severity |
|-----|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------------------------------------------------------------------------|------:|------:|-------:|----------|
| D1  | A fractional or NaN loop count is accepted unvalidated and corrupts playhead lap accounting (half laps, lap ID 0.5, NaN lap count)                                         | packages/animator/src/timeline/playhead.ts:8                                                                                        |     1 |     1 |      4 | medium   |
| D2  | A huge finite time advance on an endless timeline overflows the lap quotient to Infinity, and Infinity - Infinity leaves the loop budget NaN permanently                   | packages/animator/src/timeline/playhead.ts:83                                                                                       |     1 |     1 |      0 | low      |
| D3  | A seek forgets standing bookings, so an event already booked without a handle is booked a second time for the same crossing                                                | packages/animator/src/timeline/booking.ts:195 (createBooker → seek)                                                                 |     2 |     0 |      1 | medium   |
| D4  | edit, and a seek that does not revive, on a finished timeline skip the resample that the edit and seek contracts promise                                                   | packages/animator/src/timeline/createTimeline.ts:126 (sampleNow)                                                                    |     2 |     0 |      3 | medium   |
| D5  | A nested timeline's events fire with lateBy measured against the nested end instead of the frame                                                                           | packages/animator/src/timeline/fireEvents.ts:81 (createEventFirer, nested branch)                                                   |     2 |     0 |      3 | low      |
| D6  | An EventTrack placed twice at the same root offset fires twice, but its second placement is booked once or not at all                                                      | packages/animator/src/timeline/booking.ts:124 (scanTrack) and :139 (dedup)                                                          |     2 |     0 |      1 | low      |
| D7  | With laps left, a seek to the seam of a finished timeline does not revive it, though a live timeline plays on from the same spot                                           | packages/animator/src/timeline/createTimeline.ts:115 (rearm)                                                                        |     2 |     0 |      1 | low      |
| D8  | The booker keeps the tracks array captured at creation, while firing, sampling and duration reread opts.tracks, so the two disagree once the tracks change                 | packages/animator/src/timeline/crossings.ts:33 (createCrossings)                                                                    |     3 |     0 |      1 | low      |
| D9  | Handlers on the outgoing lap's tail run before the frame is sampled                                                                                                        | packages/animator/src/timeline/createTimeline.ts:66 (tick)                                                                          |     3 |     0 |      2 | low      |
| D10 | Editing a track's last key leaves the target showing the old value while onTick gets the new one                                                                           | packages/animator/src/timeline/trackHolds.ts:113 (place)                                                                            |     3 |     0 |      2 | medium   |
| D11 | A paused timeline seeked to its end, or created paused with duration 0, finishes while paused and the event at the end never fires                                         | packages/animator/src/timeline/createTimeline.ts:69 (tick)                                                                          |     4 |     0 |      1 | medium   |
| D12 | Events the playhead played back over (non-positive scale) are never booked when forward playback resumes                                                                   | packages/animator/src/timeline/booking.ts:170 (createBooker → tick, `!(scale > 0)` branch)                                          |     5 |     0 |      1 | medium   |
| D13 | bindClip accepts unsorted keys and events, which breaks sampling, holds and event search                                                                                   | packages/animator/src/timeline/clipShape.ts:44 (sampled / events)                                                                   |     5 |     0 |      1 | low      |
| D14 | toClip on a cyclic key value or event data overflows the stack instead of naming the offending track                                                                       | packages/animator/src/timeline/clip.ts:168 (isClipValue)                                                                            |     5 |     0 |      1 | low      |
| D15 | targetStops writes the angle unwrap into the key's own value when a target's axes.to returns its input object                                                              | packages/animator/src/timeline/targetStops.ts:24 (targetStops)                                                                      |     5 |     0 |      1 | low      |
| D16 | A booking that stands survives a seek back and suppresses the replayed crossing, so the event is never booked again                                                        | packages/animator/src/timeline/booking.ts:207 (createBooker → retract / seek; scanTrack dedupe line 177)                            |     6 |     0 |      5 | medium   |
| D17 | A book-only event inside a retimed nested timeline never runs on a booked timeline, with no warning                                                                        | packages/animator/src/timeline/booking.ts:114 (visitPlacements); fireEvents.ts:87 (createEventFirer)                                |     6 |     0 |      3 | medium   |
| D18 | checkClip never validates a timeline track's window or shown, though bindClip reads them                                                                                   | packages/animator/src/timeline/clipShape.ts:105 (timeline); read at clip.ts:141 (bindTrack)                                         |     6 |     0 |      5 | medium   |
| D19 | A nested timeline's window limits its sampling but not its events, which still fire and get booked outside the window                                                      | packages/animator/src/timeline/fireEvents.ts:92 (createEventFirer); packages/animator/src/timeline/booking.ts:112 (visitPlacements) |     7 |     0 |      5 | medium   |
| D20 | A field-by-field sampled track returns the key's own value object at a key time, and one shared object outside its keys, so callers can mutate key data or aliased results | packages/animator/src/timeline/sampleTrack.ts:136 (sampleTrack); sampleTrack.ts:51 (build)                                          |     7 |     0 |      3 | low      |
| D21 | toClip's documented call on a running timeline drops the timeline's duration and does not typecheck                                                                        | packages/animator/src/timeline/clip.ts:325 (toClip docstring)                                                                       |     8 |     0 |      5 | medium   |
| D22 | setTimeScale or resume on a finished timeline does not revive it, so it cannot play backward from its end                                                                  | packages/animator/src/timeline/createTimeline.ts:121 (setTimeScale)                                                                 |     8 |     0 |      1 | medium   |
| D23 | A seek made from a sampled track's onTick during a frame is not treated as a seek by that frame's event firing                                                             | packages/animator/src/timeline/createTimeline.ts:69 (tick); packages/animator/src/timeline/fireEvents.ts:37 (createEventCursor.to)  |     8 |     0 |      3 | medium   |
| D24 | A seek made from a sampled track's onTick is overwritten by the rest of the outer sampling pass, which keeps sampling the remaining tracks at the old time                 | packages/animator/src/timeline/trackHolds.ts:139 (createTrackSampler → visit)                                                       |     9 |     0 |      1 | low      |
| D25 | A timeline revived at its end to play backward can finish immediately on the next tick and fire onDone                                                                     | packages/animator/src/timeline/createTimeline.ts:69 (tick, finished)                                                                |     9 |     0 |      2 | medium   |
| D26 | toClip writes a remap curve containing non-finite points, which JSON serializes as null and so corrupts the clip                                                           | packages/animator/src/timeline/clip.ts:281 (retimingToClip)                                                                         |     9 |     0 |      2 | low      |
| D27 | An edit that changes a nested timeline's duration changes the booking key, so its standing events are booked a second time                                                 | packages/animator/src/timeline/booking.ts:81 (placeKey); identity check booking.ts:179 (scanTrack)                                  |    10 |     0 |      3 | medium   |
| D28 | toClip rejects loop: Infinity, a valid endless loop, instead of writing it as true                                                                                         | packages/animator/src/timeline/clip.ts:340 (toClip); clip.ts:286 (retimingToClip)                                                   |    10 |     0 |      2 | low      |
| D29 | The same TimelineTrack object listed twice in one tracks array shares a single hold per target, so the two placements collide                                              | packages/animator/src/timeline/trackHolds.ts:147 (visit, placementId)                                                               |    10 |     0 |      1 | low      |
| D30 | bindClip's checkClip accepts a clip loop value that animator.timeline refuses                                                                                              | packages/animator/src/timeline/clipShape.ts:126 (checkClip)                                                                         |    11 |     0 |      2 | low      |
| D31 | A nested timeline's shown target is committed at 1 when its parent's window closes                                                                                         | packages/animator/src/timeline/trackHolds.ts:152 (createTrackSampler visit) and :163 (apply sweep)                                  |    12 |     0 |      1 | medium   |
| D32 | A throwing fire handler escapes the frame, while a throwing book handler is caught and logged                                                                              | packages/animator/src/timeline/fireEvents.ts:77 (createEventFirer fire)                                                             |    12 |     0 |      1 | low      |
| D33 | An edit that shortens the duration clamps the playhead but leaves the event cursor past it, so events are skipped once the duration grows again                            | packages/animator/src/timeline/createTimeline.ts:140 (edit); packages/animator/src/timeline/playhead.ts:97 (setDuration)            |    13 |     0 |      1 | medium   |
| D34 | An event handler that pauses the timeline mid-frame has that frame's booking pass rebook every event the pause just retracted                                              | packages/animator/src/timeline/createTimeline.ts:69 (createTimeline tick → crossings.book)                                          |    15 |     0 |      1 | medium   |
| D35 | toClip's recipe for a running timeline writes the passes left instead of the loop count authored                                                                           | packages/animator/src/timeline/clip.ts:327 (toClip doc comment)                                                                     |    15 |     0 |      1 | medium   |
| D36 | Exclusive-to-inclusive window conversion subtracts too large an epsilon, so an event at the last representable time before a nested window's out point is skipped          | packages/animator/src/timeline/booking.ts:29                                                                                        |    16 |     1 |      0 | low      |
| D37 | A throwing target setter during hold release skips the remaining holds, stranding sampled values on later targets after teardown                                           | packages/animator/src/timeline/trackHolds.ts:205 (hold release loop)                                                                |    17 |     1 |      0 | medium   |
