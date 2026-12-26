## The swarm can spawn a walker inside the level's left wall
- where: apps/site/demos/platformer/entities.ts:49 (createEnemies)
- scenario: Invoke the retained demo's swarm at the starting position x = 60. Candidate 14 is x = 60 - 180 + 14 × 9 = 6. The scan finds the ground under column 0 and spawns an 18-unit-wide walker spanning x = -3 to 15. Negative columns are solid in tileAt. The walker starts embedded in the boundary even though the center column passed the spawn check.
- evidence: read
- severity: low
- fix:
- size: function
- cause: spawn clearance checked only at the center column
- confidence: sure

## A descending side impact can be scored as a stomp
- where: apps/site/demos/platformer/entities.ts:92 (resolveContacts)
- scenario: A full-speed player descends beside a walker. At the beginning of a fixed step, the player's bottom is 0.5 units above the walker's top and the horizontal boxes are 1 unit apart. With vy = 300 and the player and walker moving toward each other at 170 and 40 units/s, the player's feet cross the top after about 1.7 ms, while horizontal contact starts after about 4.8 ms. Both boxes overlap at the end of the 8.3 ms step. The resolver awards a stomp even though the first contact was with the side, which should hurt a vulnerable player.
- evidence: read
- severity: medium
- fix: apps/site/demos/platformer/world.ts
- size: design
- cause: stomp classification combines prior vertical position with final horizontal overlap
- confidence: sure

## Retracting a due but unread footstep erases it from the HUD count
- where: apps/site/demos/platformer/footstepStats.ts:55 (createFootstepStats)
- scenario: The audio hook books a silent step while the audio context is suspended. The stats booking uses a performance-clock deadline, which passes while the animator's audio booking clock is still frozen. Pause the run before the next 200 ms HUD poll, while the edge is still ahead of the animator playhead. The timeline can retract the booking and the returned callback removes the due step from pending. The HUD should count it because its own booking deadline already passed. Whether it is counted currently depends on whether read ran before the retraction.
- evidence: read
- severity: low
- fix:
- size: line
- cause: retraction drops the booking without settling its deadline
- confidence: sure

## The simulation advances on the first frame after a hidden tab resumes
- where: apps/site/demos/platformer/frameTimer.ts:27 (createFrameTimer.frame)
- scenario: Switch tabs mid-jump, wait a second, and return while the game is running. The resume flag suppresses the frame readout but the timer still hands frameWorld 0.1 seconds from the hidden interval. The game can advance roughly twelve physics steps immediately, landing or taking damage at the first visible update. CLAUDE.md's frame-loop rule calls for rebasing the clock on resume. The existing timer test explicitly expects the capped simulation step, so it also needs to change.
- evidence: read
- severity: medium
- fix: apps/site/demos/__tests__/platformerFrameTimer.test.ts
- size: line
- cause: resume discards the diagnostic interval only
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

<!-- done: 4 findings, files read: 11 -->
