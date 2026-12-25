# @weasel-js/scale

Scales map values onto a range and back: `linearScale`, `logScale`, `powScale`, `warpScale`, `timeScale`,
`bandScale`, `ordinalScale`, `polarScale`, and `rampScale`. Each continuous scale also picks the ticks an axis marks, and
`formatTick` writes them. No React, no DOM and no scene, so a slider that places values along its track, a
chart, or a server laying out an axis takes them alike.

```ts
import { linearScale } from '@weasel-js/scale';

const x = linearScale({ domain: [0, 100], range: [0, 400] });
x.position(25); // 100
```

`rampScale` reads a ramp of anything at a value's place in its domain, through any continuous scale, and `position`
says where along the ramp a legend puts each tick:

```ts
import { colorSampler } from '@weasel-js/paint';
import { logScale, rampScale } from '@weasel-js/scale';

const ramp = { stops: ['#1d2671', '#ffd56b'], interpolate: 'oklch' } as const;
const heat = rampScale({ domain: [1, 1000], scale: logScale, sample: colorSampler(ramp) });
heat.map(31.6); // straight RGBA, 0..1, halfway along the ramp
heat.ticks().map(heat.position); // 0..1, one for each tick
heat.ticks(10).map(heat.tickFormat(10)); // their labels, at the precision ten ticks need
```
