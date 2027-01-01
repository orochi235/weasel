---
"@weasel-js/renderer": major
---

GLSL paint programs require a vertex stage.

This is a breaking type change. Supply a `vert` stage that positions the path using `u_proj`, `u_model`, and `u_origin` when registering a GLSL paint program.

<!-- entry: breaking fix -->
