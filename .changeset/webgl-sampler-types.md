---
"@weasel-js/renderer": major
---

A GLSL program that samples through anything but `sampler2D` fails with a `ShaderCompileError` naming the uniform.

Textures here are normalized 2D color, so WebGL refused or mis-sampled every draw through an integer, shadow, 3D, cube, or
array sampler. Read the texture as normalized color and scale it instead:

```glsl
uniform sampler2D u_data;                        // was: uniform highp usampler2D u_data;
uint n = uint(texture(u_data, uv).r * 255.0 + 0.5);
```

A sampler that is declared and never used does not count.

<!-- entry: fix breaking -->
