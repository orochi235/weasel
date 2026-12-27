## A replacement clock ignores the new declared speed when playback is already running

- where: packages/labkit/src/clock/useTrialClockSetup.ts:77 (standing)
- scenario: An instrument's config changes its declared speed from 1 to 2 and its offered speeds from [1, 2] to [1, 2, 4] while a transport is playing at 1 without a manually selected speed. The scratch clock takes up the new declaration without changing its rate, and the replacement opens at that rate. Its new transport hold initializes with declared speed 2 already seen, so playback stays at 1. Changing the declared speed alone makes an existing transport play at 2.
- evidence: read
- severity: medium
- fix: packages/labkit/src/clock/useTrialClockSetup.ts, packages/labkit/src/clock/transportHold.ts
- size: function
- cause: clock replacement bypasses the transport's declared-speed transition
- confidence: sure

## Switching to a forward-only clock can reset the playhead during a reverse ramp

- where: packages/labkit/src/clock/useTrialClockSetup.ts:61 (reopen)
- scenario: A seekable clock at 500 ms ramps from rate 1 toward -1. Before it crosses zero, a config change declares seekable false. The saved rate is still positive so the reopening code forwards the negative ramp target, which createClock rejects for a forward-only clock. reopenTrialClock then opens fresh at the declaration's start, losing the current playhead.
- evidence: read
- severity: medium
- size: function
- cause: only the instantaneous rate is checked for seekability
- confidence: sure

## An older playhead can appear in the wrong pass when a loop reopens shorter

- where: packages/labkit/src/clock/trialClock.ts:44 (reopenTrialClock)
- scenario: Reopen a three-pass clock saved 800 ms into its first 1000 ms pass, after lowering the declared pass duration to 500 ms. The raw elapsed 800 still fits in the total run, so the function returns no pending position. The clock opens 300 ms into its second pass, and growing the span later cannot restore the saved position in its first pass.
- evidence: read
- severity: medium
- size: function
- cause: the pending check uses total elapsed without considering the saved pass
- confidence: sure

## Snapshot load counters outlive deleted trials

- where: packages/labkit/src/clock/trialLoads.ts:5 (loadsOf)
- scenario: In one long-lived lab, repeatedly add a trial, save and load one of its snapshots, then close the trial. Each load adds a counter under the trial's generated id. Closing the trial leaves the counter in the store's map, so it grows with the number of trials ever loaded rather than the number that still exist.
- evidence: read
- severity: low
- fix: packages/labkit/src/clock/trialLoads.ts, packages/labkit/src/state/trialRecordActions.ts, packages/labkit/src/lab/storeCommands.ts
- size: function
- cause: load generations have no trial-lifetime cleanup
- confidence: sure

## Reset can place a replacement clock at the old config's opening time

- where: packages/labkit/src/clock/useTrialClockSetup.ts:202 (useTrialClockSetup)
- scenario: An instrument derives its clock's start from an editable config field, with an opening config of 0 ms. Change the field to 500 ms, then use the lab's Reset command. The command resets the outgoing handle, which opens at 500. The restored config changes the opening shape and the hook treats it as an ordinary edit, reopening at the outgoing handle's 500 ms instead of the restored declaration's 0.
- evidence: read
- severity: medium
- fix: packages/labkit/src/clock/useTrialClockSetup.ts, packages/labkit/src/lab/storeCommands.ts
- size: design
- cause: reset reaches the outgoing handle before the reset declaration takes effect
- confidence: sure

## A shortcut inside a trial's shadow root can control the focused trial instead

- where: packages/labkit/src/clock/useTransportKeys.ts:108 (useTransportKeyActions)
- scenario: With trial B selected, focus a plain tabindex element inside an open shadow root hosted by an instrument in trial A and press ArrowRight. focusAmong follows focus into that root, but owningTrial uses closest and cannot cross the root to find A. The action falls back to B and steps B's playhead, even though the shortcut came from A.
- evidence: read
- severity: medium
- fix: packages/labkit/src/clock/useTransportKeys.ts, packages/labkit/src/lab/owningTrial.ts
- size: function
- cause: ownership lookup stops at the shadow boundary
- confidence: likely

## Removing a duplicate trial view can leave a registered clock with no declaration

- where: packages/labkit/src/clock/trialDeclarations.ts:33 (createDeclarations.delete)
- scenario: Mount two Trial views of the same id under one lab, with the second view mounted after the first. The clock registry explicitly supports this and falls back to the first handle when the second view unmounts. The declaration table has already overwritten the first view's entry, so removing the second leaves the first clock registered with no declaration until that view commits again. Saving a snapshot in that interval skips recording its live playhead.
- evidence: read
- severity: medium
- size: design
- cause: declarations discard shadowed registrations that the clock registry retains
- confidence: sure

## Pausing during a rate ramp loses the current speed

- where: packages/labkit/src/clock/useTransportControl.ts:32 (touching)
- scenario: Start a ramp from rate 1 toward 3, wait until a frame advances the live rate to about 2, then pause via the transport and press Play. The hold still contains 1 because the clock has not sent a change notification since the start of the ramp. Pause cancels the ramp and sets rate to zero before the hold can sample the live rate, so Play resumes at 1.
- evidence: read
- severity: medium
- fix: packages/labkit/src/clock/useTransportControl.ts, packages/labkit/src/clock/transportHold.ts
- size: function
- cause: pause uses a notification-based hold without sampling the live ramp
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
<!-- done: 8 findings, files read: 8 -->
