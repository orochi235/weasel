---
'@weasel-js/prefs': patch
---

The schema editor exports a bigint value as a bigint, such as `42n`, rather than as `{}`. Its change list reports a bigint default that changed.

<!-- entry: fix -->
