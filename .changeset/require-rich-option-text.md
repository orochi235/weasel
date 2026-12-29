---
"@weasel-js/ui": major
---

Rich Select labels require a plain-text equivalent for keyboard search and assistive technology.

Add `textValue` to each Select option or SelectItem whose label is richer than a string or number. For example, write `<SelectItem id="green" textValue="Green"><em>Green</em></SelectItem>`.

<!-- entry: rank=10 breaking fix -->
