# The weasel–blits seam

Where each part of weasel's timing and motion lives, for anyone changing animation code and deciding whether a
change belongs in weasel or in blits (`@msb235/blits`, `~/src/blits`). The rule behind the table is in CLAUDE.md:
blits is the innermost kernel, and a timing or curve capability is built there first and carried by weasel, never
reimplemented beside it.

Read against the code on 2026-12-03, on branch `animator-over-blits` with blits 1.8.2.

## What lives where

| Concern | blits answers | weasel does | Where in weasel |
|---|---|---|---|
| Easing curves | Every curve: CSS beziers, Penner names, `steps`, `linear()` points (`curve`, `penner`) | Names them as values an editor can show and save (`EasingSpec`) | `geom/src/easings.ts`, `geom/src/easingSpec.ts`, `animator/src/timeline/keyEasing.ts` |
| Motion values | Tweens, springs, coasts and paths as voices on a mix, their closed forms, when they land (`tween`, `spring`, `glide`) | Turns an animator call into a voice on its target's subject, and reads the subject back | `animator/src/engine/codec.ts`, `codecVoice.ts` |
| Summing a target's axes | Per-axis channels: `sum`, `angle()` lanes, `quat()` members of a `vec` | Says which axes are angles and which are quaternion blocks (`TargetAxes`), and composes offsets on them | `animator/src/engine/lanes.ts`, `offsetMath.ts` |
| Interrupts and velocity handoff | `replaces: tag` takes a tag's voices on one subject over at their velocity; `mix.velocity` reads it | Keeps `cancelKey` as a blits tag, retires the animations a new one interrupts (every holder, or only its own target's with `interrupt: 'target'`) | `animator/src/engine/table.ts`, `offsetPhysics.ts` |
| Holds | `role(channel)`: a role's weighted fold over flat arrays, with no mix | Keeps each row's holds and weights, and their distance from the committed value | `animator/src/engine/holdStore.ts` |
| Waits and staggers | Timer voices that write nothing, woken by `marks` | Arms one per waiting animation and re-arms it with `sleep` | `animator/src/engine/timers.ts` |
| An animation's clock | Each voice's clock, paced by one rate | Reads an animation's clock from its voices; keeps one only for an animation with none | `animator/src/engine/voiceClocks.ts`, `schedule.ts` |
| Playing backward | Takes a voice out once its clock is back at 0 | Ends the animation holding its start | `animator/src/engine/rewinds.ts` |
| Timeline tracks | `keys` patches find a segment and ease it; `passesOf`, `sourceAt` and `remapLength` answer loops and nested clocks | Books a timeline's tracks and events against its playhead, and binds clips to the scene | `animator/src/timeline/` (`booking.ts` is weasel's own scheduling) |
| Clocks | `transport`: time that pauses, seeks and runs at a rate | `@weasel-js/clock` wraps it as a declared, recordable clock; `useElapsed` counts a frame loop's running time on one | `clock/src/`, `react/src/useElapsed.ts` |
| The frame loop | Nothing: weasel does not use blits' `ticker` or `loop()` | The host decides when frames happen (`useVisibleRaf`) and blits answers what is due on each (ruled 2026-11-30) | `animator/src/useAnimator.ts`, `engine/frame.ts` |
| Bookkeeping | Nothing | The table of live animations, `cancelKey`/`pauseKey`/`isActive`, events, `live()` | `animator/src/engine/table.ts`, `roster.ts`, `observe` |
| Committing to targets | Nothing | A target commits its destination as an animation starts and shows destination plus what is left | `animator/src/target.ts`, `engine/offsets.ts` |
| The compositor | The motion a handed-off spring or coast samples (`solveSpring`, a coast being a spring with no pull) | Samples it into keyframes and plays them through `Element.animate` | `animator/src/engine/handoff/` |
| Gesture → motion | `glide`: decay with edges | A flung view's pan inertia, behind `useVisibleRaf` | `core/src/core/viewport/useDecayLoop.ts` |
| Pose override plies | `mix` with `mul`/`last` channels folds a node's plies | The plies and their order | `core/src/core/scene/poseOverrides/posePlies.ts` |
| Slew limiting | `slewStep` | `slew`, the animator's per-second limit in each direction | `animator/src/slew.ts` |

## Not yet on blits

- A timeline's own schedule (`timeline/booking.ts`) books events and tracks in animator rather than as blits cues.
