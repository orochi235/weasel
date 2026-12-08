---
"@weasel-js/ui": patch
---

A press on the curve of a `FunctionLayer` with `domain: '1d'` or `constrain: 'function'` adds no anchor on a segment lying wholly outside its `xClamp`, where it used to add one at the segment's end, outside the clamp.

<!-- entry: fix -->
