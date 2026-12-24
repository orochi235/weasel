---
"@weasel-js/path-tools": patch
---

Expand to Paths keeps an unselected effect that reads the expanded one, pointing it at the one path in its place.

Where there are several paths, the effect it reads is left live. It is disabled while anything it would remove, a hidden source included, is locked.

<!-- entry: fix -->
