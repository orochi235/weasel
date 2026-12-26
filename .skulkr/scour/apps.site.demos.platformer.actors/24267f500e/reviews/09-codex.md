## Returning to the demo after a hidden tab advances the game by a tenth of a second
- where: apps/site/demos/platformer/frameTimer.ts:27 (createFrameTimer.frame)
- scenario: Switch tabs while the player is falling toward a pit, then return after a few seconds. The resume flag hides the frame-time reading but still sends 100 ms to the simulation, enough for about twelve fixed steps and potentially a death on the first frame back. The frame loop is required to rebase its elapsed-time clock on resume.
- evidence: read
- severity: medium
- fix: apps/site/demos/__tests__/platformerFrameTimer.test.ts
- size: line
- cause: resume suppresses the readout while retaining the suspended interval as simulation time
- confidence: sure

## A descending player can enter through an enemy's side and be awarded a stomp
- where: apps/site/demos/platformer/entities.ts:92 (resolveContacts)
- scenario: On a fixed step, the player starts 0.5 world units above the enemy's top and 1 unit outside its side. At a downward speed of 300 the feet cross the top after about 1.7 ms, while running toward the enemy at a relative speed of 210 closes the horizontal gap after about 4.8 ms. By the end of the 8.3 ms step the boxes overlap. The contact is a stomp even though horizontal overlap began after the feet passed the top, so entry through the side should hurt.
- evidence: read
- severity: low
- fix: apps/site/demos/platformer/world.ts, apps/site/demos/__tests__/platformerEntities.test.ts
- size: design
- cause: stomp classification uses the previous vertical edge with end-of-step horizontal overlap
- confidence: sure

## Retraction can erase a footstep that has already fallen
- where: apps/site/demos/platformer/footstepStats.ts:55 (createFootstepStats.book)
- scenario: Book a silent footstep against the page clock while the audio context is suspended. Before the next stats poll, let the page-clock deadline pass and pause the run. The animator can still call the stop handle because its audio clock stopped during suspension. Retraction drops the fallen booking and the next read undercounts steps. The returned retraction promises to preserve any step whose deadline has passed on its own clock.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: retraction removes the booking without checking its deadline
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
