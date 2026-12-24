---
'@weasel-js/text-shaping': patch
---

Shaping mixed-script text reuses one HarfBuzz buffer and releases it as soon as shaping finishes.

<!-- entry: fix -->
