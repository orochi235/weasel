---
'@weasel-js/ui': patch
---

`useAsyncOptions` aborts a request as soon as a later keystroke supersedes it, so a response arriving during the next debounce no longer shows its options for the newer query.

<!-- entry: fix -->
