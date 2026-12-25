---
'@weasel-js/labkit': patch
---

An `f.action` exported by `prefsFromConfig` runs on a prefs surface, told its config and writer through that surface, and a prefs action read back by `f.prefs` runs in a lab.

This follows a breaking change to `PrefActionContext`, which now carries `read` and `write`; `ConfigActionContext` no longer extends it whole.

<!-- entry: fix -->
