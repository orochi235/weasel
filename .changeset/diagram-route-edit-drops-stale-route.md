---
"@weasel-js/diagram": major
---

Editing or resetting an obstacle-avoiding connector's route drops the detour stored for its old waypoints, so the old line no longer lingers once the direct one is clear.

Breaking for callers of `routedData`: the data it returns no longer carries `route`. Code that read the stored detour from it reads it from the edge's data before the edit, or lets the router recompute it.

<!-- entry: breaking fix api -->
