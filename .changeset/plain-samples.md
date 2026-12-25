---
"@weasel-js/paint": minor
---

`plainSamples(ramp, blend)` samples a color ramp closely enough for a target that only blends plainly between stops.

It adds stops until the target stays within about two 8-bit levels of the ramp. The way between two stops gets a limited number, so an `ease` that turns many times, or overshoots far in a polar space, can stray further.

An `ease` that turns back more than 256 times takes even stops alone.

```ts
const stops = plainSamples(ramp, hexBlend('rgb')).flatMap(({ t, before, after }) =>
  [before, after].map((color) => ({ offset: t, color: rgbaToHex(color) })));
```

`hexBlend(space)` is what SVG and CSS draw between two hex stops in `space`.

<!-- entry: new api -->
