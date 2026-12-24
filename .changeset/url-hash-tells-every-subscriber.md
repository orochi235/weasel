---
'@weasel-js/storage': patch
---

Every `urlHashAdapter` subscriber hears a change to the fragment, though an earlier one writes the same key or throws.

<!-- entry: fix -->
