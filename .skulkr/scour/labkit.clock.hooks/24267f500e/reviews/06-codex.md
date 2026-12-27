## Reopening a trial can discard a ramp whose target is newly forbidden
- where: packages/labkit/src/clock/useTrialClockSetup.ts:61 (reopen)
- scenario: A seekable trial is partway through a ramp from forward to backward, while its instantaneous rate is still positive. Change its config so the clock becomes nonseekable. Reopening preserves the negative ramp target, so createClock rejects the position and reopenTrialClock opens at the declaration's start. The clock should keep its position and drop the newly forbidden motion.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: only the instantaneous rate is checked on reopen
- confidence: sure

## Loading a snapshot while its clock declaration disappears consumes the new seed
- where: packages/labkit/src/clock/useTrialClockSetup.ts:129 (useSeededClock)
- scenario: Load a snapshot with a saved clock position into a mounted trial whose resolved config currently has a clock, but whose loaded config temporarily declares none while awaiting data. The null-opening branch records the just-loaded seed as the dropped clock's seed and consumes the restart. When the declaration returns with that same record, the clock opens fresh. It should use the loaded position.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: restart consumed before there is a clock to reopen
- confidence: sure

## Reopening a nonseekable clock remaps elapsed time when its span changes
- where: packages/labkit/src/clock/useTrialClockSetup.ts:74 (standing)
- scenario: A nonseekable clock is at elapsed 1500 in a repeating 1000 ms pass. Change its duration to 2000 and its step at the same time. The step triggers a replacement, and the seekable scratch clock moves elapsed to 2500 to keep pass 1. ClockSpec promises nonseekable clocks keep elapsed (clamped) across declaration changes, so the replacement should stand at 1500, just as a duration-only edit would.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: span conversion forces seekable behavior
- confidence: sure

## A waiting playhead can land at the wrong time when the clock is replaced
- where: packages/labkit/src/clock/useTrialClockSetup.ts:57 (reopen)
- scenario: A position recorded at elapsed 2500 with a 3000 ms pass and origin 0 is waiting on a 1000 ms clock. Change the declaration to duration 3000, origin 1000, and a different step to force a replacement. It opens at raw elapsed 2500, so there is no restore installed. The wanted shown time 2500 was reachable at elapsed 1500, where a span edit without replacement would have put it.
- evidence: read
- severity: medium
- fix: packages/labkit/src/clock/trialClock.ts
- size: function
- cause: replacement tests reachability using untranslated elapsed
- confidence: sure

## A replacement can advertise backward playback on a forward-only clock
- where: packages/labkit/src/clock/transportHold.ts:78 (transportHoldOf)
- scenario: Reverse a paused seekable trial and change its config to make it nonseekable. The replacement adopts the backward flag. Presentation state in presentationMessages.ts reports a negative rate while resumeRateOf and Play use a positive one. The hold used by these readers should agree about the active direction.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: direction adopted without checking the destination clock
- confidence: sure

## Snapshot load counters retain every deleted trial ID
- where: packages/labkit/src/clock/trialLoads.ts:5 (loadsOf)
- scenario: Keep one lab open and repeatedly create a trial, load a snapshot over it, and close it. Each distinct loaded ID remains in the strong Map for the store's lifetime even after its record and mounted setup are gone. The counter should stop keeping closed IDs alive.
- evidence: read
- severity: low
- fix: packages/labkit/src/state/trialRecordActions.ts
- size: function
- cause: per-store map has no expiry for removed trials
- confidence: sure

## Focus inside an open shadow root can route a key to the wrong trial
- where: packages/labkit/src/clock/useTransportKeys.ts:108 (useTransportKeyActions)
- scenario: Focus a non-input element inside a web component's open shadow root in trial B while trial A is the lab's focused trial. The focus lookup returns an element inside the root, and owningTrial uses closest and parentElement without crossing to the host. Space is attributed to trial A although it came from trial B.
- evidence: read
- severity: medium
- fix: packages/labkit/src/lab/owningTrial.ts
- size: function
- cause: trial lookup stops at the shadow boundary
- confidence: likely

## A forward-only clock loses a saved position before its duration can grow
- where: packages/labkit/src/clock/trialClock.ts:63 (restorePosition)
- scenario: Reopen a nonseekable lab or trial clock at saved elapsed 2500 while its current duration is 1000, then grow its duration to 3000 when its content is ready. The clock opens at 1000 and holdPosition declines the hold because the clock cannot seek. The next span notification writes 1000 over 2500, although the setup promises to retain an out-of-range saved position until the span reaches it.
- evidence: read
- severity: medium
- fix: packages/labkit/src/clock/useLabClocks.ts, packages/labkit/src/clock/useTrialClockSetup.ts
- size: design
- cause: persistence wait is tied to a seek-only hold
- confidence: sure

## A new declared speed is ignored while a ramp starts from rest
- where: packages/labkit/src/clock/transportHold.ts:50 (transportHoldOf)
- scenario: With an untouched paused clock and a mounted transport, call clock.ramp(1, 500), then change the declared speed to 2 before the first frame. The transport reports the ramp as playing, but the hold's declared-speed path sees rate 0 and leaves the old ramp intact. The clock moves toward 1, which replaces the newly declared 2 in the hold when the ramp finishes.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: declared-speed update treats an active ramp at zero as paused
- confidence: sure

## Explicitly choosing the current speed does not cancel automatic replay
- where: packages/labkit/src/clock/useTransportControl.ts:35 (useTransportControl)
- scenario: A trial is waiting for its automatic replay after ending. Through useTransportControl, choose the current speed before the timer fires. The call locks in that speed by changing the hold's chosen flag, but the hook compares only the hold snapshot and clock fields. The trial still automatically replays after this manual transport action.
- evidence: read
- severity: low
- fix:
- size: line
- cause: change detection omits the chosen flag
- confidence: sure

## Files read

packages/labkit/src/clock/transportHold.ts
packages/labkit/src/clock/trialClock.ts
packages/labkit/src/clock/trialDeclarations.ts
packages/labkit/src/clock/trialLoads.ts
packages/labkit/src/clock/useLabClocks.ts
packages/labkit/src/clock/useTransportControl.ts
packages/labkit/src/clock/useTransportKeys.ts
packages/labkit/src/clock/useTrialClockSetup.ts

<!-- done: 10 findings, files read: 8 -->
