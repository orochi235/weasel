## Spikes damage the player before the body reaches the visible hazard
- where: apps/site/demos/platformer/physics.ts:204 (spikeOverlap)
- scenario: Jump across the first spike pair in WORLD with the body's feet 1–3 world units below the top of a spike cell. Merely entering the cell horizontally costs a life and launches the hurt bounce, although the spike drawing starts 3.6 units below the cell top and the body is still entirely above it.
- evidence: read
- severity: medium
- fix: apps/site/demos/platformer/sceneWorld.ts
- size: function
- cause: full-cell collision for inset spike geometry
- confidence: sure

## Synchronizing a scene moves a custom flag away from its pole
- where: apps/site/demos/platformer/sceneWorld.ts:192 (syncScene)
- scenario: Build a scene using flagpoleNodes(flagpoleAt(customLevel.goal)), following the same construction as SceneScrollerDemo with a different goal column. On the first syncScene call, even with no slide, the flag moves to WORLD's pole while the post and ball stay at the custom goal.
- evidence: read
- severity: low
- fix: apps/site/demos/SceneScrollerDemo.tsx
- size: design
- cause: parameterized construction paired with global-coordinate updates
- confidence: sure

## One-shot playback options accept settings the synth voices discard
- where: apps/site/demos/platformer/sfx.ts:49 (playSound)
- scenario: Add rate: 2 to the same typed options object used by the step and coin playback calls. The noise footstep receives the setting, the coin's notes silently drop it, and a mixed land sound forwards it only to its noise voice. The same signature accepts loop: true even though every sound discards it. The helper's documented shared options should exclude settings it cannot apply across its voices.
- evidence: read
- severity: low
- size: design
- cause: buffer playback options exposed as shared synth options
- confidence: sure

## Files read

apps/site/demos/platformer/level.ts
apps/site/demos/platformer/physics.ts
apps/site/demos/platformer/playerPose.ts
apps/site/demos/platformer/sceneWorld.ts
apps/site/demos/platformer/sfx.ts
apps/site/demos/platformer/skeleton.ts

<!-- done: 3 findings, files read: 6 -->
