---
'@weasel-js/renderer': patch
---

On WebGPU, mipmaps of an odd-sized texture average every texel above them, so thin edge features no longer vanish.

<!-- entry: fix visual -->
