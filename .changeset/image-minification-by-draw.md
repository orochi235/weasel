---
"@weasel-js/renderer": patch
---

Under the default `imageMinification: 'auto'`, an image drawn whole at less than half-size minification samples one bilinear tap every time, so it no longer changes once another draw of the same bitmap builds its mipmaps, and a retained group holding it matches drawing it in place.

<!-- entry: fix visual -->
