## Spikes damage the player in visibly empty space
- where: apps/site/demos/platformer/physics.ts:202 (spikeOverlap)
- scenario: Drop toward a spike from above. When the player's bottom enters the first world unit of the tile, the overlap takes a life and bounces the player even though the rendered triangle starts 3.6 units below the tile top. The tile's empty corners are lethal as well.
- evidence: read
- severity: medium
- fix: apps/site/demos/platformer/sceneWorld.ts
- size: function
- cause: damage uses the full tile instead of the rendered spike geometry
- confidence: sure

## Sound playback accepts options it silently drops
- where: apps/site/demos/platformer/sfx.ts:49 (playSound)
- scenario: Pass a valid PlayOptions rate to the coin sound. Both note voices play at their original rate. Likewise, the signature accepts loop for every sound while every voice remains a one-shot. The option type should reject unsupported controls or the helper should apply them consistently.
- evidence: read
- severity: low
- fix:
- size: design
- cause: the sample playback option type is broader than the synth voice controls
- confidence: sure

## Files read

apps/site/demos/platformer/level.ts
apps/site/demos/platformer/physics.ts
apps/site/demos/platformer/playerPose.ts
apps/site/demos/platformer/sceneWorld.ts
apps/site/demos/platformer/sfx.ts
apps/site/demos/platformer/skeleton.ts

<!-- done: 2 findings, files read: 6 -->
