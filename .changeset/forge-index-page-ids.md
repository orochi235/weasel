---
"@weasel-js/forge": major
---

An index page is routed by the id its component's stories start with, so a file whose meta sets `id` has its index page at `#/<that id>:index`.

Two titles that sanitize alike, such as `ui/C` and `ui/C++`, get a page each once their metas set different ids. A saved link to the index page of a file whose meta sets `id` has to change from the title's form:

```
#/ui-color-field:index  →  #/color-field:index
```

Pages of files without an `id` keep their URLs.

<!-- entry: breaking fix -->
