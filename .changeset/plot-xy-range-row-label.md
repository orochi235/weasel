---
"@weasel-js/plot": patch
---

`insertXyRow` throws when given a row label on a chart along a range axis, which has nowhere to keep it; with no label it inserts the row as before.

<!-- entry: fix behavior -->
