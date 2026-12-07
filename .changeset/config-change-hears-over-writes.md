---
'@weasel-js/labkit': patch
---

`useTrialConfigChange` handlers run for a write to a setting shared through the lab's `over`, handed the config with that setting's value at its path, so instrument data derived from it follows.

<!-- entry: fix -->
