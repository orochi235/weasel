---
'@weasel-js/ui': patch
---

A `Slider` with neither `onInput` nor `onChange` only displays, and leaves presses, keys, and menus to the page

`useDetents` returns neither when it was given neither, so `DetentSliderProps` types its `onChange` as optional.

<!-- entry: fix -->
