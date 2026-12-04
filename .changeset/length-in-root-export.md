---
'@weasel-js/quantity': minor
'@weasel-js/guides': patch
'@weasel-js/prefs': patch
---

`lengthInRoot(scopes)` is exported from `@weasel-js/quantity`: what one innermost base unit of length is worth in the outermost scope's base units, with no scope's offset. A grid spacing written inside a scope whose `scale` carries an offset no longer picks up that offset, and rulers and scoped pref units read lengths through it too.

<!-- entry: new api -->
