---
"@weasel-js/renderer": major
---

`WeaselRenderer` throws when it is given a WebGL2 context made with `premultipliedAlpha: false`.

The renderer writes premultiplied color, which such a canvas shows with every translucent pixel too dark. Leave the
attribute at its default; a canvas made with `alpha: false` is still taken either way:

```ts
const gl = canvas.getContext('webgl2', { stencil: true, preserveDrawingBuffer: true });
```

<!-- entry: fix breaking -->
