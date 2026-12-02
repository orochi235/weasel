---
'@weasel-js/animator': minor
---

An animation can interrupt only what holds its `cancelKey` on its own target, with `interrupt: 'target'`.

Targets that share one key no longer cut each other short: a spring started with `interrupt: 'target'` takes over the key's animations on its target, at their velocity, and leaves the rest running. `cancelKey`, `pauseKey`, and `isActive` still reach every holder. Tweens, springs, coasts, and holds on a target take it.

```ts
animator.spring({ target, to, cancelKey: `slot:${id}`, interrupt: 'target' });
```

<!-- entry: rank=0 api -->
