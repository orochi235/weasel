---
'@weasel-js/ui': patch
---

Editing one field of an object a node stores as a scalar (lifted by `fromScalar`) leaves the other fields as lifted, rather than holding them to their current bounds.

<!-- entry: fix -->
