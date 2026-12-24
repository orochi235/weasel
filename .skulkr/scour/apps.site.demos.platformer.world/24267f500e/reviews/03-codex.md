## Letter controls follow QWERTY key positions on other keyboard layouts
- where: apps/site/demos/platformer/useInput.ts:5 (usePlatformerInput)
- scenario: On French AZERTY, the demo instructs the player to use WASD. Pressing the key labeled A produces KeyQ and fails to move left, while pressing the key labeled W produces KeyZ and fails to jump. The advertised letters should work on the active layout.
- evidence: read
- severity: low
- fix:
- size: function
- cause: layout-dependent shortcuts matched by physical key code
- confidence: sure

## A canceled footstep can permanently inflate the jitter readout
- where: apps/site/demos/platformer/usePlatformerAudio.ts:145 (usePlatformerAudio)
- scenario: A running footstep is booked ahead of time after a late frame, making the booked interval uneven. The player jumps before the step sounds, so the timeline retracts it. The stop callback rolls back the count and prior timestamp but leaves the maximum jitter from the unheard step in the readout for the rest of the run.
- evidence: read
- severity: low
- fix:
- size: function
- cause: incomplete rollback of booking statistics
- confidence: sure

## The ending fade loses the part of the landing frame after touchdown
- where: apps/site/demos/platformer/world.ts:242 (stepEnding)
- scenario: The demo can deliver a 100 ms frame when the player is 1.8 world units from the bottom of the pole. At 90 units per second the slide ends after 20 ms, but ended stays at zero and the remaining 80 ms never contributes to the fade. The ending clock should start at touchdown as documented.
- evidence: read
- severity: low
- fix:
- size: function
- cause: slide clamps position without carrying unused frame time into the fade
- confidence: sure

## Files read
apps/site/demos/platformer/skin.ts
apps/site/demos/platformer/useInput.ts
apps/site/demos/platformer/usePlatformerAudio.ts
apps/site/demos/platformer/world.ts
apps/site/demos/platformer/worldLevel.ts
<!-- done: 3 findings, files read: 5 -->
