## Run footsteps lose phase with the visible stride

- where: apps/site/demos/platformer/footsteps.ts:11 (FOOTSTEPS)
- scenario: Run, jump, and land moving. The visual run phase restarts on landing, while the footstep timeline resumes the phase it held at takeoff. The next booked step can land between the visible contacts. Slow movement also advances the two clocks at different rates because their minimum scales are 0.15 and 0.2.
- evidence: read
- severity: medium
- fix: apps/site/demos/platformer/usePlatformerAudio.ts, apps/site/demos/platformer/animState.ts
- size: design
- cause: independent run playheads and rate floors
- confidence: sure

## The rig's documented center anchor draws the player above the floor

- where: apps/site/demos/platformer/boneRig.ts:33 (boneLocalPoses)
- scenario: Pass a standing player's body center as documented. The bind-pose shins end at that center, 11 world units above the collision floor. The demo itself has to pass the body's feet to anchor the rig correctly.
- evidence: read
- severity: low
- size: line
- cause: documented center differs from the implemented foot anchor
- confidence: sure

## Run passing keys hold the contact angles

- where: apps/site/demos/platformer/clips.ts:52 (RUN)
- scenario: At full run speed, the 0–125 ms and 250–375 ms intervals keep every limb angle fixed at the preceding footfall while the player moves horizontally. The entire contact pose slides and rises before the legs start exchanging positions. The documented passing poses should carry the limbs between the contact poses.
- evidence: read
- severity: low
- size: line
- cause: passing keys reuse contact joint angles
- confidence: sure

## A low flagpole catch freezes the impact pose

- where: apps/site/demos/platformer/clips.ts:93 (POLE)
- scenario: Walk into the pole at ground level. The slide begins at its destination and completes on the first ending update. The ending loop then stops advancing the clip, so the rig holds an early cross-fade into the impact pose throughout the ending instead of settling into the authored grip.
- evidence: read
- severity: medium
- fix: apps/site/demos/platformer/world.ts
- size: function
- cause: landing stops the animation playhead
- confidence: sure

## The goal-center test succeeds while the player is beside the center

- where: apps/site/demos/platformer/entities.ts:104 (atGoal)
- scenario: Use the documented goal-center predicate with a standard 14-unit-wide player centered 12 units to the side of the goal at the same height. The closest side of the player is 5 units from the goal center, but the predicate returns true because the player overlaps the larger goal tile.
- evidence: read
- severity: low
- size: line
- cause: tile overlap used for point containment
- confidence: sure

## The lowered flag extends below the pole base

- where: apps/site/demos/platformer/flagpole.ts:47 (flagY)
- scenario: Finish a flagpole slide. The player's final center is 11 units above the base, so the flag's top clamps to 12 units above it. The flag is 14.88 units high, placing its bottom 2.88 units below the base and into the platform.
- evidence: read
- severity: low
- fix: apps/site/demos/platformer/sceneWorld.ts
- size: line
- cause: flag top clamped without accounting for its height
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
