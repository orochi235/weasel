## Ending fade loses the time remaining after the flagpole landing
- where: apps/site/demos/platformer/world.ts:242 (stepEnding)
- scenario: A 100 ms frame starts with the player 1 world unit above the bottom of the pole. The slide lands after about 11 ms, but the other 89 ms never reaches the ending fade clock. The same elapsed time split into multiple frames produces a different fade.
- evidence: read
- severity: low
- fix:
- size: function
- cause: landing frame never advances the fade clock
- confidence: sure

## A frame reports a simulation step even when it only accumulates time
- where: apps/site/demos/platformer/world.ts:290 (frameWorld)
- scenario: On a 240 Hz display, the first running frame can supply roughly 4 ms to an empty accumulator. The 120 Hz simulation takes no step and reads no input, but frameWorld returns true despite promising to report whether the simulation stepped. SceneScrollerDemo passes that result to the audio hook as its simulation signal.
- evidence: read
- severity: low
- fix: apps/site/demos/SceneScrollerDemo.tsx
- size: function
- cause: running state returned as evidence of a completed step
- confidence: sure

## Restart leaves the audio state listener attached to the old context
- where: apps/site/demos/platformer/usePlatformerAudio.ts:90 (enableAudio)
- scenario: Enable audio and click Restart. The hook disposes the engine and closes its context, but its anonymous statechange callback remains registered on that context and captures the old engine and hook state. The identity check only skips the update when the callback runs. Teardown should detach the listener it installed.
- evidence: read
- severity: low
- fix:
- size: function
- cause: listener registration has no matching removal
- confidence: sure

## Retracted footsteps can permanently inflate the jitter readout
- where: apps/site/demos/platformer/usePlatformerAudio.ts:145 (step)
- scenario: While running at a steady speed, a footfall booked ahead during a delayed frame can widen spread. Pause or jump before that footfall sounds. The booking is withdrawn and the previous timestamp and scale restored, but its interval still contributes to the lifetime maximum shown as steady-state jitter.
- evidence: read
- severity: low
- fix:
- size: function
- cause: maximum updated before a retractable booking becomes final
- confidence: sure

## Files read

apps/site/demos/platformer/skin.ts
apps/site/demos/platformer/useInput.ts
apps/site/demos/platformer/usePlatformerAudio.ts
apps/site/demos/platformer/world.ts
apps/site/demos/platformer/worldLevel.ts

<!-- done: 4 findings, files read: 5 -->
