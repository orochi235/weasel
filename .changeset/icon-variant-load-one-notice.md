---
'@weasel-js/icons': major
---

A loaded icon variant is announced once, with its glyphs, their owner and the `loaded` state together.

A listener that drops the variant during that notice frees its namespace at once, so another owner's table can register in the same notice.

<!-- entry: fix -->
