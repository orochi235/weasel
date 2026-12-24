## The winning slide drops the frame time after landing
- where: apps/site/demos/platformer/world.ts:241 (stepEnding)
- scenario: With one world unit left to slide and a 100 ms frame, the player reaches the floor after about 11 ms. The branch marks the slide done but leaves the ending fade clock at zero, discarding about 89 ms after landing. The same elapsed time split across smaller frames advances the fade.
- evidence: read
- severity: low
- fix:
- size: function
- cause: discarded time past the slide endpoint
- confidence: sure

## Footsteps resume at a different phase from the visible run cycle
- where: apps/site/demos/platformer/usePlatformerAudio.ts:228 (endFrame)
- scenario: With audio enabled, jump while running midway between steps and keep moving through the landing. The pose starts a new run cycle near phase zero on landing, while the audio timeline resumes at the old mid-stride phase. Footfalls then sound out of phase with the visible contacts for the ensuing run.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: audio playhead retained across pose cycle resets
- confidence: sure

## The footstep count includes silent bookings that a pause cannot retract
- where: apps/site/demos/platformer/usePlatformerAudio.ts:135 (step in usePlatformerAudio)
- scenario: Run before enabling audio, then pause after the timeline books a footfall ahead of its crossing. The count increments on booking, and the silent branch returns no stop handle, so the unplayed crossing stays in the readout even if the player never runs again.
- evidence: read
- severity: low
- fix:
- size: function
- cause: silent bookings increment the count without a retraction handle
- confidence: sure

## Files read

apps/site/demos/platformer/skin.ts
apps/site/demos/platformer/useInput.ts
apps/site/demos/platformer/usePlatformerAudio.ts
apps/site/demos/platformer/world.ts
apps/site/demos/platformer/worldLevel.ts

<!-- done: 3 findings, files read: 5 -->
