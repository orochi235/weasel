---
'@weasel-js/clock': patch
---

`seekInPass` to the end of a pass lands on the pass's own line, as the end of that pass, for durations that do not add up exactly in floating point.

<!-- entry: fix -->
