---
'@weasel-js/guides': minor
---

A guide dragged over a ruler to remove it no longer flashes back at its old position until release.

`RulersState` carries `moving`, the id of the placed guide a drag is moving, and `settled` leaves that guide out while the drag runs.

<!-- entry: fix api visual -->
