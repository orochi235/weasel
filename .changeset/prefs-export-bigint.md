---
'@weasel-js/prefs': patch
---

The schema editor's exported literal prints a bigint value as a bigint, such as `42n`, rather than as `{}`, and its change list reports a bigint default that changed.

<!-- entry: fix -->
