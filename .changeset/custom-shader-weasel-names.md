---
'@weasel-js/renderer': patch
---

A custom fragment shader that already defines `weasel_main`, `weasel_kitMain`, or `weasel_idOut` of its own compiles, and writes ids, where it used to fail to compile or draw no ids.

<!-- entry: fix -->
