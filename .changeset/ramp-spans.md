---
'@weasel-js/paint': minor
---

`rampSpans(ramp)` cuts a color ramp where it may jump, into spans a target can draw one at a time.

Each span has `from` and `to`, an `at(f)` that reads the color along it, and `even`, which is true where a plain
premultiplied blend of its two ends is all of it.

<!-- entry: api -->
