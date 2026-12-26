---
"@weasel-js/renderer": minor
---

`GpuProgram.uniformType(name)` reports the element type a program declares for a uniform, on both backends.

It answers an array's element for the array or one of its elements, and `undefined` for a name the program does not declare or where the backend cannot say. It is optional on the interface, so a hand-written `GpuProgram` need not add it.

<!-- entry: api new -->
