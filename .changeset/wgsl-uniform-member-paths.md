---
'@weasel-js/renderer': minor
---

A WebGPU custom shader takes a struct member's uniform by its path, as `lights[1].pos` or `params.scale`, as WebGL does.

An array of multi-member structs is written member by member, each value in its member's own type:

```ts
uniforms: { 'lights[0].pos': [10, 20], 'lights[0].radius': 4, 'lights[1].pos': [30, 40] }
```

Its bare name still cannot be written as a whole, and the development warning now names this form.

<!-- entry: fix api -->
