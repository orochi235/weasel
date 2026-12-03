---
'@weasel-js/animator': patch
---

An event with `book` inside a nested timeline with a `rate`, `loop` or `remap` is booked ahead, for each pass, where that pass crosses it, rather than a frame late as it is crossed.

<!-- entry: rank=0 fix -->
