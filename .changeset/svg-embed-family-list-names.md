---
'@weasel-js/svg': patch
---

SVG export with `text: 'embed'` declares an embedded face under a name the text's `font-family` reaches: a list's first family, or for a generic such as `sans-serif` the drawn face's own family, written at the head of the list.

<!-- entry: fix -->
