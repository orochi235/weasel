## The cross-fade skips its zero-weight starting pose
- where: apps/site/demos/platformer/animState.ts:66 (nextAnimState)
- scenario: The fixed step that first changes idle to run immediately assigns the incoming clip about 7% weight. The new pose contributes on the switch itself, where the documented weight is zero and the outgoing pose should still be intact.
- evidence: read
- severity: low
- fix:
- size: line
- cause: The switch step is counted toward the new fade.
- confidence: sure

## The jump and fall clips specify different poses at the same apex
- where: apps/site/demos/platformer/clips.ts:77 (FALL)
- scenario: A normal jump approaches zero vertical velocity with the hip at y = -2 and the right shin rotated 0.4 radians. At zero velocity the fall starts with hip y = 0 and shin rotation 0.03. The fade masks the instantaneous change by easing into a different pose, but the two ends of the velocity-seeked arc should agree at the apex.
- evidence: read
- severity: low
- fix:
- size: line
- cause: The shared apex was authored twice with different joint values.
- confidence: sure

## A descending side hit can kill the walker as a stomp
- where: apps/site/demos/platformer/entities.ts:88 (resolveContacts)
- scenario: While falling beside a walker, move horizontally into it after the player's feet already passed the walker's top. With the feet three units below the top and the horizontal boxes just beginning to overlap, the feet are still above the enemy center, so stepping the world kills the walker and bounces the player. A side entry should damage the player outside invulnerability.
- evidence: read
- severity: medium
- fix: apps/site/demos/platformer/world.ts
- size: function
- cause: Contact classification uses current overlap without the previous contact position.
- confidence: sure

## The goal center test accepts players who cover only the edge of the goal tile
- where: apps/site/demos/platformer/entities.ts:104 (atGoal)
- scenario: For the normal 14-unit-wide body at the goal's y coordinate and 15 units to its left, the player's right edge is still eight units short of the goal center. The 24-unit tile overlaps the body and the predicate returns true despite the center being outside the player's box.
- evidence: read
- severity: low
- fix:
- size: line
- cause: The predicate tests tile overlap where its contract specifies point containment.
- confidence: sure

## The flag extends below the base at the end of the slide
- where: apps/site/demos/platformer/flagpole.ts:47 (flagY)
- scenario: A player completing the slide supplies a center 11 units above the base. The flag's top is clamped to 12 units above the base, but sceneWorld draws the flag 14.88 units tall, putting its bottom 2.88 units into the ground. The hanging flag should finish entirely above the base.
- evidence: read
- severity: low
- fix: apps/site/demos/platformer/sceneWorld.ts
- size: line
- cause: The clamp uses the upper hanging offset for the lower clearance.
- confidence: sure

## Footfall events resume at a different phase from the restarted run pose
- where: apps/site/demos/platformer/footsteps.ts:11 (FOOTSTEPS)
- scenario: Run for part of a cycle, release movement, then run again. The audio hook resumes the looping event track at its old playhead while nextAnimState restarts the run clip from phase zero. Sound events can land between the pose's contact keys for the whole following run.
- evidence: read
- severity: medium
- fix: apps/site/demos/platformer/usePlatformerAudio.ts
- size: function
- cause: Footfall playback has an independent phase and only receives speed and pause updates.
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
