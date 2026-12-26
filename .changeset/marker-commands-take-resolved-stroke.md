---
'@weasel-js/renderer': major
---

`markerDrawCommands` and `placedMarkerCommands` take the resolved stroke, so a marker sized in `{ px }` is drawn at that screen size.

Pass the stroke `resolveStrokeLengths` returns with the spaces, rather than the command's own; an unresolved `{ px }` width or marker size is now a type error.

```ts
// before
markerDrawCommands(path, cmd.stroke, width, tolerance, spaces);
// after
const { cmd: resolved, spaces } = resolveStrokeLengths(transform, cmd);
markerDrawCommands(path, resolved.stroke, resolved.stroke.width ?? 1, tolerance, spaces);
```

<!-- entry: breaking fix api -->
