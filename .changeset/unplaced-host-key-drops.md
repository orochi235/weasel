---
"@weasel-js/prefs": minor
"@weasel-js/prefs-editor": patch
---

An unplaced pref whose key the schema editor would not take, such as `line-width`, lands under one it does (`lineWidth`) and leaves the unplaced list.
`landingKey` from `@weasel-js/prefs/edit` gives the key a node starts from under a parent.

<!-- entry: fix api -->
