---
'@weasel-js/editor': patch
---

`EditorShell` closes the preferences store its `prefs` options open once it unmounts, under StrictMode too, and drops the store and `editor.preferences` when `prefs` is taken away; shells naming the same storage, prefix, and schema share one store.

<!-- entry: fix -->
