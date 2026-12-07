---
'@weasel-js/labkit': patch
---

An instrument's `render` runs in a component of its own inside the trial, so a hook it calls directly, `useTrialConfigChange`, `useTrialHistory`, or `useTrialTitle`, sees the trial's providers.

<!-- entry: fix -->
