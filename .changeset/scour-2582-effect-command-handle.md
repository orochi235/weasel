---
"@weasel-js/renderer": major
---

Shader draw commands require regular shader program handles.

Use a handle from `registerProgram` in a shader command and a handle from `registerEffect` in a group's effects. Both handles still work with renderer precompilation.

<!-- entry: breaking fix -->
