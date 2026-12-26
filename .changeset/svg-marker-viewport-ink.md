---
'@weasel-js/svg': patch
---

A marker part whose square cap or miter reaches into the marker's viewport is kept

Reading a `<marker>` that clips its content measured an outlined part's ink as its path's box grown by half the
stroke width, which bounds only round caps and joins, so a part just outside the viewport whose square cap or miter
painted into it was dropped. The ink is now measured with the part's own `stroke-linecap`, `stroke-linejoin`, and
`stroke-miterlimit`, and such a part is kept whole and reported as overrunning.

<!-- entry: fix data visual -->
