---
'@weasel-js/prefs': patch
---

A stored scoped value split by a selector the schema no longer has reads as nothing stored, so a pref that starts on Auto is on Auto again and `isSet` is false.

A stored value for an option that no longer exists is dropped at the next write, and no longer keeps the pref from being cleared.

<!-- entry: fix -->
