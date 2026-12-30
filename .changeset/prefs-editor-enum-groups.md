---
'@weasel-js/prefs': minor
'@weasel-js/prefs-editor': minor
---

The schema editor edits what an enum's options follow, its groups, and the layers that may hold a pref.

An option or a group renamed keeps those that follow it. `@weasel-js/prefs/edit` exports `withEnumMembers` and `enumParentsFor`, which do the same for another editor.

<!-- entry: rank=30 new api -->
