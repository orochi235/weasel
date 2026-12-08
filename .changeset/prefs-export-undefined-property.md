---
'@weasel-js/prefs': patch
---

The schema editor's export keeps a property set to `undefined` inside an attribute's value, such as `{ color: undefined }`, and its change list counts that object as different from `{}`.

<!-- entry: fix -->
