## Play in the forward direction can restart a completed run backward
- where: packages/labkit/src/clock/transportControl.ts:80 (transportControl)
- scenario: Open a seekable 1,000 ms trial with `rate: -1` and the default start at 0. Pause, switch direction to forward, then play to the end. Press Play again. The handle's restart uses the declared negative rate, reopens at 1,000 ms, and sets rate to -1. The next played-out check sees the same end and returns before applying the selected forward rate. The run should restart from the beginning and play forward.
- evidence: read
- severity: medium
- fix: packages/clock/src/clock.ts
- size: design
- cause: restart uses declared direction instead of transport direction
- confidence: sure

## Held clocks keep the old mix when a new declaration changes only its factory
- where: packages/labkit/src/clock/HeldClock.tsx:158 (useDeclared)
- scenario: Render frames for a mix whose factory cues a patch selected by a config control. Change the selection while keeping the duration, step and other clock fields the same. Both specs have a factory so the declaration comparison keeps the old spec and its run. The frames keep showing the previous patch instead of the one selected in config.
- evidence: read
- severity: medium
- fix: packages/labkit/src/clock/trialClock.ts
- size: design
- cause: factory presence substitutes for declaration identity
- confidence: sure

## Held mix reads retain every stepped subject for the lifetime of the source
- where: packages/labkit/src/clock/heldMix.ts:91 (heldMixRun)
- scenario: Keep a HeldClock mounted as a preview of a stepped patch and inspect successive scene objects by their IDs through `useTrialMix().probe(id)`. Adding and removing objects and selecting their replacements keeps adding subjects to `followed` with no removal. Each later replay probes every old subject on every step, even after its object and preview are gone.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: permanent subject set on reusable run
- confidence: sure

## Held mix projection throws for a clock-compatible wrapper around a blits mix
- where: packages/labkit/src/clock/heldMix.ts:21 (readable)
- scenario: Declare a nonseekable stepped clock whose factory returns a wrapper exposing `now` and forwarding `probe` and `project` to its inner blits mix. The live clock accepts it because its time follows the supplied transport. HeldClock accepts it as a readable blits mix, then passes the wrapper to `TransportProjection.of`. Blits indexes the actual mix by identity and throws because the wrapper is absent. The held clock should use its per-frame fallback for that factory.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: duck typing cannot establish transport membership
- confidence: sure

## ClockFrames labels unreachable times as distinct held frames
- where: packages/labkit/src/clock/HeldClock.tsx:244 (ClockFrames)
- scenario: Use `spec={{ duration: 1000, start: 500, seekable: false, step: 100 }}` and `every={250}`. The 0 ms and 250 ms captions and render callback arguments describe two times, but both child clocks stand at 500 ms. The sequence should start at a reachable time or explicitly report the unreachable cells.
- evidence: read
- severity: low
- fix:
- size: function
- cause: sweep ignores the opening position of forward-only clocks
- confidence: sure

## Delayed replay overrides a ramp that is starting away from an endpoint
- where: packages/labkit/src/clock/TrialTransport.tsx:55 (TrialTransport)
- scenario: Let an untouched forward clock finish with `replay={3000}`. Just before the timer expires, start an application-driven reverse ramp from rest with `clock.ramp(-1, 500)`. If the timer fires before the next sync, the hold is still forward and elapsed is still at the end. Replay restarts the clock forward and replaces the active ramp instead of letting the requested reverse motion begin.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: replay checks endpoint and held direction without checking active motion
- confidence: sure

## Disabling clock hooks still adds listeners to the lab registry
- where: packages/labkit/src/clock/hooks.ts:44 (useTrialClockHandle)
- scenario: A story uses `useTransportControl(null)` to leave an unrelated lab clock unread, as Forge's `usePlayMoves` does. Each handle lookup still registers a listener on the lab's registry, even though the snapshot always resolves to null. With many such readers, each trial registration or removal calls all of their listeners despite the disabled setting.
- evidence: read
- severity: low
- fix:
- size: line
- cause: registry subscription is unconditional when a registry exists
- confidence: sure

## Files read

packages/labkit/src/clock/ClockFrames.stories.less
packages/labkit/src/clock/ClockFrames.stories.tsx
packages/labkit/src/clock/HeldClock.tsx
packages/labkit/src/clock/TrialTransport.tsx
packages/labkit/src/clock/contexts.ts
packages/labkit/src/clock/heldMix.ts
packages/labkit/src/clock/hooks.ts
packages/labkit/src/clock/index.ts
packages/labkit/src/clock/runTo.ts
packages/labkit/src/clock/transportControl.ts

<!-- done: 7 findings, files read: 10 -->
