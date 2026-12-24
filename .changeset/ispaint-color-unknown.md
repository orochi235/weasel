---
'@weasel-js/paint': major
---

`isPaint` narrows a value to `{ kind?: string; color?: unknown }`, since a registered paint kind may keep anything in `color`.

Check the type before using the color, or read a solid paint's through `solidColorOf`:

```ts
if (isPaint(value) && typeof value.color === 'string') use(value.color);
```

<!-- entry: breaking fix -->
