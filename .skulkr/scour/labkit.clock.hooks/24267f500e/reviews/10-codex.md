## Leaving while a ramp crosses zero saves an older playback position
- where: packages/labkit/src/clock/useLabClocks.ts:63 (useLabClocks)
- scenario: Halfway through a linear ramp from 1 to -1, a sync can land at rate zero with a later playhead position and a live ramp. If the page goes hidden then, the leave callback skips the write. The lab next opens from the position and ramp recorded when the ramp began.
- evidence: read
- severity: low
- fix: packages/labkit/src/clock/useTrialClockSetup.ts
- size: line
- cause: leave callback tests rate alone
- confidence: likely

## Choosing the current speed changes transport policy without marking the clock as touched
- where: packages/labkit/src/clock/useTransportControl.ts:35 (useTransportControl)
- scenario: Call setSpeed(1) on an untouched paused clock whose held speed is already 1. The hold stops following declared speeds, but its snapshot and the sampled clock fields stay identical, so touched stays false. Replay and other consumers of touched can still treat the clock as untouched even though the transport took ownership of its speed.
- evidence: read
- severity: low
- size: line
- cause: change detection omits the speed-choice flag
- confidence: sure

## Snapshot load counts retain closed trial IDs for the lifetime of the lab store
- where: packages/labkit/src/clock/trialLoads.ts:14 (markTrialLoaded)
- scenario: In a long-lived lab, repeatedly open a trial, save and load a snapshot, and close the trial. Each distinct trial ID leaves one entry in the load map after closure. The store stays alive and the map grows with every cycle.
- evidence: read
- severity: low
- fix: packages/labkit/src/state/trialRecordActions.ts
- size: design
- cause: per-store map has no removal path
- confidence: sure

## Reopening a nonseekable clock remaps elapsed as if it were seekable
- where: packages/labkit/src/clock/useTrialClockSetup.ts:74 (standing)
- scenario: A nonseekable clock with 1000 ms passes and at least three passes stands at elapsed 1500. A config edit changes duration to 2000 and also changes the speed menu. Changing duration alone keeps elapsed 1500 through declare. Changing both creates a seekable scratch clock that remaps elapsed to 2500 and then seeds the nonseekable replacement with that different time.
- evidence: read
- severity: medium
- size: line
- cause: scratch clock always uses seekable span semantics
- confidence: sure

## Switching to a nonseekable declaration can discard the playhead during a reverse ramp
- where: packages/labkit/src/clock/useTrialClockSetup.ts:61 (reopen)
- scenario: A trial clock midway through its run ramps from forward playback toward a negative rate. Change its declaration to nonseekable before the rate crosses zero. The replacement seed still carries a negative ramp target even though the live rate is positive. createClock rejects the target and reopenTrialClock opens from scratch, losing the playhead.
- evidence: read
- severity: medium
- size: line
- cause: only the immediate reverse rate is cleared
- confidence: sure

## A clock replacement can skip a declared speed change
- where: packages/labkit/src/clock/useTrialClockSetup.ts:77 (standing)
- scenario: Play a clock at 1 with a mounted transport that has never picked a speed. Edit the declaration to speed 2 and also change its speed menu. A speed-only edit notifies the existing hold and sets the live rate to 2. With the menu change, the scratch clock preserves rate 1, and the replacement hold starts from that rate with speed 2 already recorded as the current declaration. The replacement continues playing at 1.
- evidence: read
- severity: medium
- fix: packages/labkit/src/clock/transportHold.ts
- size: function
- cause: replacement bypasses the hold's declaration transition
- confidence: sure

## Replacing a waiting clock can drop the saved pass as soon as raw elapsed fits
- where: packages/labkit/src/clock/trialClock.ts:44 (reopenTrialClock)
- scenario: A recorded position has elapsed 2500, measured 1000 and pass 2. The trial opens with one 1000 ms pass and waits at its end. Change the declaration to three 2000 ms passes and change the offered speeds so the clock is replaced. The raw 2500 now fits and the replacement skips the hold, landing in pass 1. The same span change on the original clock resolves the hold at elapsed 4500 in pass 2.
- evidence: read
- severity: medium
- fix: packages/labkit/src/clock/useTrialClockSetup.ts
- size: function
- cause: raw elapsed equality is used as proof that a pending pass-relative position was reached
- confidence: sure

## A declared speed change leaves a ramp from rest headed to the old speed
- where: packages/labkit/src/clock/transportHold.ts:50 (transportHoldOf)
- scenario: With a transport mounted and no speed selected, call clock.ramp(1, 500) on a paused clock, then declare speed 2 before the first frame. The hold takes 2 but the live rate is still zero, so the ramp survives. When it settles at 1 the hold follows the live rate back to 1. The same declaration made once the ramp is underway switches the clock to 2.
- evidence: read
- severity: low
- size: function
- cause: the declaration handler treats a ramp at zero as paused
- confidence: sure

## Transport keys can go to the wrong trial from inside an open shadow root
- where: packages/labkit/src/clock/useTransportKeys.ts:108 (useTransportKeyActions)
- scenario: Trial A contains a web component with a focusable element in its open shadow root. Trial B is the lab's focused trial. Press a transport key on that element while both trials have transports. focusAmong returns the inner element, then owningTrial searches with closest, which stops at the shadow root. The key falls back to trial B instead of going to trial A. A transport anchored inside the shadow root is also ranked as outside every trial.
- evidence: read
- severity: medium
- fix: packages/labkit/src/lab/owningTrial.ts
- size: function
- cause: focus discovery crosses shadow boundaries but trial ownership does not
- confidence: sure

## Loading through the store can leave a mounted trial's clock at its old position
- where: packages/labkit/src/clock/useTrialClockSetup.ts:195 (useTrialClockSetup)
- scenario: Save a snapshot at elapsed 100, seek to 500, then call the public LabStoreState.loadSnapshot action on the mounted trial. With the same clock declaration, the store restores the saved record but only the lab command wrapper calls markTrialLoaded. The mounted clock stays at 500 and its next write replaces the loaded position.
- evidence: read
- severity: medium
- fix: packages/labkit/src/state/snapshotActions.ts, packages/labkit/src/lab/snapshotCommands.ts, packages/labkit/src/clock/trialLoads.ts
- size: function
- cause: the load marker is maintained outside the store action that applies the snapshot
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
