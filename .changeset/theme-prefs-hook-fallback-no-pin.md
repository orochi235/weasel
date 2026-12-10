---
'@weasel-js/theme': patch
---

Pinning an override hook in theme preferences at the value it reads now, such as `--wzl-button-h` or `--wzl-input-surface`, leaves it unset, so small Buttons and fields in tinted panels keep resolving it per element.

<!-- entry: fix visual -->
