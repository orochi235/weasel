---
'@weasel-js/prefs': patch
---

Editing or pinning a scoped pref keeps the options it leaves alone after a reload, whether they hold an infinity or nothing.

An option of a pref that was cleared whole, or whose Auto gives no value, stays empty when another option is written, where it used to take the default.

<!-- entry: fix -->
