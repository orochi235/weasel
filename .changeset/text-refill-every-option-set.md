---
'@weasel-js/text': patch
---

A runs array refilled in place after `evictRunsForRefill` lays out its new content under every option set it was laid out under before, not only the last.

<!-- entry: fix -->
