---
"@weasel-js/routing": minor
"@weasel-js/core": minor
---

A tool held on a modifier key takes that modifier down for the key actually pressed

A hold now records its key: `ActiveToolContextValue.hotkeyHolds` lists each as `{ id, key }`, and `pushHotkey(id, key)` takes it. A held tool's own gestures accept the modifiers of every hold down now, so an override naming several keys, two tools held at once, and one tool held twice each work, and a tool engaged by `engageHotkey` or `pushHotkey(id)` stays strict.

Code that holds a tool on a modifier key of its own passes the key, and code that builds an `ActiveToolContextValue` adds `hotkeyHolds`:

```ts
const release = activeTool.pushHotkey('eyedropper', event.key);
```

<!-- entry: rank=3 api behavior -->
