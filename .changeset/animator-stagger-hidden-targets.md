---
'@weasel-js/animator': major
---

A stagger's `.tween` and `.spring` no longer take the `onTick` form for items typed widely enough to hide a target.

That covers `unknown`, `object`, `{}`, and any interface a target satisfies, since a target among such items is moved. Give the items a narrower type, name a `target`, or start each animation with `.each`:

```ts
animator.stagger(items, 20).each((item) => animator.tween({ from: 0, to: 1, ms: 100, onTick: (v) => draw(item, v) }));
```

<!-- entry: fix breaking -->
