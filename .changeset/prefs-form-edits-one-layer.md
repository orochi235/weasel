---
'@weasel-js/prefs': minor
'@weasel-js/ui': minor
---

`PrefsForm` edits one layer of a store, and shows what lies behind each value, what hides it, and what is locked.

`usePrefsState(store, { layer: 'user' })` binds it, alone or with a `scope`. A locked setting is drawn disabled, here and in a control `usePrefToggle` or `usePrefChoice` binds.

<!-- entry: rank=60 new api -->
