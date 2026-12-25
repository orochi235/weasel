---
'@weasel-js/editing': patch
'@weasel-js/core': patch
---

A turned layout container's `dropRegion` is handed its upright bounds and tested along the container's own axes, as its other drag hooks are.

A region that cuts a header or half off `container.bounds` now covers that part of the drawn container rather than of its world bounding box. An upright container is unchanged.

<!-- entry: fix behavior -->
