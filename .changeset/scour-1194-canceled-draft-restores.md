---
'@weasel-js/labkit': patch
---

Escape in a lab panel's field puts the setting back as the edit found it, including one that was unset or auto in a trial.

A `ControlPanel` given both `auto` and `draftConfig` hears the restored value through `draftConfig`, followed by `AUTO` where the path was auto.

<!-- entry: fix -->
