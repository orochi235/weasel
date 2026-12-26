---
"@weasel-js/renderer": major
---

A custom GLSL shader whose output, its type or qualifier, or `main` comes through a macro now fades with its group and claims its pick id.

The kit follows the preprocessor fully: function-like macros expand, in active code and in `#if` conditions, and a condition one side of `||` or `&&` already settles, such as `#if 1 || defined(GL_EXT_…)`, no longer leaves the shader unwrapped. A shader using a macro built with `#` or `##` still draws as written, without group color or a pick id.

<!-- entry: fix visual -->
