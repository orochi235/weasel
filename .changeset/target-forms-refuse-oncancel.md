---
'@weasel-js/animator': major
---

The target forms of `tween`, `spring`, `physics`, `decay` and stagger's target forms no longer compile with an `onCancel`, which they never called.

A target animation has no cancel callback; `animator.watch` hears it end. Drop `onCancel` from options you pass with a `target`:

```ts
const stop = animator.watch((e) => { if (e.type === 'cancel' && e.animation.id === handle.id) release(); });
const handle = animator.tween({ target, to: 1, ms: 200 });
```

<!-- entry: fix breaking api -->
