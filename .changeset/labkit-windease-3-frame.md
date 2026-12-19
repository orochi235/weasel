---
'@weasel-js/labkit': major
---

A workspace's grid and a `Split`'s strip sit one element deeper in the DOM, inside a frame with `display: contents`.

labkit is built on windease 3, which adds the frame. Layout is unchanged, but a stylesheet that reaches either as a direct child has to match through it:

```css
/* before */ .lk-workspace-host > .lk-workspace { … }
/* after  */ .lk-workspace-host .lk-workspace { … }
```

The same goes for `.lk-split__frame > .lk-split`.

<!-- entry: breaking -->
