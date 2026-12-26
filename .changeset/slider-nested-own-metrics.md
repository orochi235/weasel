---
'@weasel-js/ui': major
---

A slider nested in another's region, thumb or readout keeps its own size and layout instead of taking the outer slider's `trackHeight`, `thumbSize` and curved layout.

The `trackHeight` and `thumbSize` props no longer set `--rp-track-height` and `--rp-thumb-size` on the slider's root, so CSS inside a slider that read those properties to learn the props' values gets the inherited value or none. A `--rp-track-height` or `--rp-thumb-size` set from outside still sizes a slider given no prop:

```css
/* still sizes every slider inside .panel that sets no prop */
.panel { --rp-track-height: 20px; }
```

<!-- entry: breaking fix visual -->
