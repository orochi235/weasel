---
'@weasel-js/labkit': major
---

A lab header item's `keys` takes only a key pressed or held, the gestures the lab's own keys can hear.

`LabHeaderItem.keys` is now `LabKeyGesture | readonly LabKeyGesture[]` (`KeySpec`, `KeyHeldSpec`, or either in the `{ spec, opts }` form). A click, drag, wheel or other pointer gesture there never ran the command and is now a type error; bind it under a canvas instead.

```ts
const info: LabHeaderItem = {
  icon, label: 'Info', onActivate,
  keys: { kind: 'key', key: 'i', mods: { mod: true } }, // still fine
  // keys: { kind: 'drag' },                            // now a type error
};
```

<!-- entry: breaking api -->
