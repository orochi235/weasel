---
'@weasel-js/ui': patch
---

An `indeterminate` `Switch` sets its input's native mixed state too, so `:indeterminate` matches it and assistive technology reading the native state hears it as mixed.

<!-- entry: fix -->
