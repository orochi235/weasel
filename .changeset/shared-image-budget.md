---
'@weasel-js/renderer': patch
---

The image cache's budget drops a bitmap two sources share only when neither is in use, and then from both.

<!-- entry: fix -->
