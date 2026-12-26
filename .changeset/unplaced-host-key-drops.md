---
"@weasel-js/prefs": minor
"@weasel-js/prefs-editor": patch
---

An unplaced pref with a key the schema editor refuses, such as `line-width`, lands as `lineWidth` and leaves the unplaced list.
`landingKey` from `@weasel-js/prefs/edit` gives the key a node starts from under a parent.

<!-- entry: fix api -->
