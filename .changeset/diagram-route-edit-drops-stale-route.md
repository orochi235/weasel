---
"@weasel-js/diagram": patch
---

Editing or resetting an obstacle-avoiding connector's route drops the detour stored for its old waypoints, so the old line no longer lingers once the direct one is clear. `routedData` leaves `route` out.

<!-- entry: fix -->
