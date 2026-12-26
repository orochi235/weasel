---
'@weasel-js/renderer': major
---

`placedMarkerCommands(…, 'own')` gives each head with a part in a paint of its own whole, fill before outline, its line-paint draws included.

It used to give only the draws in a head's own paint. Pair it with a stroke outline built from `withoutHeadsApart(stroke)`, which leaves those heads out, rather than from the stroke itself:

```ts
const outline = strokeToPath(path, withoutHeadsApart(stroke), { markers: 'line', spaces });
const heads = placedMarkerCommands(path, stroke, width, tolerance, spaces, 'own');
```

<!-- entry: breaking behavior -->
