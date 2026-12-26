## The flagpole can be caught from underneath its solid platform
- where: apps/site/demos/platformer/flagpole.ts:42 (grabsPole)
- scenario: In WORLD, stay on the bottom ground and run right under the final raised platform. The 22-unit player fits in the 24-unit passage beneath it. At y=349 the player's head is y=338, so the grab succeeds against baseY=336 only if the player reaches above the base. During the normal jump under this platform, however, collision stops the head at y=336 exactly, and the inclusive comparison counts that touch from below as a catch. The run is won through a solid tile, and stepEnding moves the player up to the pole's landing point above the platform. A ceiling contact below the pole should not count as reaching it.
- evidence: read
- severity: medium
- size: line
- cause: bottom-end equality accepts contact from the underside
- confidence: sure

## A retraction can erase a footstep that has already fallen
- where: apps/site/demos/platformer/footstepStats.ts:55 (createFootstepStats)
- scenario: Using the booking callback exposed by usePlatformerAudio, book a silent step for page time 1080, advance the page clock to 1090, and stop the booking before the next stats poll. The returned stop callback deletes the step from pending, so the next read reports zero instead of one. The same stop after a stats poll preserves the step, making the count depend on whether the HUD had polled.
- evidence: read
- severity: low
- size: line
- cause: retraction removes a pending booking without settling elapsed steps
- confidence: sure

## The swarm can spawn a walker partly inside a wall
- where: apps/site/demos/platformer/entities.ts:34 (standingRow)
- scenario: Trigger the SceneScroller swarm at the initial spawn, x=60. Its ninth-unit spacing supplies a candidate at x=6 over the first ground tile. standingRow accepts the candidate because its center column is open, then createEnemies produces an 18-unit walker whose left edge is x=-3. tileAt treats the left boundary as solid, and stepEnemy checks only the leading edge, so an inward-moving walker stays partly in the wall for several fixed steps. Spawn placement should take the full collision box into account before adding the walker.
- evidence: read
- severity: low
- size: function
- cause: spawn clearance checks only the center column
- confidence: sure

## Files read

apps/site/demos/platformer/animState.ts
apps/site/demos/platformer/bed.ts
apps/site/demos/platformer/boneRig.ts
apps/site/demos/platformer/callouts.ts
apps/site/demos/platformer/camera.ts
apps/site/demos/platformer/clips.ts
apps/site/demos/platformer/entities.ts
apps/site/demos/platformer/flagpole.ts
apps/site/demos/platformer/footstepStats.ts
apps/site/demos/platformer/footsteps.ts
apps/site/demos/platformer/frameTimer.ts

<!-- done: 3 findings, files read: 11 -->
