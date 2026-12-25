---
'@weasel-js/storage': major
---

The IndexedDB adapter commits each write as soon as it is made, so a write sent as the page goes away is not aborted with the page.

<!-- entry: fix -->
