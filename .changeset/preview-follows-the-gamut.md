---
"@weasel-js/paint": patch
---

A gradient's CSS preview stays within about two 8-bit levels of the gradient, also where its color meets the edge of sRGB.

An `ease` that turns many times or overshoots far can stray further.

<!-- entry: fix visual -->
