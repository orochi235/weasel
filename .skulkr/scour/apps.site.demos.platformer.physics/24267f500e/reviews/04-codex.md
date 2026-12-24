## A buffered jump can expire after a landing inside its buffer window
- where: apps/site/demos/platformer/physics.ts:165 (stepBody)
- scenario: Press jump in the air and touch down on the step 14 fixed intervals after the press. The landing leaves about 3.3 ms in the 120 ms buffer, but the next step subtracts 8.3 ms before checking grounded eligibility, so the jump is discarded despite the landing occurring inside the window.
- evidence: read
- severity: low
- fix:
- size: function
- cause: buffer expiry runs before consuming the preceding landing
- confidence: sure

## Spike damage reaches above and beside the drawn triangle
- where: apps/site/demos/platformer/physics.ts:201 (spikeOverlap)
- scenario: Descend over the first pair of spikes in WORLD. The frame where the feet first enter row 14 can cost a life while the feet are still in the first 3.6 units of the row, above every part of the triangle drawn by tileNodes. The full-tile test also accepts overlaps in the empty space beside the tip.
- evidence: read
- severity: medium
- fix: apps/site/demos/platformer/sceneWorld.ts
- size: function
- cause: collision uses the full tile while rendering uses an inset triangle
- confidence: sure

## The goal flag floats apart from its pole
- where: apps/site/demos/platformer/sceneWorld.ts:109 (flagpoleNodes)
- scenario: Open Scene Scroller or catch the goal pole. The flag's pose box ends at the pole center, but the polygon painter inscribes the triangle in a circle whose radius comes from the shorter box height. The flag's rightmost point is 3.36 world units left of the pole center, leaving a 1.86-unit gap from the post's left edge. syncScene preserves the gap down the entire slide.
- evidence: read
- severity: low
- fix:
- size: function
- cause: flag placement assumes the polygon fills the pose box
- confidence: sure

## Sound playback accepts options that some voices silently discard
- where: apps/site/demos/platformer/sfx.ts:49 (playSound)
- scenario: Pass { rate: 2 } to playSound for the landing effect. The noise layer changes rate and the pitched layer discards the option, although the function documents that options apply to every voice. Passing { loop: true } also typechecks for every effect and silently plays it once. Restrict the helper's options to controls that all its one-shot voices can honor.
- evidence: read
- severity: low
- fix:
- size: design
- cause: buffer playback options reused for mixed synth voices
- confidence: sure

## Files read

apps/site/demos/platformer/level.ts
apps/site/demos/platformer/physics.ts
apps/site/demos/platformer/playerPose.ts
apps/site/demos/platformer/sceneWorld.ts
apps/site/demos/platformer/sfx.ts
apps/site/demos/platformer/skeleton.ts

<!-- done: 4 findings, files read: 6 -->
