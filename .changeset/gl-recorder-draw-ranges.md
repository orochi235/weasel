---
"@weasel-js/renderer": patch
---

`createGLRecorder` gives a vertex upload's stride to the first draw that reads its bytes, not to the first draw of any range of its buffer.

A draw's range comes from `drawArrays`' first and count, from the indices in the bound `ELEMENT_ARRAY_BUFFER` for an indexed draw (the whole buffer where they were never recorded), and from the instance count for an attribute with a `vertexAttribDivisor`.

<!-- entry: fix -->
