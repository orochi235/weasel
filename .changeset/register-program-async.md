---
'@weasel-js/renderer': minor
---

`WeaselRenderer.registerProgramAsync` resolves once a program has compiled, and rejects with its `ShaderCompileError` on either backend

On WebGPU, `registerProgram` only starts the compile and a failure is logged; await `registerProgramAsync` to catch it:

```ts
try {
  await renderer.registerProgramAsync(handle);
} catch (e) {
  // ShaderCompileError on WebGL and WebGPU alike
}
```

<!-- entry: new api fix -->
