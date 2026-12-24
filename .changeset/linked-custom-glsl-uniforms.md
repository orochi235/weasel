---
"@weasel-js/renderer": major
---

Custom GLSL shaders use the linked program’s uniform names, types, and lengths.
This is a breaking change for code that reads array sizes or handles oversized uploads. WebGL reports the active array length, which can be shorter than the declaration. Both backends now drop extra elements and warn in development.

<!-- entry: rank=30 breaking -->
