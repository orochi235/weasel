---
'@weasel-js/svg': patch
---

Text and images under a transform with no inverse, such as `scale(0)`, are no longer drawn at full size.

SVG draws nothing there. `parseSvg` leaves them out, or marks them `hidden` under `keepHidden`, and still warns; a group transform baked into one hides it. Where the transform is animated, the text or image is kept, draws nothing while collapsed, and grows out of it as the animation plays.

<!-- entry: fix visual -->
