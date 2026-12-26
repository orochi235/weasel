---
"@weasel-js/renderer": major
---

`GpuProgram.set` throws a `TypeError` for a write whose type or element count the uniform's declaration refuses, the same on WebGL and WebGPU.

A write must name the uniform's declared element type (`mat3` and `mat3x3` alike; a `bool` uniform also takes `int`, `uint` or `float`), and a uniform that is not an array takes one element. Before, WebGL dropped such a write and WebGPU wrote part of it or reinterpreted it. Where a stub context reports no uniforms, nothing is checked.

```ts
program.set('u_alpha', 'float', [0.25, 0.75]); // u_alpha is one float: now throws
program.set('u_alpha', 'float', [0.25]);       // write the one element instead
```

<!-- entry: breaking fix -->
