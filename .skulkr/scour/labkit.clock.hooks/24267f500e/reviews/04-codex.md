## A declared speed change can leave an active ramp overriding the new speed

- where: packages/labkit/src/clock/transportHold.ts:37 (transportHoldOf)
- scenario: Start at declared speed 1, set the clock rate directly to 2, and schedule a ramp to 4. Before advancing a frame, declare speed 2. Since the hold already tracks the instantaneous rate of 2, the declaration skips the rate write that would replace the ramp. Subsequent frames carry the rate toward 4 instead of playing at the newly declared speed.
- evidence: read
- severity: low
- fix:
- size: line
- cause: rate update gated on held speed
- confidence: likely

## An invalid saved playhead can crash the shared clock after its fresh fallback succeeds

- where: packages/labkit/src/clock/useLabClocks.ts:29 (useLabClocks)
- scenario: A hand-edited saved position has elapsed "bad" and rate 0. Opening it fails and reopenTrialClock makes a valid fresh clock. The elapsed comparison still treats the rejected record as pending, and the effect sends "bad" to holdPosition, whose seek throws on the resulting NaN. The shared clock should stay at its fresh opening.
- evidence: read
- severity: low
- fix: packages/labkit/src/clock/trialClock.ts, packages/labkit/src/clock/useTrialClockSetup.ts
- size: design
- cause: fallback loses seed rejection status
- confidence: sure

## Switching a trial's opening options loses a playhead that was waiting for a larger span

- where: packages/labkit/src/clock/useTrialClockSetup.ts:50 (reopen)
- scenario: Reopen a seekable trial saved at 3000 ms with its duration now 2000 ms. Change only its offered speeds, then grow the duration to 4000 ms. The speed-list edit recreates the clock seeded at its clamped 2000 ms and releases the old hold, so the later growth never restores 3000 ms.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: replacement samples the clamped clock
- confidence: sure

## Config changes to a trial's mix and history budget are ignored

- where: packages/labkit/src/clock/trialClock.ts:29 (openingShape)
- scenario: A config-driven trial changes keep from 1000 ms to 10000 ms without changing its other clock fields. The live clock keeps the original transport and its 1000 ms history, so a backward seek several seconds into the requested history still lands at the old horizon. Likewise, switching between two stable factories or adding a mix to a previously plain clock leaves useTrialMix returning the old mix or null. Both options are used only at clock construction and are absent from the shape that triggers replacement.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: omitted opening-only options
- confidence: sure

## A batched direction change can undo another transport's speed change

- where: packages/labkit/src/clock/useTransportControl.ts:25 (useTransportControl)
- scenario: Two custom controls returned by the hook share one paused clock at 1×. In the same event, A calls setSpeed(2) and B calls setBackward(true) before React renders again. B's control was built with speed 1, and writes that speed back alongside its new direction. The shared hold should end up backward at 2×.
- evidence: read
- severity: medium
- fix: packages/labkit/src/clock/transportControl.ts
- size: function
- cause: action closures copy shared state
- confidence: sure

## A combined duration and opening-option edit can move the clock to a different pass

- where: packages/labkit/src/clock/useTrialClockSetup.ts:50 (reopen)
- scenario: A three-pass trial with 1000 ms passes stands at elapsed 1500 ms, 500 ms into pass 2. Edit its config to set duration to 2000 ms and change its speed list in the same render. The replacement opens at raw elapsed 1500 ms, which now falls in pass 1. Changing duration alone uses declare and would keep pass 2 at elapsed 2500 ms.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: replacement skips declaration position mapping
- confidence: sure

## Reloading a re-enabled trial can resurrect the previous clock's position

- where: packages/labkit/src/clock/useTrialClockSetup.ts:183 (useTrialClockSetup)
- scenario: Seek a paused trial to 1500 ms, switch its config to disable the clock, then re-enable it with the same stored position. It correctly opens fresh at 0, but the old record survives because subscribing writes nothing initially and pagehide skips paused clocks. Reload without touching the new clock and it opens at the old 1500 ms.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fresh opening leaves stale persisted seed
- confidence: sure

## Transport keys can drive playback while focus is on a shadow-root canvas

- where: packages/labkit/src/clock/useTransportKeys.ts:87 (useTransportKeyActions)
- scenario: Focus a canvas with its own keyboard bindings inside an open shadow root in a lab, then press ArrowRight with an eligible keyed transport. The document's activeElement is the shadow host, so the canvas exclusion misses and registers the key as applicable to the transport. The transport should leave that key to the focused canvas.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: focus lookup stops at shadow host
- confidence: sure

## A select-only ARIA combobox can lose its activation key to the transport

- where: packages/labkit/src/clock/useTransportKeys.ts:37 (focusOwnsKey)
- scenario: Focus a select-only combobox implemented as a focusable div with role="combobox". With a keyed transport available, pressing Space can toggle playback and consume the key used to open the combobox. The dispatcher recognizes native select activation, but its control selector and this hook's checks both miss this widget.
- evidence: read
- severity: medium
- fix: packages/gestures/src/ui/keyOwner.ts
- size: function
- cause: missing combobox key ownership
- confidence: sure

## Disabling a trial clock leaves its old mix and history retained

- where: packages/labkit/src/clock/useTrialClockSetup.ts:164 (useTrialClockSetup)
- scenario: Run a trial with a mix and a sizable retained transport history, then switch its clock declaration to null and keep the trial mounted. The slot is cleared and the effects release their registrations, but lastDeclared.current still references the old handle, which owns the mix and transport. The old clock and its history stay reachable until the trial mounts a replacement or unmounts.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: declaration ref retains dropped handle
- confidence: sure

## A partial span increase overwrites the saved position still waiting to be reached

- where: packages/labkit/src/clock/useLabClocks.ts:42 (useLabClocks)
- scenario: A saved shared clock position is 4000 ms, but the opened duration is 1000 ms. Grow the live duration to 2000 ms. The hold continues waiting for 4000 ms, but the duration notification writes the clamped 2000 ms position to storage. Reload at this point, then grow the duration to 5000 ms. The original target is gone even though no action released the hold. The trial-clock subscription has the same failure when its declaration grows partway.
- evidence: read
- severity: medium
- fix: packages/labkit/src/clock/useTrialClockSetup.ts
- size: function
- cause: persistence samples clamped playhead during hold
- confidence: sure

## Pausing a pending ramp does not mark the transport as touched

- where: packages/labkit/src/clock/useTransportControl.ts:29 (useTransportControl)
- scenario: At the end of a run with rate 0, programmatically schedule a ramp from 0 toward a negative rate. Before the first sync, call pause() through the hook. The pause cancels the ramp, but rate, elapsed, pass and the hold object all compare equal. The transport still reports untouched, so its replay can proceed after a deliberate intervention.
- evidence: read
- severity: low
- fix:
- size: line
- cause: touch comparison omits ramp state
- confidence: sure

## Files read

packages/labkit/src/clock/transportHold.ts
packages/labkit/src/clock/trialClock.ts
packages/labkit/src/clock/useLabClocks.ts
packages/labkit/src/clock/useTransportControl.ts
packages/labkit/src/clock/useTransportKeys.ts
packages/labkit/src/clock/useTrialClockSetup.ts

<!-- done: 12 findings, files read: 6 -->
