---
"@weasel-js/diagram": patch
---

A live audio edit the graph refuses releases every node it built, even past a dispose hook that throws, and still applies its writes.

<!-- entry: fix -->
