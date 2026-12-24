---
"@weasel-js/editing": patch
---

Swapping two nodes under different parents keeps geometry held in their data in step with their new parent's frame, so a shape stored in parent coordinates draws where it lands.

<!-- entry: rank=0 fix visual -->
