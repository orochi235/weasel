## The lab clock retries a malformed stored playhead after recovering from it
- where: packages/labkit/src/clock/useLabClocks.ts:29 (useLabClocks)
- scenario: With a seekable lab or trial clock, a malformed saved record with rate 0 and a missing elapsed field makes reopening fail and fall back to a fresh clock. The elapsed comparison then schedules a hold of that same rejected record. The effect seeks to undefined, which becomes NaN and throws, defeating the fresh-clock recovery.
- evidence: read
- severity: low
- fix: packages/labkit/src/clock/trialClock.ts, packages/labkit/src/clock/useTrialClockSetup.ts
- size: function
- cause: rejected and clamped records are treated alike
- confidence: sure

## A retained control resumes at an obsolete speed after another transport changes it
- where: packages/labkit/src/clock/useTransportControl.ts:25 (useTransportControl)
- scenario: An instrument retains the control in a callback while its paused clock is set to 1x. A second transport changes the shared hold to 2x, then the retained callback calls play. The action starts at 1x and the hold subscriber adopts 1x again. The action should resume at the current shared 2x.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: action closures capture a snapshot of the shared hold
- confidence: sure

## Pausing a ramp from zero leaves automatic replay enabled
- where: packages/labkit/src/clock/useTransportControl.ts:30 (useTransportControl)
- scenario: At the end of a replaying trial, start a programmatic ramp from rate 0 and call the transport's pause action before the next sync. Pause cancels the ramp, but rate, elapsed, pass and the hold all compare equal. The already scheduled automatic replay still fires even though the user stopped the clock.
- evidence: read
- severity: low
- fix:
- size: line
- cause: change detection omits ramp state
- confidence: sure

## Simultaneous declaration changes can apply an invalid intermediate spec to the old clock
- where: packages/labkit/src/clock/useTrialClockSetup.ts:168 (useTrialClockSetup)
- scenario: A config switches from { duration: 1000, start: 'end' } to { start: 0 }. Both specs are valid. The first layout effect creates the replacement, but the later effect still has the old handle from render and declares the new endless duration on it. That handle still opens at 'end' and throws. The new spec should take effect on the replacement alone.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the declaration effect uses a stale handle during replacement
- confidence: sure

## A config-dependent mix factory or history limit can change without reaching the clock
- where: packages/labkit/src/clock/trialClock.ts:28 (openingShape)
- scenario: A trial switches between two config modes with identical duration and transport options but different mix factories, or changes only its mix's keep limit. The opening key stays equal, and the in-place declaration does not apply either field. The original mix and history policy remain active.
- evidence: read
- severity: medium
- fix: packages/labkit/src/clock/useTrialClockSetup.ts
- size: design
- cause: opening comparison omits mix and keep
- confidence: sure

## Changing the speed menu resets the clock's user-selected loop mode
- where: packages/labkit/src/clock/useTrialClockSetup.ts:51 (reopen)
- scenario: A one-pass trial is switched to repeat from its transport and plays into pass two. A config edit only changes the offered speeds. The replacement opens from the one-pass declaration because ClockPosition carries no loop override. Its time clamps to the end of pass one and the hold pauses it instead of continuing the same pass on repeat.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: replacement snapshots omit runtime loop state
- confidence: sure

## A clock replacement discards the saved position still waiting for a longer run
- where: packages/labkit/src/clock/useTrialClockSetup.ts:50 (reopen)
- scenario: Reopen a trial at a stored 6000 ms with a current duration of 1000 ms. While it is held at 1000 ms, change only the offered speeds, then increase the duration to 10000 ms. The replacement saves the clamped position and creates no hold for 6000 ms, so the trial never returns to its saved time.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: replacement captures elapsed without transferring the pending hold
- confidence: sure

## An instrument's updated opening rate is ignored by Reset
- where: packages/labkit/src/clock/trialClock.ts:28 (openingShape)
- scenario: A config-driven clock changes its declared rate from 1 to 2 while duration and the other opening fields stay fixed. The in-place declaration updates the speed, but Reset still writes the original opening rate of 1. Reset should use the current declaration's rate.
- evidence: read
- severity: medium
- fix: packages/labkit/src/clock/useTrialClockSetup.ts, packages/clock/src/clock.ts
- size: function
- cause: opening rate is collapsed into transport speed
- confidence: sure

## Holding Space or R repeatedly flips playback state
- where: packages/labkit/src/clock/useTransportKeys.ts:100 (useTransportKeyActions)
- scenario: Hold Space on an ordinary focused trial element for longer than the OS repeat delay. The dispatcher runs immediate bindings on repeats, and each repeat toggles playback again. One press should toggle once. Holding R similarly flips direction on each repeat.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: toggle actions accept key autorepeat
- confidence: sure

## Transport arrows can intercept navigation inside a shadow-root widget
- where: packages/labkit/src/clock/useTransportKeys.ts:87 (useTransportKeyActions)
- scenario: An instrument puts a focused ARIA slider inside an open shadow root and relies on the transport ownership guard to leave navigation alone. document.activeElement is the host, so the slider role is never seen. If the widget has not prevented default, ArrowRight falls through to transport scrubbing and the dispatcher consumes the event.
- evidence: read
- severity: low
- fix:
- size: function
- cause: ownership checks stop at the outer active element
- confidence: sure

## A duration edit can replace an unreachable saved position with its temporary clamp
- where: packages/labkit/src/clock/useLabClocks.ts:41 (useLabClocks)
- scenario: A record at 6000 ms is reopened against a 1000 ms run. Increase the duration to 2000 ms, which still cannot reach the held position. The duration and hold notifications persist elapsed 2000. If the lab reloads before the duration reaches 6000, the original target is gone. The trial's persistence effect also saves the temporary clamp.
- evidence: read
- severity: medium
- fix: packages/labkit/src/clock/useTrialClockSetup.ts
- size: function
- cause: persistence ignores an active pending position
- confidence: sure

## Changing duration together with an opening option moves playback into the wrong pass
- where: packages/labkit/src/clock/useTrialClockSetup.ts:50 (reopen)
- scenario: An endless 1000 ms loop stands at elapsed 1500 ms, in pass 1 at 500 ms. A config update changes both duration to 2000 ms and offered speeds. The new clock opens at raw elapsed 1500 ms, now in pass 0. It should preserve pass 1 and the time shown within it, landing at elapsed 2500 ms as an in-place declaration would.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: raw elapsed crosses declaration spans without remapping
- confidence: sure

## Reopening a paused clock loses the transport's chosen speed and direction
- where: packages/labkit/src/clock/useTrialClockSetup.ts:51 (reopen)
- scenario: Pause a trial, select 2x and reverse in its transport, then change the configured start or offered speeds. The replacement saves rate 0 and gets a new hold keyed to the new clock. Play resumes forward at the declared speed, and the replacement also forgets that the transport was touched, so it can enable automatic replay again.
- evidence: read
- severity: medium
- fix: packages/labkit/src/clock/transportHold.ts
- size: function
- cause: replacement transfers clock position without transport state
- confidence: sure

## Setting an invalid speed poisons the shared transport hold
- where: packages/labkit/src/clock/useTransportControl.ts:39 (useTransportControl)
- scenario: A caller passes Infinity from a computed speed to setSpeed while paused. It succeeds and writes Infinity into the shared hold, since only a playing clock gets a validating rate write. Later, Play throws in the clock's rate setter. A rejected speed should leave the last usable hold intact.
- evidence: read
- severity: low
- fix: packages/labkit/src/clock/transportControl.ts
- size: line
- cause: hold changes before speed validation
- confidence: sure

## The transport keeps an obsolete rate while a ramp is running
- where: packages/labkit/src/clock/transportHold.ts:34 (transportHoldOf)
- scenario: Start at 1x and ramp to 3x over a second. At the midpoint the current rate is 2x, but the hold still reads 1x because the clock only sends a frame callback for that step. The transport re-renders with the old speed, and pausing midway leaves 1x held for the next Play instead of the 2x it was running at when paused.
- evidence: read
- severity: low
- fix: packages/labkit/src/clock/useTransportControl.ts
- size: function
- cause: hold observes discrete changes only
- confidence: sure

## Files read

packages/labkit/src/clock/transportHold.ts
packages/labkit/src/clock/trialClock.ts
packages/labkit/src/clock/useLabClocks.ts
packages/labkit/src/clock/useTransportControl.ts
packages/labkit/src/clock/useTransportKeys.ts
packages/labkit/src/clock/useTrialClockSetup.ts
<!-- done: 15 findings, files read: 6 -->
