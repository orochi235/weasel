---
'@weasel-js/gestures': patch
---

A `*` key in a key route is the wildcard whatever modifiers follow it, so `keyDown(*?shift)` is refused as `keyDown(*)` is; the asterisk key is written `Asterisk`.

<!-- entry: fix -->
