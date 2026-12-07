---
'@weasel-js/labkit': patch
---

A history handed over with `useTrialHistory` is in place during layout effects, so a setting a body writes in its first layout effect is recorded onto it and its Undo reaches that step.

<!-- entry: fix -->
