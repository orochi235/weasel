---
"@weasel-js/editing": patch
---

The `insert` dep answers null when its adapter reports that the scene refused the batch, or applied it without the node landing, so the insert action takes its nothing-inserted path. An adapter that records ops elsewhere and answers nothing is taken at its word.

<!-- entry: fix -->
