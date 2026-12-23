---
'@weasel-js/ui': patch
---

A `Timeline` drops its selected key or segment once an outside edit puts another key in its place, such as swapping two lanes.

A track or key still in the new list counts as the same one only where it was. A copied track counts as the same while its kind, label, target, and key times match, so changing a value alone keeps the selection.

<!-- entry: fix -->
