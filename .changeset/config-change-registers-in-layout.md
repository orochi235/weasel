---
'@weasel-js/labkit': patch
---

A `useTrialConfigChange` handler is in place during layout effects, so a setting a body writes in its first layout effect runs it.

<!-- entry: fix -->
