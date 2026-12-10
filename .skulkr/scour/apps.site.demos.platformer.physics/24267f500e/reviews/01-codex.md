# apps.site.demos.platformer_2 single-pass review

Reviewed all six files in this Skulkr area at Weasel main commit `024e8ad90a8ccacac043993f5f762b56c97d94fd`.

| Pass | Focus | New findings |
| --- | --- | ---: |
| 1 | Level parsing, collision and jump state, scene synchronization, rig playback, and sound scheduling | 1 |

## PLATFORMER2-01 · P3 · A grounded damage bounce can still count as ground for a jump

An upward impulse changes velocity but preserves the body's ground flag at `apps/site/demos/platformer/physics.ts:78`. The spike damage path applies such an impulse after the collision step in `apps/site/demos/platformer/world.ts:124`. When the hit occurs on a grounded step, the next step refills the ground-jump grace period from the old flag before applying movement. A jump pressed or still buffered during that window can overwrite the damage bounce with a normal jump.

Static review only. Stopped after the requested single pass.
