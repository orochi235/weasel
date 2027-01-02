---
'@weasel-js/renderer': major
'@weasel-js/core': major
---

A registered paint kind reads a gradient ramp through `rampColor` instead of sampling it.

`PaintBindContext.ramp` hands back `{ texture, row }`, where it was `{ texture, v }`, and the row is no longer a strip of
color. Put `RAMP_COLOR_GLSL` or `RAMP_COLOR_WGSL` in the program and call the function it defines:

```glsl
// before
vec4 color = texture(u_ramp, vec2(t, u_rampV));
// after, with RAMP_COLOR_GLSL above main()
vec4 color = rampColor(u_ramp, u_rampRow, t);
```

`buildGradientRamp` is gone. For a strip of colors of your own, call paint's `colorSampler(ramp)` at each place.

<!-- entry: breaking api -->
