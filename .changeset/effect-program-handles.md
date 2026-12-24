---
"@weasel-js/renderer": major
"@weasel-js/core": major
---

Effect slots require handles registered with the effect vertex stage.

If you registered an effect through `registerProgram` with `EFFECT_VERT_SRC`, pass its fragment source to `registerEffect` and use the returned handle.

<!-- entry: rank=10 breaking -->
