---
'@weasel-js/svg': patch
---

An imported CSS animation with no 0% or 100% keyframe runs from or to what the animation beneath it shows

It used the element's static value, so `animation: fade 2s, rise 1s` with only a `to` in `rise` jumped as `rise` began. Numbers, colors of one alpha, dash patterns, and transforms of the same functions take it up; anything else keeps the static value and now warns. An easing that overshoots is held at either end, with a warning.

<!-- entry: fix behavior -->
