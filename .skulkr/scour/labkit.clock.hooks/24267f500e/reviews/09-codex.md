## Snapshot-load bookkeeping grows with every loaded trial ever removed
- where: packages/labkit/src/clock/trialLoads.ts:5 (loadsOf)
- scenario: In a long-lived lab, repeatedly create a trial, load a snapshot into it, and remove it. Each generated destination ID stays in the store's load-counter map after removal, so memory grows with past trials even if only one trial is active.
- evidence: read
- severity: low
- fix: packages/labkit/src/state/trialRecordActions.ts, packages/labkit/src/clock/trialLoads.ts
- size: design
- cause: per-trial counters have no removal lifecycle
- confidence: sure

## Unmounting the newer setup erases the older setup's live declaration
- where: packages/labkit/src/clock/trialDeclarations.ts:28 (createDeclarations)
- scenario: One mounted setup declares an own clock for a trial, a second setup publishes for the same ID during a handoff, and the second setup unmounts while the first stays mounted. The map returns undefined until the first happens to commit again. Snapshot saving skips the still-live clock while its declaration is missing.
- evidence: read
- severity: low
- size: function
- cause: one slot discards the previous live owner
- confidence: sure

## Changing the speed and speed menu together leaves a playing clock at the old speed
- where: packages/labkit/src/clock/useTrialClockSetup.ts:205 (useTrialClockSetup)
- scenario: A trial transport has never picked a speed and is playing at 1. Its config changes the declared speed to 2 and the offered speeds from [1, 2] to [1, 2, 4]. The replacement opens at the recorded live rate of 1, so the transport still shows and plays 1. Changing only the declared speed uses declare on the existing clock and correctly switches it to 2.
- evidence: read
- severity: medium
- fix: packages/labkit/src/clock/useTrialClockSetup.ts, packages/labkit/src/clock/transportHold.ts
- size: function
- cause: replacement initializes the hold after the speed declaration has already changed
- confidence: sure

## A replacement can stop waiting at the wrong place in a looping run
- where: packages/labkit/src/clock/useTrialClockSetup.ts:58 (reopen)
- scenario: Restore a position at elapsed 2500 in pass 2 of a 1000 ms run (500 ms into that pass, with measured duration and pass in the record). A declaration with 2000 ms and one pass clamps it and holds it for elapsed 4500. Change the declaration to three passes and also change the offered speeds, forcing replacement. The replacement accepts raw elapsed 2500 and drops the hold, landing in pass 1 instead of 500 ms into pass 2. Increasing just the pass count lets the existing hold reach 4500.
- evidence: read
- severity: medium
- fix: packages/labkit/src/clock/useTrialClockSetup.ts, packages/labkit/src/clock/trialClock.ts
- size: function
- cause: reopening compares raw elapsed rather than the pending position mapped to the new span
- confidence: sure

## Switching to a forward-only clock can discard an otherwise usable position
- where: packages/labkit/src/clock/useTrialClockSetup.ts:61 (reopen)
- scenario: A seekable trial is midway through a forward run and has started ramping toward reverse. Config switches it to seekable false. Its current rate is still positive, so the replacement receives the old negative ramp target. Clock creation rejects that target and falls back to the declaration's start, losing the playhead. The compatibility adjustment should cancel the unsupported ramp and preserve the position.
- evidence: read
- severity: medium
- size: line
- cause: checks the current rate without checking the recorded ramp target
- confidence: sure

## Unmounting a playing lab clock loses its last stretch of playback
- where: packages/labkit/src/clock/useLabClocks.ts:63 (useLabClocks)
- scenario: Start the lab clock, let it play for several seconds without pausing, then switch away from the lab and remount it with the same storage key. Frame-only motion produces no subscription writes. Cleanup removes the page-leave listener without saving the playhead, so the remount resumes from the last clock notification instead of where playback stopped.
- evidence: read
- severity: medium
- size: function
- cause: persistence has no final checkpoint on unmount
- confidence: sure

## Transport keys can use a background window's focus
- where: packages/labkit/src/clock/useTransportKeys.ts:49 (focusAmong)
- scenario: A lab's only enabled keyed transport is in an undocked panel in a separate window. Leave focus on a canvas in that window, switch to the main lab window, and press Space from the lab background. The main document is missing from the candidates because no keyed transport sits there. The focus check reads the popout's retained canvas focus and suppresses the shortcut from the main window.
- evidence: read
- severity: low
- fix: packages/labkit/src/clock/useTransportKeys.ts, packages/labkit/src/lab/LabActions.tsx
- size: design
- cause: guesses key origin from transport documents
- confidence: likely

## Loading a snapshot through the store leaves the mounted clock unchanged
- where: packages/labkit/src/clock/useTrialClockSetup.ts:195 (useTrialClockSetup)
- scenario: Keep a trial's clock mounted at 2000 ms and call the exported lab store's loadSnapshot action with a snapshot saved at 500 ms, using the same clock declaration. The store replaces the record, but only the lab command wrapper changes the counter the clock setup watches. The clock stays at 2000 ms and its next write can replace the loaded clock position.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/snapshotActions.ts, packages/labkit/src/lab/snapshotCommands.ts, packages/labkit/src/clock/trialLoads.ts
- size: design
- cause: only the command wrapper publishes clock reloads, after the store update
- confidence: sure

## An immediately resolved restore leaves the old position in storage
- where: packages/labkit/src/clock/trialClock.ts:71 (restorePosition)
- scenario: A lab clock has stored elapsed 2500, measured duration 3000, and shown origin 0. Open with duration 2000 and origin 1000. The initial open clamps raw elapsed to 2000, then holdPosition maps the stored shown time to reachable elapsed 1500 and seeks there synchronously. restorePosition releases without calling its completion callback, and the caller's persistence subscription is installed afterward. If the clock stays paused, even leaving the page keeps the stale elapsed and origin in the record.
- evidence: read
- severity: low
- size: line
- cause: synchronous hold completion bypasses the completion callback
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

<!-- done: 9 findings, files read: 8 -->
