---
'@weasel-js/ui': patch
---

A badge's `effects` entry now type-checks its `params` against the effect its `type` names, so `{ type: 'sheen', params: { lightFrom: 90 } }` is a type error rather than a `RangeError` at render.

<!-- entry: fix -->
