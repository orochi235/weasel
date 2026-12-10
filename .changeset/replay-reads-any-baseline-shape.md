---
'@weasel-js/replay': patch
---

`deserializeRecording` reads a baseline whose scene or view is not an object, such as a view saved as a plain zoom number, rather than refusing the file it saved.

<!-- entry: fix -->
