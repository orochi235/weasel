---
'@weasel-js/text-dom': patch
---

`replaceRunRange` reads a range whose end comes before its start as empty, inserting at its start without duplicating text.

<!-- entry: fix -->
