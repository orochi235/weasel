## Reopening can land in a different pass without detecting a restore
- where: packages/labkit/src/clock/trialClock.ts:44 (reopenTrialClock)
- scenario: Persist a paused clock at elapsed 1500 in pass 1 of a 1000 ms declaration with three passes. Reopen with the declared duration reduced to 600 ms. Elapsed 1500 still fits the run, so the function reports no restore and opens in pass 2 at 300 ms into it. The recorded pass 1 at 500 ms into it is reachable at elapsed 1100.
- evidence: read
- severity: medium
- fix: packages/clock/src/clock.ts, packages/clock/src/hold.ts
- size: design
- cause: comparing raw elapsed instead of the recorded position mapped onto the new declaration
- confidence: sure

## A key from a trial's shadow tree can operate a different trial
- where: packages/labkit/src/clock/useTransportKeys.ts:108 (useTransportKeyActions)
- scenario: Put a focusable readout inside an open shadow root hosted in trial A and leave the lab's focused trial set to B. Focus the readout programmatically and press R with keyed transports for both trials. focusAmong returns the inner readout, but owningTrial uses closest and parentElement, which stop at the shadow root. The action falls back to B even though the key came from A.
- evidence: read
- severity: low
- fix: packages/labkit/src/lab/owningTrial.ts
- size: function
- cause: trial ownership walks DOM parents after focus has crossed a shadow boundary
- confidence: sure

## Snapshot load counters retain closed trials for the life of the lab
- where: packages/labkit/src/clock/trialLoads.ts:14 (markTrialLoaded)
- scenario: In one open lab, repeatedly add a trial, save and load a snapshot, then close the trial and delete its snapshot. Each new trial receives a fresh ID, and each load permanently adds that ID to the store's map. Its size grows with the number of trials ever loaded even when only one trial remains.
- evidence: read
- severity: low
- fix: packages/labkit/src/state/trialRecordActions.ts, packages/labkit/src/lab/storeCommands.ts
- size: design
- cause: load counters are keyed by trial ID and have no removal path
- confidence: sure

## Switching to a forward-only clock during a reverse ramp resets the playhead
- where: packages/labkit/src/clock/useTrialClockSetup.ts:61 (reopen)
- scenario: At elapsed 5000 on a seekable clock moving forward, call ramp(-1, 1000) and switch the instrument's declaration to seekable: false before the ramp crosses zero. The saved rate is nonnegative, so the replacement still receives the negative ramp target. createClock rejects it and reopenTrialClock opens fresh. The clock should keep elapsed 5000 and discard the unsupported motion.
- evidence: read
- severity: medium
- size: line
- cause: the conversion checks the current rate and omits the ramp target
- confidence: sure

## Changing declared speed and an opening option together keeps the old playing speed
- where: packages/labkit/src/clock/useTrialClockSetup.ts:205 (useTrialClockSetup)
- scenario: With a transport mounted and no manually chosen speed, play a trial at 1×. Changing only its declared speed to 2× updates the live rate through transportHoldOf. Changing speed to 2× and also changing the offered speeds in the same config edit reopens at the old recorded rate of 1×. The replacement hold initializes from that rate and has already seen the new declaration, so playback stays at 1×.
- evidence: read
- severity: medium
- fix: packages/labkit/src/clock/transportHold.ts
- size: function
- cause: replacing a clock bypasses the hold's live declaration change handling
- confidence: sure

## A ramp crossing zero can leave an out-of-date position on page exit
- where: packages/labkit/src/clock/useLabClocks.ts:63 (useLabClocks)
- scenario: Start a seekable lab clock forward at 1× and ramp it to −1× over one second. At the halfway frame, rate is zero, elapsed has advanced and the ramp still has time left. A pagehide at that point skips recording and leaves the full ramp and earlier elapsed from its initial notification. The same exit guard is used for trial clocks.
- evidence: read
- severity: low
- fix: packages/labkit/src/clock/useTrialClockSetup.ts
- size: line
- cause: the exit guard checks current rate alone
- confidence: sure

## Adding an opening option makes an origin edit move a forward-only clock
- where: packages/labkit/src/clock/useTrialClockSetup.ts:74 (standing)
- scenario: Pause a clock declared seekable: false at elapsed 500. Change its origin from 0 to 100 and keep every opening option the same. ClockHandle.declare keeps elapsed 500, as required for the forward-only run. Make the same origin edit while also changing the offered speeds and the scratch clock instead moves elapsed to 400, which becomes the real replacement's position.
- evidence: read
- severity: medium
- size: function
- cause: the scratch declaration forces a forward-only clock to use seekable positioning rules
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

<!-- done: 7 findings, files read: 8 -->
