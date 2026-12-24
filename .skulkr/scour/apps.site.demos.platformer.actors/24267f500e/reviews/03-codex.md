## The fade contract disagrees with the first switching step
- where: apps/site/demos/platformer/animState.ts:11 (AnimState)
- scenario: The first idle-to-run step at 120 Hz returns a fade of about 0.069. The field promises zero at the switch, while the test explicitly expects the step to count toward the fade.
- evidence: read
- severity: low
- fix:
- size: line
- cause: documentation omits elapsed time on the switching step
- confidence: sure

## The rig's documented anchor raises the feet above the floor
- where: apps/site/demos/platformer/boneRig.ts:33 (boneLocalPoses)
- scenario: Pass the grounded player's center as documented. At bind pose the feet end at that center, 11 units above the floor. syncScene instead passes the player's bottom.
- evidence: read
- severity: low
- fix:
- size: line
- cause: foot anchor documented as body center
- confidence: sure

## The fall clip starts at a different apex pose than the jump clip ends on
- where: apps/site/demos/platformer/clips.ts:77 (FALL)
- scenario: Hold a jump through its apex. The fall target starts with hip y = 0 and right shin rotation = 0.03 while the jump target ends at hip y = -2 and right shin rotation = 0.4. The cross-fade blends between two different poses for zero vertical speed.
- evidence: read
- severity: low
- fix:
- size: line
- cause: independently authored apex keys
- confidence: sure

## The hurt animation exits halfway through its recovery
- where: apps/site/demos/platformer/clips.ts:81 (HURT)
- scenario: Take an enemy hit. The world sets hurt for the first 200 ms of invulnerability, so the 400 ms clip switches away around its midpoint and skips the latter half of its recovery.
- evidence: read
- severity: low
- fix: apps/site/demos/platformer/world.ts
- size: line
- cause: independent state and clip durations
- confidence: sure

## Goal detection reports success before the player covers the goal center
- where: apps/site/demos/platformer/entities.ts:104 (atGoal)
- scenario: With the standard player aligned vertically with the goal and 15 units away horizontally, atGoal returns true. The nearest edge of the 14-unit player box is still 8 units from the goal center.
- evidence: read
- severity: low
- fix:
- size: line
- cause: tile overlap substitutes for point containment
- confidence: sure

## Footsteps resume at an old phase after the run pose restarts
- where: apps/site/demos/platformer/footsteps.ts:11 (FOOTSTEPS)
- scenario: Stop running 100 ms into a stride and start again. The pose starts a new cycle, while usePlatformerAudio resumes the paused audio timeline from the old phase. Its next sound can land about 150 ms into a stride whose pose contacts are at 0 and 250 ms.
- evidence: read
- severity: medium
- fix: apps/site/demos/platformer/usePlatformerAudio.ts
- size: function
- cause: audio follows run speed without following cycle resets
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
apps/site/demos/platformer/footsteps.ts

<!-- done: 6 findings, files read: 9 -->
