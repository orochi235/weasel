---
'@weasel-js/prefs': patch
---

Moving or copying a section into an `object` field keeps every member it holds, even where a member renamed to avoid a field already there would take a sibling's key.

<!-- entry: fix -->
