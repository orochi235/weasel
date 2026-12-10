---
'@weasel-js/labkit': patch
---

Writing `AUTO` at a config group with no auto leaf under it leaves the trial's auto set unchanged, not holding the group's path.

<!-- entry: fix -->
