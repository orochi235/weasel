## The ending fade loses the portion of the frame after the pole landing
- where: apps/site/demos/platformer/world.ts:250 (stepEnding)
- scenario: A slow 100 ms frame begins with 1.8 world units of slide remaining. The slide lands after 20 ms at 90 units per second, but the ending card still has zero elapsed time at the end of that frame. Its fade should already be 80 ms in.
- evidence: read
- severity: low
- size: function
- cause: landing frame credited entirely to the slide
- confidence: sure

## frameWorld reports a simulation step on frames below the fixed-step threshold
- where: apps/site/demos/platformer/world.ts:293 (frameWorld)
- scenario: With a fresh accumulator and the game running on a 144 Hz display, the first frame contributes about 6.9 ms, less than the 8.3 ms step. Physics and input never run, but frameWorld returns true despite promising to report whether the simulation stepped. SceneScrollerDemo also uses this result for audio pacing, which needs the running state even between steps.
- evidence: read
- severity: low
- fix: apps/site/demos/SceneScrollerDemo.tsx
- size: design
- cause: running state and completed-step status share one boolean
- confidence: sure

## A retracted footstep can permanently inflate the jitter readout
- where: apps/site/demos/platformer/usePlatformerAudio.ts:145 (usePlatformerAudio)
- scenario: Run at full speed, then briefly change speed while the next footstep is booked ahead. A booking whose current scale is within tolerance of the previous step can still have an altered timestamp from the intervening pace change. If the player jumps before that footstep sounds, the timeline retracts it and the hook rolls back the step count and timestamp, but the interval still contributes to the maximum jitter for the rest of the run. Only completed footfall pairs should contribute.
- evidence: read
- severity: low
- size: function
- cause: jitter maximum committed before the booking is irrevocable
- confidence: likely

## Files read

apps/site/demos/platformer/skin.ts
apps/site/demos/platformer/useInput.ts
apps/site/demos/platformer/usePlatformerAudio.ts
apps/site/demos/platformer/world.ts
apps/site/demos/platformer/worldLevel.ts

<!-- done: 3 findings, files read: 5 -->
