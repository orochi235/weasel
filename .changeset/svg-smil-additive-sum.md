---
'@weasel-js/svg': minor
---

An imported SMIL animation with `additive="sum"` adds to the attribute, and an `<animateTransform>` with it composes onto the element's own transform.

A later `<animateTransform>` that does not add replaces what comes before it, as a browser shows it. An additive animation of an attribute another animation already moves is still warned: it is imported adding to the attribute, not to that animation's value.

<!-- entry: new data -->
