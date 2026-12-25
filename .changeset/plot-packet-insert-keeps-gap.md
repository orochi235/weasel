---
"@weasel-js/plot": patch
---

Inserting a packet field moves the fields after it along by its width, keeping any gap after the insertion point, so removing it again gives back the packet you had.

<!-- entry: fix behavior -->
