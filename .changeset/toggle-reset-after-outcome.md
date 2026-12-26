---
'@weasel-js/ui': patch
---

Checkbox and Switch keep their selection through a form reset that a listener cancels, and show a held selection in form data as soon as `form.reset()` returns

<!-- entry: fix -->
