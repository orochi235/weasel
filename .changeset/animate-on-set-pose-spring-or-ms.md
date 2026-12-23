---
'@weasel-js/core': major
---

`AnimateOnSetPoseOptions` takes a `spring` or an `ms` and `easing`, and no longer compiles with both.

A spring always ignored the other two. Pass one or the other:

```ts
animateOnSetPose(adapter, animator, { spring: { preset: 'gentle' } });
animateOnSetPose(adapter, animator, { ms: 200, easing: 'easeOutQuad' });
```

It is a type rather than an interface now, so an `interface` of your own that extends it has to become a type too.

<!-- entry: fix breaking api -->
