---
'@weasel-js/renderer': major
---

A WGSL program declaring a binding of its own in group 2 is refused, since group 2 holds the kit's viewport fold

Only the kit's `@group(2) @binding(0) var<uniform> weasel_ndc: vec4f` may sit there; any other declaration in group 2 now throws when the program is created, where it used to read the fold in place of the value a draw set. Move such a uniform to group 1:

```wgsl
// before
@group(2) @binding(0) var<uniform> u_tint: vec4f;
// after
@group(1) @binding(0) var<uniform> u_tint: vec4f;
```

<!-- entry: breaking fix -->
