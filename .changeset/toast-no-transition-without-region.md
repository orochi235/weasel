---
'@weasel-js/ui': patch
---

Adding a toast to a queue no `ToastRegion` shows starts no view transition, so it no longer cuts short a page's own transition.

<!-- entry: fix -->
