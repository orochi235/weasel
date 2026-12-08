---
'@weasel-js/prefs': patch
---

The schema editor's export writes a leaf whose registered type id is a reserved word, such as `default`, in full rather than as a spread of a variable no source could declare.

<!-- entry: fix -->
