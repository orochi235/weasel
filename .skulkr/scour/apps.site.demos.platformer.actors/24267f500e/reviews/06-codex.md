## Footfall timing and the run pose use different phases
- where: apps/site/demos/platformer/animState.ts:54 (advance, called by nextAnimState)
- scenario: Run, jump between footfalls, then land while holding the direction key. The pose starts a fresh run cycle, but usePlatformerAudio resumes FOOTSTEPS at the phase saved before jumping. At steady speed the sounds can remain offset from both authored contacts until another transition. The two paths also use different minimum rates (0.15 and 0.2) on slow grounded movement.
- evidence: read
- severity: medium
- fix: apps/site/demos/platformer/usePlatformerAudio.ts
- size: function
- cause: independent clocks with different resets and rate floors
- confidence: sure

## A caller following the bone rig contract draws the player too high
- where: apps/site/demos/platformer/boneRig.ts:35 (boneLocalPoses)
- scenario: Pass the player body center as documented. The rig places its bind-pose feet at that center, 11 world units above the collision box's feet. The demo already compensates by passing the foot position in sceneWorld.ts.
- evidence: read
- severity: low
- fix:
- size: line
- cause: documented center differs from the anchor used by the transform
- confidence: sure

## The finished flag slide places the bottom of the flag underground
- where: apps/site/demos/platformer/flagpole.ts:47 (flagY)
- scenario: Complete the slide on the shipped pole. The player's center stops 11 world units above the base, so flagY clamps the flag's top to 12 units above the base. The drawn flag is 14.88 units high, putting its bottom 2.88 units into the floor.
- evidence: read
- severity: low
- fix: apps/site/demos/platformer/sceneWorld.ts
- size: line
- cause: lower clamp uses the top ornament offset instead of the flag height
- confidence: sure

## Pole catch ignores the dimensions of the body it checks
- where: apps/site/demos/platformer/flagpole.ts:36 (grabsPole)
- scenario: A caller making a 24-unit-wide player for a variant of the demo can approach within 23 units of the pole. Their box and the 13.2-unit grab allowance reach the pole, but the function rejects the catch using the stock 14-unit width. The same mismatch applies to the vertical overlap for a taller or shorter body.
- evidence: read
- severity: low
- fix:
- size: line
- cause: default dimensions substituted for the body's dimensions
- confidence: sure

## A coin can be collected without touching its visible circle
- where: apps/site/demos/platformer/entities.ts:96 (resolveContacts)
- scenario: Jump past a coin so the closest corner of the player's box is five units right and five units below the coin's center. The pickup fires because both offsets are within six units, although the closest point is about 7.1 units away and the drawn coin has radius six.
- evidence: read
- severity: low
- fix:
- size: line
- cause: square pickup region for a circular coin
- confidence: sure

## The goal helper reports success before the body covers the goal center
- where: apps/site/demos/platformer/entities.ts:104 (atGoal)
- scenario: Call the helper while the stock 14-unit-wide player is 15 units to the left of the goal center at the same height. The player's right edge is eight units short of the center, but the helper returns true because the player's box overlaps the 24-unit goal tile.
- evidence: read
- severity: low
- fix:
- size: line
- cause: tile overlap used in place of point containment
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
