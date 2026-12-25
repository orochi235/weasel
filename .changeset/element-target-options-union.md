---
'@weasel-js/animator': major
---

`ElementTargetOptions` takes either `value` or `get` and `set`, and no longer compiles with half of `get`/`set` or with `value` beside them.

The type is now a union of `ElementTargetHeld` (`value`) and `ElementTargetKept` (`get` and `set`), sharing `ElementTargetBase`. At run time, `value` given together with `get` and `set` throws where it used to be ignored:

```ts
createElementTarget({ element, style, value: 0 });
createElementTarget({ element, style, get: () => x, set: (v) => { x = v; } });
```

It is a type rather than an interface now, so an `interface` of your own that extends it has to extend `ElementTargetHeld` or `ElementTargetKept` instead.

<!-- entry: fix breaking api -->
