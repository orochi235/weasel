## Spike damage extends into the air above the drawn spike
- where: apps/site/demos/platformer/physics.ts:201 (spikeOverlap)
- scenario: Descend over a spike until the player's feet enter the first 3.6 world units of the spike tile. The overlap test reports damage immediately, even though sceneWorld starts the spike polygon 3.6 units below the tile top and the player has yet to reach it.
- evidence: read
- severity: medium
- fix: apps/site/demos/platformer/sceneWorld.ts
- size: function
- cause: hazard collision uses the full tile bounds
- confidence: sure

## The goal flag floats beside the pole throughout the slide
- where: apps/site/demos/platformer/sceneWorld.ts:109 (flagpoleNodes)
- scenario: Look at the goal before grabbing it or while the flag descends. The polygon painter inscribes the triangle in a circle with radius half the smaller pose dimension. Its rightmost point is about 3.4 units left of the pole center, while the pole starts 1.5 units left of center. The resulting gap stays visible because syncScene uses the same horizontal placement.
- evidence: read
- severity: low
- size: function
- cause: the flag placement treats the polygon pose as its painted bounds
- confidence: sure

## Sound playback accepts options that some or all voices ignore
- where: apps/site/demos/platformer/sfx.ts:49 (playSound)
- scenario: Call playSound with a positive rate and the land cue. The rate retunes the noise voice while the note voice drops it. A loop option is accepted for every cue and dropped for every voice. The declared options and the function comment promise shared options, so callers can request a setting the cue cannot apply consistently.
- evidence: read
- severity: low
- size: design
- cause: generic playback options reused for mixed one-shot voices
- confidence: sure

## A jump buffered through touchdown can expire before the launch check
- where: apps/site/demos/platformer/physics.ts:165 (stepBody)
- scenario: Press jump 14 fixed steps before touching down, with no coyote time left. On the touchdown step about 3.3 ms remain in the 120 ms buffer, but collision sets onGround only after the jump check. On the following step the buffer is decremented to zero before the grounded jump check, so an input that was still buffered at contact gets dropped.
- evidence: read
- severity: medium
- size: function
- cause: buffered jump checks precede landing and run after the next buffer decrement
- confidence: sure

## Files read

apps/site/demos/platformer/level.ts
apps/site/demos/platformer/physics.ts
apps/site/demos/platformer/playerPose.ts
apps/site/demos/platformer/sceneWorld.ts
apps/site/demos/platformer/sfx.ts
apps/site/demos/platformer/skeleton.ts

<!-- done: 4 findings, files read: 6 -->
