---
'@weasel-js/theme': patch
---

Pinning an override hook in theme preferences at the value it reads now leaves it unset for kit CSS to resolve per element.

So `--wzl-button-h` keeps small Buttons small, and `--wzl-input-surface` keeps a tinted panel's fields tinted.

<!-- entry: fix visual -->
