---
'@weasel-js/labkit': patch
---

`SingletonExperimentProvider` shows its `fallback` until storage can be read, so a stored value is never replaced by an initial one

<!-- entry: fix -->
