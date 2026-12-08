---
'@weasel-js/renderer': minor
---

A `dilate({ radius })` effect grows what a group drew outward by `radius` device pixels, round and antialiased.

Each pixel takes, channel by channel, the most of anything drawn within the radius, so one color grows into a halo of itself. `DILATE_MAX_RADIUS` (32) caps the radius.

```ts
effects: dilate({ radius: 2 * dpr })
```

<!-- entry: rank=5 new api -->
