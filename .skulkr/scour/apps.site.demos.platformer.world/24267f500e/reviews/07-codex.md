## Keyboard gameplay intercepts browser shortcuts on the focused stage
- where: apps/site/demos/platformer/useInput.ts:13 (usePlatformerInput)
- scenario: Focus the stage, then press Ctrl+D on Windows or Command+D on macOS to bookmark the page. The unconditional KeyD ownership cancels the browser action and exposes the shortcut as rightward movement. Gameplay should consume unmodified movement keys and leave browser shortcuts available.
- evidence: read
- severity: medium
- fix: packages/core/src/input/keyState.ts, packages/core/src/input/useKeyState.ts
- size: function
- cause: key ownership ignores modifiers
- confidence: sure

## Keyboard resizing also sends movement to the game
- where: apps/site/demos/platformer/useInput.ts:13 (usePlatformerInput)
- scenario: Start the simulation, Tab to a stage resize handle and hold ArrowRight. The handle resizes the stage, and the native stage listener records the same key for moving the player. The resize control should own the arrow while focused.
- evidence: read
- severity: medium
- fix: apps/site/demos/SceneScrollerDemo.tsx
- size: function
- cause: gameplay listens on the resize controls' ancestor
- confidence: sure

## The ending title clips when the stage is narrowed
- where: apps/site/demos/platformer/skin.ts:134 (drawEnding)
- scenario: Narrow the resizable stage to its supported 120 px minimum and finish or lose the run. The centered title keeps its 46 or 60 px font and fixed tracking, so its outer characters are clipped by the canvas. The ending text should fit the current stage width.
- evidence: read
- severity: medium
- size: function
- cause: fixed text sizing in a resizable viewport
- confidence: sure

## Retracting a footstep leaves its jitter sample in the readout
- where: apps/site/demos/platformer/usePlatformerAudio.ts:157 (usePlatformerAudio)
- scenario: A pending footstep produces a new maximum interval error, then the player pauses or changes pace before the booking plays. The cancellation restores the preceding timestamp and count but keeps the increased lifetime maximum, so the readout can permanently describe a footstep that was never heard.
- evidence: read
- severity: low
- size: function
- cause: incomplete rollback of booking statistics
- confidence: sure

## The audio context listener remains attached after restart
- where: apps/site/demos/platformer/usePlatformerAudio.ts:90 (usePlatformerAudio)
- scenario: Enable audio, then restart the demo. Cleanup disposes the engine, but the hook's anonymous statechange listener remains registered on the old context. The identity guard suppresses state updates while the listener and its closure remain attached for as long as that context survives.
- evidence: read
- severity: low
- size: function
- cause: missing listener removal
- confidence: sure

## A running frame can report a simulation step without taking one
- where: apps/site/demos/platformer/world.ts:293 (frameWorld)
- scenario: On a 144 Hz display, the first running frame can supply about 6.9 ms to a fresh accumulator, below the 8.3 ms fixed step. No input is polled and no simulation runs, yet frameWorld returns true under its documented contract of reporting whether simulation stepped.
- evidence: read
- severity: low
- size: design
- cause: simulation enabled and simulation advanced share a return flag
- confidence: sure

## The ending fade loses the part of the landing frame after touchdown
- where: apps/site/demos/platformer/world.ts:250 (stepEnding)
- scenario: At 90 units per second, a player 4.5 units above the pole's floor lands halfway through a 100 ms frame, which the demo can supply. The frame leaves ended at zero and the fade clock starts on the following frame. The same elapsed time split into two 50 ms frames advances the fade by 50 ms.
- evidence: read
- severity: low
- size: function
- cause: landing frame is charged entirely to the slide
- confidence: sure

## Files read

apps/site/demos/platformer/skin.ts
apps/site/demos/platformer/useInput.ts
apps/site/demos/platformer/usePlatformerAudio.ts
apps/site/demos/platformer/world.ts
apps/site/demos/platformer/worldLevel.ts

<!-- done: 7 findings, files read: 5 -->
