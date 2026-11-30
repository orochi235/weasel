---
'@weasel-js/core': patch
---

`watchThemeOf` hears a `<style>` or `<link>` added, rewritten or removed inside a shadow root the element sits in, so a web component's own stylesheet retheming the canvas is heard.

<!-- entry: fix -->
