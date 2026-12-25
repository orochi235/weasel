---
"@weasel-js/svg": minor
---

SVG files keep the `ease` of each gradient stop, as `wzl:ease` on the `<stop>`.

A gradient with a stop past 0 or 1 is written as sampled stops instead where the span cut there is eased, or takes its hue the longer way around, so it reads back drawing within about two 8-bit levels of itself. An `ease` that turns many times or overshoots far can stray further.

<!-- entry: new data -->
