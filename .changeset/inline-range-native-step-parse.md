---
'@weasel-js/ui': patch
---

`InlineRange` reads its `step` as the native range does, so a step such as `"0xA"` or `"10px"` fills the track to where the thumb sits.

<!-- entry: fix visual -->
