---
'@weasel-js/prefs-editor': patch
---

The editors drop a submission's changes from the draft and history even when the host sets `taken` before `onSubmit`'s promise settles.

<!-- entry: fix -->
