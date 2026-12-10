# apps.site.demos.platformer_3 single-pass review

Reviewed the five files in this Skulkr area at Weasel main commit `024e8ad90a8ccacac043993f5f762b56c97d94fd`.

| Pass | Focus | New findings |
| --- | --- | ---: |
| 1 | Keyboard ownership, world transitions, audio lifecycle, and stage readouts | 1 |

## PLATFORMER3-01 · P3 · Mounted platformer captures keyboard defaults outside the game

The platformer reserves Space and movement keys at `apps/site/demos/platformer/useInput.ts:13` without supplying a focus scope. The key hook consequently attaches to the window for the full mount, including while the game is paused. The listener prevents the default on owned keys outside editable targets. This can suppress normal page scrolling with Space or the owned arrow keys when the reader is outside the game.

Static review only. Stopped after one pass.
