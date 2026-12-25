---
"@weasel-js/core": patch
---

A `<CanvasView>` `layers` function that reads state of its own is asked again at each pick, so picks follow the layers it paints after that state changes

<!-- entry: fix -->
