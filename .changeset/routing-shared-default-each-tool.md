---
'@weasel-js/routing': patch
---

`toolOptionsPrefs` throws for a host's `shared` default that no tool sharing the option takes as it is, such as 15 for tools taking 1–10 and 20–30, rather than accepting any value inside their combined range.

<!-- entry: fix -->
