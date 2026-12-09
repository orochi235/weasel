---
'@weasel-js/forge': patch
---

A file the stories glob matches whose only default export is a type, such as `export type { Props as default }`, is no longer read as a story file, so its other exports are not listed as stories.

<!-- entry: fix -->
