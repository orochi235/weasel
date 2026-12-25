---
"@weasel-js/ui": patch
---

A `notched` badge's corner arcs take an rx/ry of exactly `eccentricity`, and `erosion` changes them over its whole 0 to 1 range.

Eccentric notches change shape: an `eccentricity` of 2 used to draw arcs four times as wide as tall, and erosion past a point drew nothing new. At `eccentricity` 1 the badge draws as before.

<!-- entry: fix visual -->
