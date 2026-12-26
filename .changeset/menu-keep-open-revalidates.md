---
"@weasel-js/menu": patch
---

A pressed keep-open item does not run when a subscriber hearing its highlight closes the menu or disables or removes the row

When the subscriber redraws the row instead, the redrawn entry's `run` is the one called.

<!-- entry: fix -->
