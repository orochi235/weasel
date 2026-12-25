---
'@weasel-js/renderer': patch
---

A WGSL program's `setTexture('u_layers[1]', …)` binds element 1 of a sampler array, as on WebGL

An element past the sampler's end throws, and a name that is a numeric uniform array rather than a sampler is ignored on both backends.

<!-- entry: fix -->
