---
'@weasel-js/svg': minor
---

Imported SMIL `<animateMotion>` moves its element along its `path`, `<mpath>` or `values` at one speed, as a
browser plays it, where it used to be dropped with a warning. The move applies in the element's parent's space,
outside its own `transform`, through the binder's `<id>.transform.motion` track. `rotate` and `keyPoints` are
still warned and left out.

<!-- entry: new fix -->
