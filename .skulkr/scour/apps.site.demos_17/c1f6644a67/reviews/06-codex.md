# apps.site.demos.part6_1 single-pass review

Reviewed the eleven files in the Skulkr area manifest at Weasel main commit `024e8ad90a8ccacac043993f5f762b56c97d94fd`.

| Pass | Focus | New findings |
| --- | --- | ---: |
| 1 | Demo controls, path tool wiring, keyboard input, and animation state | 1 |

## DEMO61-01 · P3 · Clicking during a color animation stacks a second animation

The demo says a mid-run click turns back from the colors currently on screen. At `apps/site/demos/VertexColorAnimationDemo.tsx:67`, it instead uses the previous target colors as the starting point. The handlers at lines 77 and 82 start a second animation, and the animation helpers combine it with the first on the same stroke. A quick second click can therefore leave the stroke moving toward the old target while the new animation is already running.

Evidence is from static inspection of the demo and animation helpers. Stopped after the requested single pass.
