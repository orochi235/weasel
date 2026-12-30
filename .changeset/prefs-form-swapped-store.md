---
'@weasel-js/prefs': minor
'@weasel-js/ui': minor
---

Text still waiting in a `PrefsForm` field is written where it was typed when the form is given another store.

It was dropped, or written to the new store. `store.setLayer` settles it first too, through the new `store.beforeSetLayer(heard)`. A form not spread from `usePrefsState` passes its store as `writesTo` for this.

<!-- entry: fix data -->
