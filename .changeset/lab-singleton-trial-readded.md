---
'@weasel-js/labkit': patch
---

`SingletonExperimentProvider` adds its trial again, with a warning, when the trial is removed through its store or by another tab, rather than leaving its children to fail with no trial.

<!-- entry: fix -->
