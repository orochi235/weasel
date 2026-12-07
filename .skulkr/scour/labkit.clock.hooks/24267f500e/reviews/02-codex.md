## Rejected stored clock positions are reused after the fresh-open fallback
- where: packages/labkit/src/clock/useLabClocks.ts:29 (useLabClocks), packages/labkit/src/clock/useTrialClockSetup.ts:41 (open)
- scenario: A stored position has rate 0 and an elapsed field missing after a hand edit. createClock rejects the resulting NaN and reopenTrialClock opens fresh, but the caller mistakes the different elapsed for a clamped position. Its effect calls holdPosition with the rejected record, which tries to seek to undefined and throws again. The fresh clock should remain usable.
- evidence: read
- severity: medium
- fix: packages/labkit/src/clock/trialClock.ts
- size: function
- cause: elapsed comparison conflates fallback with clamping
- confidence: sure

## Config changes to the mix factory or history window never reach the clock
- where: packages/labkit/src/clock/trialClock.ts:28 (openingShape)
- scenario: A config-based clock changes its mix history window from 1000 to 5000 ms, or enables its mix after initially opening without one. Neither field affects the opening signature or the in-place declaration, so the clock keeps its old seek horizon or keeps returning null from useTrialMix.
- evidence: read
- severity: medium
- fix: packages/labkit/src/clock/useTrialClockSetup.ts
- size: function
- cause: mix and keep omitted from opening identity
- confidence: sure

## A valid replacement declaration can throw when applied to the outgoing handle
- where: packages/labkit/src/clock/useTrialClockSetup.ts:168 (useTrialClockSetup)
- scenario: A config changes {duration: 1000, start: 'end'} to {start: 0}. The first layout effect opens the valid replacement, but the next layout effect still closes over the old handle and calls declare on it. That handle was built with start 'end' and rejects an endless declaration. The replacement should take effect without touching the outgoing clock.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: layout effect uses outgoing handle after replacement
- confidence: sure

## Pausing a ramp from zero fails to mark the clock as manually controlled
- where: packages/labkit/src/clock/useTransportControl.ts:29 (useTransportControl)
- scenario: Call clock.ramp(1, 500) on an untouched paused clock, then call the transport's pause before the next sync. The rate assignment cancels the ramp, but rate, elapsed, pass and the hold are all unchanged, so touched stays false despite the manual cancellation.
- evidence: read
- severity: low
- fix:
- size: line
- cause: change detection omits ramp state
- confidence: sure

## A new declared speed can leave a playing clock at a different rate
- where: packages/labkit/src/clock/transportHold.ts:37 (transportHoldOf)
- scenario: Open with rate 2 and speed 1, create the hold, then ramp to 4. Halfway through, the live rate is 3 and the held speed is still 2 because an intermediate frame does not notify change subscribers. Declare speed 2. The declaration matches the cached hold, so the code skips setting the live rate and follows the ramp's rate instead. Until a transport chooses a speed, the playing clock should take the new declared speed.
- evidence: read
- severity: low
- fix:
- size: line
- cause: declared speed compared only with cached speed
- confidence: sure

## One transport can undo another transport's speed selection before a render
- where: packages/labkit/src/clock/useTransportControl.ts:25 (useTransportControl)
- scenario: Two controls share a paused clock at speed 1. In one event call the first control's setSpeed(2) and the second control's play(). The second control uses the snapshot it closed over at render and writes rate 1. The clock should play at the shared store's current speed 2.
- evidence: read
- severity: low
- fix: packages/labkit/src/clock/transportControl.ts
- size: function
- cause: command execution uses a per-control copy of the shared hold
- confidence: sure

## Reopening for an opening-only change drops the live loop setting
- where: packages/labkit/src/clock/useTrialClockSetup.ts:51 (reopen)
- scenario: Declare a one-pass 1000 ms clock, enable looping in the transport, pause after 2500 ms, and change config so the offered speeds change. The replacement uses the declared one-pass loop setting and clamps to 1000 ms, even though the config did not change the loop declaration. The live loop and its reachable playhead should carry over as they do across in-place declarations.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: replacement carries ClockPosition but drops runtime loop
- confidence: sure

## Reopening for an opening-only change forgets a position that is still waiting
- where: packages/labkit/src/clock/useTrialClockSetup.ts:50 (reopen)
- scenario: Open a one-pass 1000 ms trial with a stored paused position of 2500 ms. While it waits at 1000 ms, change the offered speeds. Reopen serializes 1000 ms and drops the old hold. Growing the duration to 3000 ms now leaves it at 1000 ms instead of restoring 2500 ms.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: replacement transfers clamped elapsed without the pending target
- confidence: sure

## A waiting trial position can be overwritten by another too-short span
- where: packages/labkit/src/clock/useTrialClockSetup.ts:187 (useTrialClockSetup)
- scenario: A trial remembers 2500 ms but opens on a 1000 ms span. The user grows it to 2000 ms and reloads the page before growing it to 3000 ms. The declaration and hold's seek notify the writer at the clamped position, so storage forgets 2500 ms even though the live hold is still waiting for it. The pending stored target should survive a reload until reached or superseded by an explicit clock move.
- evidence: read
- severity: medium
- fix: packages/labkit/src/clock/useLabClocks.ts
- size: function
- cause: persistence ignores a live pending restore
- confidence: sure

## Holding a toggle key repeatedly flips playback or direction
- where: packages/labkit/src/clock/useTransportKeys.ts:101 (useTransportKeyActions)
- scenario: Hold Space or R on the trial background long enough for keyboard autorepeat. The dispatcher presents repeat presses to the same immediate action and the invoker toggles on each one. A single press should toggle once while repeatable steps can still repeat.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: toggle actions ignore key repeat
- confidence: sure

## Transport shortcuts can steal navigation from a widget in a shadow root
- where: packages/labkit/src/clock/useTransportKeys.ts:87 (useTransportKeyActions)
- scenario: Focus a custom ARIA slider inside an open shadow root on a trial, then press ArrowRight. The dispatcher sees the retargeted host, and document.activeElement also returns the host. The transport misses the inner slider role, claims the key, and seeks while the slider should own navigation.
- evidence: read
- severity: low
- fix:
- size: function
- cause: focus lookup stops at shadow host
- confidence: sure

## A changed opening rate leaves Reset using the old rate
- where: packages/labkit/src/clock/trialClock.ts:28 (openingShape)
- scenario: A config replaces {rate: 1, speed: 1} with {rate: 0, speed: 1} while keeping the rest of its clock declaration. Neither signature changes and the original handle still captures opening rate 1. Reset starts playback even though the current declaration opens paused. Carrying the live rate across the edit should still allow Reset to use the new opening rate.
- evidence: read
- severity: medium
- fix: packages/labkit/src/clock/useTrialClockSetup.ts
- size: function
- cause: opening signature omits the rate used by Reset
- confidence: sure

## Reverse steals type-ahead from an ARIA listbox
- where: packages/labkit/src/clock/useTransportKeys.ts:41 (focusOwnsKey)
- scenario: A trial includes a focusable custom listbox with a Rome option and printable-key type-ahead. Press R while focus is on the listbox. The dispatcher has type-ahead protection for native selects, but the transport only checks ARIA widget roles for the four navigation keys. It claims R and reverses the clock when the listbox owns that key.
- evidence: read
- severity: low
- fix:
- size: function
- cause: ARIA ownership check covers navigation keys only
- confidence: sure

## Files read

packages/labkit/src/clock/transportHold.ts
packages/labkit/src/clock/trialClock.ts
packages/labkit/src/clock/useLabClocks.ts
packages/labkit/src/clock/useTransportControl.ts
packages/labkit/src/clock/useTransportKeys.ts
packages/labkit/src/clock/useTrialClockSetup.ts

<!-- done: 13 findings, files read: 6 -->
