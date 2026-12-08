---
'@weasel-js/prefs': patch
---

The schema editor's export and saved draft treat an attribute that refers back to itself, such as a `meta` record with a parent link, as code kept from the source, rather than overflowing the stack.

<!-- entry: fix -->
