---
'@weasel-js/text-shaping': patch
---

`shape` refuses a language that is not a well-formed BCP 47 tag, such as `'sd,en'` or `'en_US'`, rather than drawing the forms of whatever prefix HarfBuzz read: `'sd,en'` used to select the Sindhi forms.

<!-- entry: fix -->
