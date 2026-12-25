---
'@weasel-js/react': patch
'@weasel-js/theme': patch
---

`adoptCss` and theme sheets install in a document with no `<head>`, such as a parsed SVG document, as an HTML `<style>` under its root element.

<!-- entry: fix -->
