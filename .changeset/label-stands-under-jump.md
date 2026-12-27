---
"@weasel-js/diagram": minor
---

Turning line jumps on no longer moves edge labels: a label stands on its edge's route, not on the jumps drawn over it.

A host that calls `placeLabels` with routes drawn with jumps can pass the route without them as `stands`, a new optional field of `PlaceRoute`.

<!-- entry: fix api visual -->
