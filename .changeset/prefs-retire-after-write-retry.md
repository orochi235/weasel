---
'@weasel-js/prefs': patch
---

An unmounted preference store releases its storage listener once its queued writes succeed, including after a retry.

<!-- entry: fix -->
