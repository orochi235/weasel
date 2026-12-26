## A suspended-audio footstep can disappear from the count after it has fallen
- where: apps/site/demos/platformer/footstepStats.ts:55 (createFootstepStats)
- scenario: With the audio context suspended, the demo books a silent footstep against the page clock 50 ms ahead. Pause running after 60 ms, before the playhead crosses the contact and before the next 200 ms stats poll. The animator can still retract the booking because its clock is the frozen audio clock. The retraction deletes the pending footstep even though the page clock says it already fell. The count should include it whether the stats poll ran before or after the pause.
- evidence: read
- severity: medium
- size: line
- cause: retraction ignores the booking's own due clock
- confidence: sure

## The stomp test can award a stomp on a descending side collision
- where: apps/site/demos/platformer/entities.ts:92 (resolveContacts)
- scenario: In a normal 120 Hz step, approach a walker head-on with the player's feet 0.1 world units above its top and the horizontal boxes 1.5 units apart. At player vx 170, enemy vx -40, and player vy 300, the feet pass the top before the 1.75 units of relative horizontal travel close the gap. The boxes first meet at the side, yet the final overlap and previous bottom produce a stomp. A descending side entry should hurt.
- evidence: read
- severity: medium
- fix: apps/site/demos/platformer/world.ts
- size: design
- cause: previous vertical edge without horizontal overlap at the crossing
- confidence: sure

## The resume frame advances gameplay using time spent in a hidden tab
- where: apps/site/demos/platformer/frameTimer.ts:27 (createFrameTimer)
- scenario: Switch away while the scene scroller is running mid-jump, then return after a second. The animator resumes and the timer suppresses the interval readout, but still passes 0.1 seconds to the world. The first visible frame can consume twelve physics ticks and visibly move the player and walkers in one jump. The clock should rebase on resume so this frame consumes zero hidden time, as the repository's frame-loop rule requires.
- evidence: read
- severity: medium
- fix: apps/site/demos/__tests__/platformerFrameTimer.test.ts
- size: line
- cause: resume flag gates the readout only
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
