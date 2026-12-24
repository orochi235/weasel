---
"@weasel-js/renderer": patch
---

Omitted custom shader uniforms start at zero and omitted samplers are unset. Pass each value on every draw that uses it.

<!-- entry: rank=10 fix -->
