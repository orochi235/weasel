---
'@weasel-js/path-tools': patch
---

Constraint marks on a closed path sit on the side of their segment or anchor that the shape's fill covers, so a mark on a concave shape's notch lands on the shape rather than over the empty notch.

<!-- entry: fix visual -->
