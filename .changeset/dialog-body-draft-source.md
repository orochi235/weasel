---
'@weasel-js/labkit': patch
---

An `inDialog` body's `reset`, `source`, `unset` and `update` all work on the dialog's draft, so Cancel drops everything the body did and `update` gets the sibling values.

<!-- entry: fix -->
