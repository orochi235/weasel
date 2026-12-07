## Clock edits to the mix or its history window leave the old clock running
- where: packages/labkit/src/clock/trialClock.ts:28 (openingShape)
- scenario: A config-dependent clock changes its mix factory or changes keep from 1 second to 10 seconds. Its opening key stays the same and declare cannot update either field. The old mix and history window stay in use, so a seek 5 seconds back still stops at the old horizon.
- evidence: read
- severity: medium
- fix: packages/labkit/src/clock/useTrialClockSetup.ts
- size: function
- cause: incomplete opening identity
- confidence: sure

## Changing the declared direction can leave Reset playing the old direction
- where: packages/labkit/src/clock/trialClock.ts:28 (openingShape)
- scenario: A config-dependent seekable clock changes its opening rate from 1 to -1. Both keys stay the same because the derived speed is 1. Reset still uses the original positive rate captured by createClock. It should reset at the newly declared opening rate.
- evidence: read
- severity: medium
- fix: packages/labkit/src/clock/useTrialClockSetup.ts
- size: function
- cause: signed opening rate omitted from identity
- confidence: sure

## Explicitly choosing the current speed leaves it subject to declaration changes
- where: packages/labkit/src/clock/transportHold.ts:53 (transportHoldOf)
- scenario: A caller explicitly sets a paused transport's speed to its current 1×. A later declaration sets speed to 2× and Play uses 2×, even though the transport has set a speed. A direction-only write still needs to leave declaration following enabled.
- evidence: read
- severity: low
- fix: packages/labkit/src/clock/transportControl.ts, packages/labkit/src/clock/useTransportControl.ts
- size: design
- cause: explicit speed choice inferred from value change
- confidence: sure

## Two transport controls can resume at different speeds before React rerenders
- where: packages/labkit/src/clock/useTransportControl.ts:25 (useTransportControl)
- scenario: In one event, two controls over the same paused clock call A.setSpeed(2) and B.play(). A updates the shared hold, but B plays at the 1× captured when its control was created. The live rate notification then overwrites the shared hold with 1×. Play should use the speed just selected on A.
- evidence: read
- severity: medium
- fix: packages/labkit/src/clock/transportControl.ts
- size: function
- cause: shared state captured per control
- confidence: sure

## Canceling a pending ramp with Pause leaves the transport untouched
- where: packages/labkit/src/clock/useTransportControl.ts:29 (useTransportControl)
- scenario: While the clock is paused, code starts a ramp to 1× and the caller manually calls Pause before the next frame. Setting rate to zero cancels the ramp, yet rate, elapsed, pass and hold all compare equal before and after. The manual intervention should mark the transport touched so automatic replay yields to it.
- evidence: read
- severity: low
- fix:
- size: line
- cause: touch detection omits ramp state
- confidence: sure

## A type-ahead listbox can reverse the clock instead of moving selection
- where: packages/labkit/src/clock/useTransportKeys.ts:37 (focusOwnsKey)
- scenario: Focus a custom ARIA listbox that supports type-ahead and press R to select an item such as Red. The role guard checks only arrows, Home and End, and the dispatcher's control guard handles printable type-ahead for native select only. The transport claims the key and reverses playback. The listbox should get its type-ahead key.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: widget guard covers only navigation keys
- confidence: sure

## Shadow-root focus can send a transport key to the wrong trial
- where: packages/labkit/src/clock/useTransportKeys.ts:87 (useTransportKeyActions)
- scenario: With trial A last selected, focus a neutral element in trial B inside an open shadow root whose host is outside both trial elements. Space lands with document.activeElement set to the host. The transport lookup falls back to A instead of finding the focused element's enclosing trial B.
- evidence: read
- severity: low
- fix:
- size: function
- cause: focus lookup stops at the shadow host
- confidence: sure

## A clock remake loses a stored position still waiting for a longer span
- where: packages/labkit/src/clock/useTrialClockSetup.ts:47 (reopen)
- scenario: Reopen a stored elapsed of 3000 ms on a 1000 ms clock, which waits at 1000 until its duration grows. Edit the offered speeds first. The new handle is seeded with the clamped 1000, and the hold for 3000 is released with the old handle. Growing the duration then leaves the clock at 1000 instead of recovering 3000.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: remake snapshots only the clamped playhead
- confidence: sure

## One config edit can persist the outgoing clock's position in place of the replacement's
- where: packages/labkit/src/clock/useTrialClockSetup.ts:168 (useTrialClockSetup)
- scenario: Change both the offered speeds and origin of a paused clock at elapsed 500 ms, from origin 0 to 100. The first layout effect builds the new handle at elapsed 500 under the new origin, then the declaration effect still sees the rendered old handle. Declaring on that handle moves it to elapsed 400 and its still-active persistence subscription saves 400. The new paused handle has no position notification to correct the record. Reload opens at 400 even though the replacement stood at 500.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: declaration effect targets a superseded handle
- confidence: sure

## A refused saved position is reused immediately after the clock opens fresh
- where: packages/labkit/src/clock/useLabClocks.ts:29 (useLabClocks)
- scenario: A saved clock position has elapsed 500 but is missing its rate, such as after a hand edit. createClock rejects it and reopenTrialClock opens the seekable clock fresh at zero. The elapsed mismatch then installs a hold that seeks to 500 anyway. Both lab and trial clocks should only hold a saved position that was accepted but could not be reached yet.
- evidence: read
- severity: low
- fix: packages/labkit/src/clock/trialClock.ts, packages/labkit/src/clock/useTrialClockSetup.ts
- size: function
- cause: refusal and clamping both inferred from elapsed mismatch
- confidence: sure

## StrictMode calls a shared clock's mix factory twice on mount
- where: packages/labkit/src/clock/useLabClocks.ts:23 (useLabClocks)
- scenario: Mount a Lab with a shared clock and a mix factory under development StrictMode. React invokes the state initializer twice, so the factory builds on two transports and the first is discarded. A factory that binds a renderer to a transport runs that binding twice, whereas trial setup deliberately opens once under the same lifecycle.
- evidence: read
- severity: low
- fix:
- size: function
- cause: caller factory invoked from state initializer
- confidence: sure

## A restored playhead stays pinned after its saved position becomes reachable
- where: packages/labkit/src/clock/useLabClocks.ts:35 (useLabClocks)
- scenario: A lab clock with a 1000 ms duration reopens a saved 3000 ms position. Changing duration to 6000 restores 3000 as intended. A later duration write to 12,000 should preserve phase and land at 6000. The original hold is still subscribed and seeks back to 3000 instead. Trial setup also keeps the hold active after fulfillment.
- evidence: read
- severity: medium
- fix: packages/labkit/src/clock/useTrialClockSetup.ts
- size: function
- cause: restoration hold never released on fulfillment
- confidence: sure

## An intermediate span change overwrites a saved position while it is still pending
- where: packages/labkit/src/clock/useLabClocks.ts:41 (useLabClocks)
- scenario: A lab clock reopening a saved 3000 ms position clamps to its 1000 ms span. Its duration grows to 2000 and the live hold still waits for 3000, but the writer saves the clamped 2000 ms position. Reload before the next increase and grow the span to 4000. The original position is gone from storage, so the reopened clock cannot restore 3000. The trial writer likewise saves transient positions while waiting.
- evidence: read
- severity: medium
- fix: packages/labkit/src/clock/useTrialClockSetup.ts
- size: function
- cause: persistence ignores pending restoration
- confidence: sure

## Files read

packages/labkit/src/clock/transportHold.ts
packages/labkit/src/clock/trialClock.ts
packages/labkit/src/clock/useLabClocks.ts
packages/labkit/src/clock/useTransportControl.ts
packages/labkit/src/clock/useTransportKeys.ts
packages/labkit/src/clock/useTrialClockSetup.ts

<!-- done: 13 findings, files read: 6 -->
