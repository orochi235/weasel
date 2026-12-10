---
'@weasel-js/labkit': patch
---

Writing `AUTO` at a config group with no auto leaf under it leaves the trial's auto set unchanged, rather than adding the group's own path to it.

<!-- entry: fix -->
