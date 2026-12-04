---
"@weasel-js/audio": patch
---

Playing a sound after `free()` warns that it was freed, rather than that the engine never loaded it, and no longer uses up the one warning for a handle from another engine.

<!-- entry: rank=-5 fix -->
