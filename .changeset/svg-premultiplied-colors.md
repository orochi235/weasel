---
'@weasel-js/svg': major
---

A CSS animation of a color in an imported SVG mixes colors premultiplied by alpha, as browsers do, so a fade to transparent does not darken.

A track whose colors differ in alpha names the interpolation `svg-color`. `svgClipBinder` supplies it. A clip binder of your own has to answer for the name, as it does for `svg-path`, or `bindClip` throws:

```ts
bindClip(parsed.clip, { target, interpolate: { ...svgClipBinder(scene, parsed, drafts).interpolate } });
```

<!-- entry: breaking fix visual -->
