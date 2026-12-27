---
"@weasel-js/loupe": major
"@weasel-js/hud": major
---

A `LoupeSurface` holds `worldAt` and `pointFor` together in one optional `content`, so the type refuses one without the other.

`createLoupeModel` no longer throws for a surface with only one. Move the two into `content`, whose type is the new `LoupeContent`:

```ts
// before
{ lens, covers, worldAt, pointFor }
// after
{ lens, covers, content: { worldAt, pointFor } }
```

<!-- entry: breaking api fix -->
