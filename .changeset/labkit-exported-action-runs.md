---
'@weasel-js/labkit': patch
---

An `f.action` exported by `prefsFromConfig` runs on a prefs surface, and one read back by `f.prefs` runs in a lab

The exported action is told its config and writer through the surface it runs on.

This follows a breaking change to `PrefActionContext`, which now carries `read` and `write`; `ConfigActionContext` no longer extends it whole.

<!-- entry: fix -->
