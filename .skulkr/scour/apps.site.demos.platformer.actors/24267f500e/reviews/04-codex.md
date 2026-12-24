## The run pose and footstep track advance at different rates during slow movement
- where: apps/site/demos/platformer/animState.ts:53 (advance)
- scenario: While accelerating or decelerating on the ground, both tracks are active above 1 world unit per second, but the pose's minimum rate is 0.15 and the audio track's is 0.2. The footstep playhead advances farther than the pose during that part of the run, and matching their rates at higher speed does not recover the lost alignment.
- evidence: read
- severity: low
- fix: apps/site/demos/platformer/usePlatformerAudio.ts
- size: function
- cause: separately computed speed floors
- confidence: sure

## Passing the documented body center puts the rig eleven units too high
- where: apps/site/demos/platformer/boneRig.ts:33 (boneLocalPoses)
- scenario: A caller following the example's helper comment supplies the center of the demo's 22-unit body. The bind-pose feet then land at that center. The working caller in sceneWorld supplies the body's bottom, which puts the bind-pose feet at the collision box's base.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: documented anchor differs from implemented anchor
- confidence: sure

## A descending player can stomp a walker by entering its side
- where: apps/site/demos/platformer/entities.ts:88 (resolveContacts)
- scenario: Steer toward a walker late in a jump. With the player's feet already four units below the walker's top, a fixed step can bring the two boxes into horizontal overlap for the first time. The feet are still above the walker's center and vertical velocity is positive, so the side collision kills the walker and bounces the player. A stomp should require entering through the top.
- evidence: read
- severity: medium
- fix: apps/site/demos/platformer/world.ts
- size: function
- cause: overlap depth substitutes for the entry face
- confidence: sure

## The goal-center predicate succeeds before the player covers the goal center
- where: apps/site/demos/platformer/entities.ts:104 (atGoal)
- scenario: A standard 14-unit-wide player body centered 16 units horizontally from the goal and level with it overlaps the goal tile by three units. The helper returns true even though the goal center lies nine units beyond the player's nearest edge.
- evidence: read
- severity: low
- fix: same file
- size: line
- cause: tile overlap substitutes for point containment
- confidence: sure

## The descending flag extends below the pole base
- where: apps/site/demos/platformer/flagpole.ts:47 (flagY)
- scenario: At the end of a successful slide, the flag's top is clamped 12 units above the base. sceneWorld uses that coordinate as the top of a 14.88-unit-high flag, so the bottom extends 2.88 units below the ground-level pole base.
- evidence: read
- severity: low
- fix: apps/site/demos/platformer/sceneWorld.ts
- size: line
- cause: lower clamp omits the flag's drawn height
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

<!-- done: 5 findings, files read: 9 -->
