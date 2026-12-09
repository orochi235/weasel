---
'@weasel-js/geom': patch
---

`worldEditToStorage` under a pose whose `transform` flattens an axis returns a pose with no `transform` and no rotation, so `pathInWorld` draws the stored path where it was edited.

<!-- entry: fix -->
