---
'@weasel-js/prefs': patch
---

A field keyed by a dotted path (`stroke.width`) moved or copied into a preferences group takes a one-step key (`stroke_width`), so the schema still loads.

<!-- entry: fix -->
