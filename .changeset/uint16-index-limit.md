---
"@weasel-js/renderer": major
---

A `Uint16Array` holding index 65535 throws a `RangeError` when an index buffer is given it, on WebGL and WebGPU.

WebGL2 reads that index as a primitive restart and drops its triangle. A `uint16` buffer addresses vertices 0 to 65534;
a mesh that needs vertex 65535 uses `uint32`:

```ts
const indexBuffer = gpu.createBuffer('index', Uint32Array.from(indices), 'static');
gpu.createGeometry({ vertexBuffers, indexBuffer, indexFormat: 'uint32' });
```

<!-- entry: fix breaking -->
