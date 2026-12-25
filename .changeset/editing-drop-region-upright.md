---
'@weasel-js/editing': major
'@weasel-js/core': major
---

A turned layout container's `dropRegion` is handed its upright bounds and tested along the container's own axes, as its other drag hooks are.

A region that cuts a header or half off `container.bounds` now covers that part of the drawn container rather than of its world bounding box. An upright container is unchanged.

Breaking for a turned container's own `dropRegion`: the bounds it is handed are now the container's upright bounds in its own frame, not its world bounding box, so a region computed from the old box lands in the wrong place.

<!-- entry: breaking fix behavior -->
