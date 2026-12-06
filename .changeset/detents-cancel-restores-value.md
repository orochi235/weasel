---
'@weasel-js/ui': patch
---

Canceling a `useDetents` drag hands `onInput` the value the edit began from, so a value between detents comes back as it was rather than as the detent nearest it.

<!-- entry: fix -->
