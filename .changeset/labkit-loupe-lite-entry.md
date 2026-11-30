---
'@weasel-js/labkit': minor
---

`@weasel-js/labkit/loupe/lite` is one hover lens and nothing else, loading neither the lens overlay nor `@weasel-js/core`'s barrel.

`<LiteLoupe>` tracks `hostRef`, the camera around it, or a box around its `children`, and shows its `source`, a `LensSource` such as `createPixelSource`'s, which the entry re-exports. Inside a lab with no `source`, it shows the region under its reticle. It renders out of its host, so `place` can put it past the host's edge: inside a lab into the lab body, otherwise into the nearest themed ancestor, whose theme, mode and density it takes. The entry also exports `useLoupe`, `LoupeGestures`, `LoupeBubble` and `LOUPE_LITE`, the preset that mounts it over a lab.

```tsx
import { createPixelSource, LiteLoupe } from '@weasel-js/labkit/loupe/lite';

const source = useMemo(() => createPixelSource({ source: () => canvasRef.current }), []);
<LiteLoupe source={source} factor={8}>
  <canvas ref={canvasRef} />
</LiteLoupe>;
```

A bare `<LiteLoupe>` inside a lab that mounts a loupe warns once in development: pass `loupe={LOUPE_LITE}` for a lite lab lens.

<!-- entry: new api -->
